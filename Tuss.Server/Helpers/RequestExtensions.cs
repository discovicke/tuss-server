using Microsoft.AspNetCore.StaticFiles;

namespace Tuss.Server.Helpers;

public static class RequestExtensions
{
    private static readonly FileExtensionContentTypeProvider ContentTypeProvider = new();

    /// <summary>
    /// Läser request-body som råbytes.
    /// Om Content-Type är satt till något annat än application/octet-stream används det värdet som MIME-typ direkt.
    /// Annars härleds MIME-typen från filnamnets extension.
    /// Kan ingen MIME-typ fastställas används application/octet-stream som fallback.
    /// </summary>
    public static async Task<(byte[] Content, string MimeType)> ReadFileContentAsync(
        this HttpRequest request, string fileName, CancellationToken ct = default)
    {
        using var ms = new MemoryStream();
        await request.Body.CopyToAsync(ms, ct);
        
        // Body är råbytes – läs direkt och härled MIME-typ från filtillägget
        if (request.ContentType?.ToLower() != "application/octet-stream")
            return (ms.ToArray(), request.ContentType ?? "application/octet-stream");
        
        // Body är råbytes med känd MIME-typ i Content-Type
        ContentTypeProvider.TryGetContentType(fileName, out var mimeType);
        return (ms.ToArray(), mimeType ?? "application/octet-stream");
    }
}