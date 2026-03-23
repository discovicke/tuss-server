using System.Text;
using Microsoft.EntityFrameworkCore;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

public class VersionRepository(AppDbContext db, DiffService diffService)
{
    public List<FileVersion> GetVersions(long fileId)
    {
        return db.Versions
            .AsNoTracking()
            .Where(v => v.FileId == fileId)
            .OrderByDescending(v => v.Version)
            .ToList();
    }

    public FileVersion? GetVersion(long fileId, int version)
    {
        return db.Versions
            .AsNoTracking()
            .FirstOrDefault(v => v.FileId == fileId && v.Version == version);
    }

    public (byte[]? Content, string MimeType) GetContent(long fileId, int version)
    {
        var targetVersion = db.Versions
            .AsNoTracking()
            .FirstOrDefault(v => v.FileId == fileId && v.Version == version);

        if (targetVersion is null) 
            return (null, "");

        if (!targetVersion.IsDiff)
        {
            return (targetVersion.Content, targetVersion.MimeType);
        }

        // Om det är en diff behöver vi återskapa innehållet.
        // För enkelhetens skull i denna implementation sparar vi diffen så att den 
        // kan rekonstruera filen helt själv (se DiffService.ApplyDiff).
        if (targetVersion.Content == null) return (null, targetVersion.MimeType);
        
        var diffText = Encoding.UTF8.GetString(targetVersion.Content);
        var reconstructedText = diffService.ApplyDiff("", diffText);
        return (Encoding.UTF8.GetBytes(reconstructedText), targetVersion.MimeType);
    }

    internal void InsertVersion(
        long fileId,
        string pathSnapshot,
        int version,
        byte[] content,
        string mimeType,
        string createdAt,
        long bytes,
        bool isDiff)
    {
        db.Versions.Add(new FileVersion
        {
            FileId       = fileId,
            PathSnapshot = pathSnapshot,
            Version      = version,
            Content      = content,
            MimeType     = mimeType,
            CreatedAt    = createdAt,
            Bytes        = bytes,
            IsDiff       = isDiff
        });
    }
}
