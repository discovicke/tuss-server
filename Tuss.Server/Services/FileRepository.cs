using Microsoft.EntityFrameworkCore;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

public class FileRepository(AppDbContext db, VersionRepository versions)
{
    public List<StoredFile> GetAll()
    {
        return db.Files
            .AsNoTracking()
            .OrderBy(f => f.IsFile)
            .ThenBy(f => f.Name)
            .ToList();
    }

    public List<StoredFile> GetDirectChildren(string folderName)
    {
        var prefix = folderName + "/";
        var allChildren = db.Files
            .AsNoTracking()
            .Where(f => f.Name.StartsWith(prefix))
            .OrderBy(f => f.IsFile)
            .ThenBy(f => f.Name)
            .ToList();

        var list = new List<StoredFile>();
        foreach (var item in allChildren)
        {
            var relativeName = item.Name[prefix.Length..];
            var slashIndex = relativeName.IndexOf('/');
            if (slashIndex == -1 || slashIndex == relativeName.Length - 1)
                list.Add(item);
        }

        return list;
    }

    public List<StoredFile> GetAllInFolder(string folderName)
    {
        var prefix = folderName + "/";
        return db.Files
            .AsNoTracking()
            .Where(f => f.Name.StartsWith(prefix))
            .OrderBy(f => f.IsFile)
            .ThenBy(f => f.Name)
            .ToList();
    }

    public StoredFile? GetByName(string name)
    {
        return db.Files.AsNoTracking().FirstOrDefault(f => f.Name == name);
    }

    public (Stream? Stream, string MimeType) OpenRead(StoredFile file)
    {
        var version = file.CurrentVersion ?? 1;
        var (content, mimeType) = versions.GetContent(file.Id, version);
        return content is null ? (null, "") : (new MemoryStream(content, writable: false), mimeType);
    }

    public bool CreateFolder(string name)
    {
        if (db.Files.Any(f => f.Name == name))
            return false;

        var now = Now();
        EnsureParentFolders(name, now);

        db.Files.Add(new StoredFile
        {
            Name = name,
            Created = now,
            Changed = now,
            IsFile = false,
            Bytes = 0,
            Extension = "",
            CurrentVersion = 0,
        });

        db.SaveChanges();
        return true;
    }

    public void UpsertFolder(string name)
    {
        var now = Now();
        EnsureParentFolders(name, now);

        var existing = db.Files.FirstOrDefault(f => f.Name == name);
        if (existing is null)
        {
            db.Files.Add(new StoredFile
            {
                Name = name,
                Created = now,
                Changed = now,
                IsFile = false,
                Bytes = 0,
                Extension = "",
                CurrentVersion = 0,
            });
        }
        else
        {
            existing.Changed = now;
        }

        db.SaveChanges();
    }

    public void DeleteEntry(string name)
    {
        var prefix = name + "/";
        var entries = db.Files.Where(f => f.Name == name || f.Name.StartsWith(prefix)).ToList();
        if (entries.Count == 0)
            return;

        var fileIds = entries.Where(e => e.IsFile).Select(e => e.Id).ToList();
        var versionRows = db.Versions.Where(v => fileIds.Contains(v.FileId)).ToList();
        db.Versions.RemoveRange(versionRows);
        db.Files.RemoveRange(entries);
        db.SaveChanges();
    }

    public async Task<bool> TryCreateAsync(string name, byte[] content, string mimeType)
    {
        if (await db.Files.AnyAsync(f => f.Name == name))
            return false;

        var now = Now();
        var extension = Path.GetExtension(name);
        var bytes = (long)content.Length;

        EnsureParentFolders(name, now);

        var newFile = new StoredFile
        {
            Name = name,
            Created = now,
            Changed = now,
            IsFile = true,
            Bytes = bytes,
            Extension = extension,
            CurrentVersion = 1,
        };
        db.Files.Add(newFile);

        await db.SaveChangesAsync();

        versions.InsertVersion(newFile.Id, name, 1, content, mimeType, now, bytes);
        await db.SaveChangesAsync();
        return true;
    }

    public async Task UpsertAsync(string name, byte[] content, string mimeType)
    {
        var now = Now();
        var extension = Path.GetExtension(name);
        var bytes = (long)content.Length;

        EnsureParentFolders(name, now);

        var existing = await db.Files.FirstOrDefaultAsync(f => f.Name == name);
        var nextVersion = (existing?.CurrentVersion ?? 0) + 1;

        if (existing is null)
        {
            existing = new StoredFile
            {
                Name = name,
                Created = now,
                Changed = now,
                IsFile = true,
                Bytes = bytes,
                Extension = extension,
                CurrentVersion = nextVersion,
            };
            db.Files.Add(existing);
            await db.SaveChangesAsync();
        }
        else
        {
            existing.Changed = now;
            existing.Bytes = bytes;
            existing.Extension = extension;
            existing.CurrentVersion = nextVersion;
            existing.IsFile = true;
        }

        versions.InsertVersion(existing.Id, name, nextVersion, content, mimeType, now, bytes);
        await db.SaveChangesAsync();
    }

    public long GetFolderSize(string folderName)
    {
        var prefix = folderName + "/";
        return db.Files
            .AsNoTracking()
            .Where(f => f.Name.StartsWith(prefix) && f.IsFile)
            .Sum(f => (long?)f.Bytes) ?? 0L;
    }

    public void MoveEntry(string oldName, string newName)
    {
        if (oldName == newName) return;

        var entry = db.Files.FirstOrDefault(f => f.Name == oldName);
        if (entry is null) return;

        var now = Now();
        EnsureParentFolders(newName, now);

        using var tx = db.Database.BeginTransaction();
        try
        {
            if (!entry.IsFile)
            {
                var oldPrefix = oldName + "/";
                var fileRows = db.Files.Where(f => f.Name == oldName || f.Name.StartsWith(oldPrefix)).ToList();
                foreach (var file in fileRows)
                {
                    var suffix = file.Name == oldName ? "" : file.Name[oldName.Length..];
                    file.Name = newName + suffix;
                    file.Changed = now;
                }
            }
            else
            {
                entry.Name = newName;
                entry.Changed = now;
            }

            db.SaveChanges();
            tx.Commit();
        }
        catch
        {
            tx.Rollback();
            throw;
        }
    }

    public void BulkDelete(IEnumerable<string> names)
    {
        foreach (var name in names)
            DeleteEntry(name);
    }

    public void BulkMove(IEnumerable<string> names, string targetFolder)
    {
        foreach (var name in names)
        {
            var shortName = name.Contains('/') ? name[(name.LastIndexOf('/') + 1)..] : name;
            var newName = string.IsNullOrEmpty(targetFolder) 
                ? shortName 
                : $"{targetFolder}/{shortName}";
            MoveEntry(name, newName);
        }
    }

    private static string Now() => DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss");

    private void EnsureParentFolders(string path, string now)
    {
        var parts = path.Split('/');
        for (var i = 1; i < parts.Length; i++)
        {
            var folderName = string.Join("/", parts[..i]);
            if (db.Files.Any(f => f.Name == folderName))
                continue;

            db.Files.Add(new StoredFile
            {
                Name = folderName,
                Created = now,
                Changed = now,
                IsFile = false,
                Bytes = 0,
                Extension = "",
                CurrentVersion = 0,
            });
        }
    }
}
