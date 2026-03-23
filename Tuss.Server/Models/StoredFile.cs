namespace Tuss.Server.Models;

public class StoredFile
{
    public long Id { get; set; }
    public string Name { get; set; } = "";
    public string Created { get; set; } = "";
    public string Changed { get; set; } = "";
    public bool IsFile { get; set; } = true;
    public long Bytes { get; set; }
    public string Extension { get; set; } = "";
    // Aktuell version (null för mappar)
    public int? CurrentVersion { get; set; }
    
    // Papperskorg-stöd
    public bool IsDeleted { get; set; } = false;
    public string? DeletedAt { get; set; }
    
    public bool IsFavorite { get; set; } = false;
}
