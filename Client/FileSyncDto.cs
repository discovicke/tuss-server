namespace Client;

public record FileSyncDto(string Name, string Content);
public record ServerFileEntry(bool File, long Bytes, string? Extension);