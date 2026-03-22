using Microsoft.AspNetCore.StaticFiles;

namespace Tuss.Server.Helpers;

public static class RequestExtensions
{
    private static readonly FileExtensionContentTypeProvider ContentTypeProvider = new();

    /// <summary>
    /// Läser request-body och returnerar filbytes + MIME-typ.
    /// Om Content-Type är application/octet-stream tolkas body som base64-sträng och avkodas.
    /// Annars läses body som råbytes och Content-Type används som MIME-typ.
    /// </summary>
    public static async Task<(byte[] Content, string MimeType)> ReadFileContentAsync(
        this HttpRequest request, string fileName)
    {
        if (request.ContentType?.ToLower() == "application/octet-stream")
        {
            // Body är råbytes – läs direkt och härled MIME-typ från filtillägget
            using var ms = new MemoryStream();
            await request.Body.CopyToAsync(ms);
            ContentTypeProvider.TryGetContentType(fileName, out var mimeType);
            return (ms.ToArray(), mimeType ?? "application/octet-stream");
        }
        else
        {
            // Body är råbytes med känd MIME-typ i Content-Type
            using var ms = new MemoryStream();
            await request.Body.CopyToAsync(ms);
            return (ms.ToArray(), request.ContentType ?? "application/octet-stream");
        }
    }
}

