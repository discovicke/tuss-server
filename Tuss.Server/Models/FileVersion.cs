namespace Tuss.Server.Models;

/// <summary>
/// En sparad version av en fil.
/// Varje gång en fil skapas eller ersätts med PUT skapas en ny rad här.
/// </summary>
public class FileVersion
{
    public long   Id         { get; set; }
    public long   FileId     { get; set; }
    public string PathSnapshot { get; set; } = "";
    public int    Version    { get; set; }
    public byte[]? Content    { get; set; }
    public string MimeType   { get; set; } = "";
    public string CreatedAt  { get; set; } = "";
    public long   Bytes      { get; set; }
    
    // Indikerar om Content är en full fil eller en diff (patch)
    public bool   IsDiff     { get; set; } = false;

    public StoredFile? File { get; set; }
}
