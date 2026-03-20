using Microsoft.EntityFrameworkCore;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

public class VersionRepository(AppDbContext db)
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
        var result = db.Versions
            .AsNoTracking()
            .Where(v => v.FileId == fileId && v.Version == version)
            .Select(v => new { v.Content, v.MimeType })
            .FirstOrDefault();

        return result is null
            ? (null, "")
            : (result.Content, result.MimeType);
    }

    internal void InsertVersion(
        long fileId,
        string pathSnapshot,
        int version,
        byte[] content,
        string mimeType,
        string createdAt,
        long bytes)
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
        });
    }
}
