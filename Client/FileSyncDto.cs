using System.Text.Json.Serialization;

namespace Client;

public record ServerEntry(
    [property: JsonPropertyName("file")] 
    bool IsFile,
    [property: JsonPropertyName("content")] 
    Dictionary<string, ServerEntry>? Content
);