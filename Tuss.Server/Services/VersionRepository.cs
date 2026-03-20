using Microsoft.Data.Sqlite;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

/// <summary>
/// Ansvarar för CRUD mot Versions-tabellen samt versionsåterställning.
/// </summary>
public class VersionRepository
{
    private readonly DatabaseService _db;

    public VersionRepository(DatabaseService db) => _db = db;

    /// <summary>Hämtar alla versioner av en fil, sorterade fallande.</summary>
    public List<FileVersion> GetVersions(string fileName)
    {
        using var con = _db.CreateConnection();
        var cmd = con.CreateCommand();
        cmd.CommandText = """
            SELECT Id, FileName, Version, MimeType, CreatedAt, Bytes
            FROM Versions WHERE FileName = $name ORDER BY Version DESC
            """;
        cmd.Parameters.AddWithValue("$name", fileName);

        var list = new List<FileVersion>();
        using var r = cmd.ExecuteReader();
        while (r.Read()) list.Add(MapRow(r));
        return list;
    }

    /// <summary>Hämtar en specifik version av en fil.</summary>
    public FileVersion? GetVersion(string fileName, int version)
    {
        using var con = _db.CreateConnection();
        var cmd = con.CreateCommand();
        cmd.CommandText = """
            SELECT Id, FileName, Version, MimeType, CreatedAt, Bytes
            FROM Versions WHERE FileName = $name AND Version = $version
            """;
        cmd.Parameters.AddWithValue("$name", fileName);
        cmd.Parameters.AddWithValue("$version", version);

        using var r = cmd.ExecuteReader();
        return r.Read() ? MapRow(r) : null;
    }

    /// <summary>Hämtar bytes och MIME-typ för en specifik version av en fil.</summary>
    public (byte[]? Content, string MimeType) GetContent(string fileName, int version)
    {
        using var con = _db.CreateConnection();
        var cmd = con.CreateCommand();
        cmd.CommandText = """
            SELECT Content, MimeType
            FROM Versions WHERE FileName = $name AND Version = $version
            """;
        cmd.Parameters.AddWithValue("$name", fileName);
        cmd.Parameters.AddWithValue("$version", version);

        using var r = cmd.ExecuteReader();
        if (!r.Read()) return (null, "");
        var content  = r.IsDBNull(0) ? null : (byte[])r.GetValue(0);
        var mimeType = r.GetString(1);
        return (content, mimeType);
    }

    /// <summary>Infogar en ny versionsrad (inom en befintlig transaktion).</summary>
    internal void InsertVersion(
        SqliteConnection con, SqliteTransaction tx,
        string fileName, int version, byte[] content, string mimeType, string createdAt, long bytes)
    {
        var cmd = con.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT OR IGNORE INTO Versions (FileName, Version, Content, MimeType, CreatedAt, Bytes)
            VALUES ($name, $version, $content, $mimeType, $now, $bytes);
            """;
        cmd.Parameters.AddWithValue("$name",     fileName);
        cmd.Parameters.AddWithValue("$version",  version);
        cmd.Parameters.Add("$content", SqliteType.Blob).Value = content;
        cmd.Parameters.AddWithValue("$mimeType", mimeType);
        cmd.Parameters.AddWithValue("$now",      createdAt);
        cmd.Parameters.AddWithValue("$bytes",    bytes);
        cmd.ExecuteNonQuery();
    }

    private static FileVersion MapRow(SqliteDataReader r) => new()
    {
        Id        = r.GetInt64(0),
        FileName  = r.GetString(1),
        Version   = r.GetInt32(2),
        MimeType  = r.GetString(3),
        CreatedAt = r.GetString(4),
        Bytes     = r.GetInt64(5),
    };
}

