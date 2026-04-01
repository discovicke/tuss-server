using System.Text.Json.Serialization;

namespace Client;

public record FileSyncDto(string Name, string Content);
public record ServerEntry(
    [property: JsonPropertyName("file")] 
    bool IsFile,
    [property: JsonPropertyName("content")] 
    Dictionary<string, ServerEntry>? Content
);