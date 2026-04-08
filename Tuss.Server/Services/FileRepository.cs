using System.Text;
using Microsoft.EntityFrameworkCore;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

public class FileRepository(AppDbContext db, VersionRepository versions, DbWriteLock writeLock)
{
    // Innan du säger något så väljer jag att inte låsa läsoperationer eftersom jag använder mig av SQLite WAL.
    public List<StoredFile> GetAll()
        => db.Files.AsNoTracking()
            .Where(f => !f.IsDeleted)
            .OrderBy(f => f.IsFile).ThenBy(f => f.Name)
            .ToList();

    public List<StoredFile> GetDeleted()
        => db.Files.AsNoTracking()
            .Where(f => f.IsDeleted)
            .OrderByDescending(f => f.DeletedAt)
            .ToList();

    public List<StoredFile> GetDirectChildren(string folderName)
    {
        var prefix = folderName + "/";
        var allChildren = db.Files.AsNoTracking()
            .Where(f => !f.IsDeleted && f.Name.StartsWith(prefix))
            .OrderBy(f => f.IsFile).ThenBy(f => f.Name)
            .ToList();

        var list = new List<StoredFile>();
        foreach (var item in allChildren)
        {
            var relativeName = item.Name[prefix.Length..];
            var slashIndex   = relativeName.IndexOf('/');
            if (slashIndex == -1 || slashIndex == relativeName.Length - 1)
                list.Add(item);
        }
        return list;
    }

    public StoredFile? GetByName(string name)
        => db.Files.AsNoTracking().FirstOrDefault(f => f.Name == name && !f.IsDeleted);

    public StoredFile? GetById(long id)
        => db.Files.AsNoTracking().FirstOrDefault(f => f.Id == id);

    public (Stream? Stream, string MimeType) OpenRead(StoredFile file)
    {
        var version = file.CurrentVersion ?? 1;
        var (content, mimeType) = versions.GetContent(file.Id, version);

        if (content == null)
        {
            Console.WriteLine($"[FileRepo] WARNING: Content är NULL för {file.Name} v{version}");
            return (null, "");
        }

        Console.WriteLine($"[FileRepo] Läser {file.Name} v{version}: {content.Length} bytes, MIME: {mimeType}");
        return (new MemoryStream(content, writable: false), mimeType);
    }

    public long GetFolderSize(string folderName)
    {
        var prefix = folderName + "/";
        return db.Files.AsNoTracking()
            .Where(f => !f.IsDeleted && f.Name.StartsWith(prefix) && f.IsFile)
            .Sum(f => (long?)f.Bytes) ?? 0L;
    }

    // Skrivmetoder (alla skyddas av DbWriteLock för att förhindra race conditions)
    /// <summary>Skapar en ny mapp. Returnerar false om den redan finns.</summary>
    public async Task<bool> CreateFolderAsync(string name, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        if (await db.Files.AnyAsync(f => f.Name == name && !f.IsDeleted, ct))
            return false;

        var now = Now();
        await EnsureParentFoldersAsync(name, now, ct);

        db.Files.Add(new StoredFile
        {
            Name = name, Created = now, Changed = now,
            IsFile = false, Bytes = 0, Extension = "", CurrentVersion = 0,
        });

        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task UpsertFolderAsync(string name, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var now      = Now();
        await EnsureParentFoldersAsync(name, now, ct);

        var existing = await db.Files.FirstOrDefaultAsync(f => f.Name == name && !f.IsDeleted, ct);
        if (existing is null)
        {
            db.Files.Add(new StoredFile
            {
                Name = name, Created = now, Changed = now,
                IsFile = false, Bytes = 0, Extension = "", CurrentVersion = 0,
            });
        }
        else
        {
            existing.Changed = now;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Soft delete – skickar till papperskorgen.</summary>
    public async Task DeleteEntryAsync(string name, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var prefix  = name + "/";
        var entries = await db.Files
            .Where(f => !f.IsDeleted && (f.Name == name || f.Name.StartsWith(prefix)))
            .ToListAsync(ct);

        if (entries.Count == 0) 
            return;

        var now = Now();
        foreach (var entry in entries)
        {
            entry.IsDeleted  = true;
            entry.DeletedAt  = now;
            entry.IsFavorite = false;
        }
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Hard delete – permanent borttagning från papperskorgen.</summary>
    public async Task HardDeleteEntryAsync(long id, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var entry = await db.Files.FirstOrDefaultAsync(f => f.Id == id, ct);
        if (entry is null) return;

        var prefix          = entry.Name + "/";
        var entriesToDelete = await db.Files
            .Where(f => f.Id == id || f.Name.StartsWith(prefix))
            .ToListAsync(ct);

        var fileIds     = entriesToDelete.Where(e => e.IsFile).Select(e => e.Id).ToList();
        var versionRows = await db.Versions.Where(v => fileIds.Contains(v.FileId)).ToListAsync(ct);

        db.Versions.RemoveRange(versionRows);
        db.Files.RemoveRange(entriesToDelete);
        await db.SaveChangesAsync(ct);
    }

    public async Task RestoreEntryAsync(long id, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var entry = await db.Files.FirstOrDefaultAsync(f => f.Id == id && f.IsDeleted, ct);
        if (entry is null) return;

        // Lös namnkollision mot aktiva filer
        var originalName = entry.Name;
        var newName      = originalName;
        var counter      = 1;

        while (await db.Files.AnyAsync(f => f.Name == newName && !f.IsDeleted, ct))
        {
            var ext           = Path.GetExtension(originalName);
            var nameWithoutExt = originalName.EndsWith(ext)
                ? originalName[..^ext.Length]
                : originalName;
            newName = $"{nameWithoutExt} ({counter++}){ext}";
        }

        entry.Name      = newName;
        entry.IsDeleted = false;
        entry.DeletedAt = null;
        entry.Changed   = Now();
        await db.SaveChangesAsync(ct);
    }

    public async Task<bool> TryCreateAsync(string name, byte[] content, string mimeType,
        CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        if (await db.Files.AnyAsync(f => f.Name == name && !f.IsDeleted, ct))
            return false;

        var now       = Now();
        var extension = Path.GetExtension(name);
        var bytes     = (long)content.Length;

        await EnsureParentFoldersAsync(name, now, ct);

        var newFile = new StoredFile
        {
            Name = name, Created = now, Changed = now,
            IsFile = true, Bytes = bytes, Extension = extension, CurrentVersion = 1,
        };
        db.Files.Add(newFile);
        await db.SaveChangesAsync(ct);

        versions.InsertVersion(newFile.Id, name, 1, content, mimeType, now, bytes, false);
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task UpsertAsync(string name, byte[] content, string mimeType,
        CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var now       = Now();
        var extension = Path.GetExtension(name);
        var bytes     = (long)content.Length;

        await EnsureParentFoldersAsync(name, now, ct);

        var existing = await db.Files.FirstOrDefaultAsync(f => f.Name == name && !f.IsDeleted, ct);

        if (existing is null)
        {
            existing = new StoredFile
            {
                Name = name, Created = now, Changed = now,
                IsFile = true, Bytes = bytes, Extension = extension, CurrentVersion = 1,
            };
            db.Files.Add(existing);
            await db.SaveChangesAsync(ct);

            versions.InsertVersion(existing.Id, name, 1, content, mimeType, now, bytes, false);
        }
        else
        {
            var oldVersion      = existing.CurrentVersion ?? 1;
            var (oldContent, _) = versions.GetContent(existing.Id, oldVersion);
            var nextVersion     = oldVersion + 1;

            existing.Changed        = now;
            existing.Bytes          = bytes;
            existing.Extension      = extension;
            existing.CurrentVersion = nextVersion;
            existing.IsFile         = true;

            bool isText = mimeType.StartsWith("text/") || mimeType == "application/json";
            if (isText && oldContent != null)
            {
                var diff      = DiffService.CreateDiff(
                    Encoding.UTF8.GetString(oldContent),
                    Encoding.UTF8.GetString(content));
                versions.InsertVersion(existing.Id, name, nextVersion,
                    Encoding.UTF8.GetBytes(diff), mimeType, now, bytes, true);
            }
            else
            {
                versions.InsertVersion(existing.Id, name, nextVersion, content, mimeType, now, bytes, false);
            }
        }

        await db.SaveChangesAsync(ct);
    }

    public async Task MoveEntryAsync(string oldName, string newName, CancellationToken ct = default)
    {
        if (oldName == newName) return;

        using var _ = await writeLock.AcquireAsync(ct);

        var entry = await db.Files.FirstOrDefaultAsync(f => f.Name == oldName && !f.IsDeleted, ct);
        if (entry is null) return;

        var now = Now();
        await EnsureParentFoldersAsync(newName, now, ct);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            if (!entry.IsFile)
            {
                var oldPrefix = oldName + "/";
                var fileRows  = await db.Files
                    .Where(f => !f.IsDeleted && (f.Name == oldName || f.Name.StartsWith(oldPrefix)))
                    .ToListAsync(ct);

                foreach (var file in fileRows)
                {
                    var suffix = file.Name == oldName ? "" : file.Name[oldName.Length..];
                    file.Name    = newName + suffix;
                    file.Changed = now;
                }
            }
            else
            {
                entry.Name    = newName;
                entry.Changed = now;
            }

            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<bool> ToggleFavoriteAsync(string name, CancellationToken ct = default)
    {
        using var _ = await writeLock.AcquireAsync(ct);

        var entry = await db.Files.FirstOrDefaultAsync(f => f.Name == name && !f.IsDeleted, ct);
        if (entry is null) 
            return false;

        entry.IsFavorite = !entry.IsFavorite;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static string Now() => DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss");

    // Körs alltid inuti ett redan hållet writeLock – behöver inget eget lås.
    private async Task EnsureParentFoldersAsync(string path, string now, CancellationToken ct)
    {
        var parts = path.Split('/');
        for (var i = 1; i < parts.Length; i++)
        {
            var folderName = string.Join("/", parts[..i]);
            if (await db.Files.AnyAsync(f => f.Name == folderName && !f.IsDeleted, ct))
                continue;

            db.Files.Add(new StoredFile
            {
                Name = folderName, Created = now, Changed = now,
                IsFile = false, Bytes = 0, Extension = "", CurrentVersion = 0,
            });
        }
    }
}
