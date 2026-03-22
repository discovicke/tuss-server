using Tuss.Server.Services;

namespace Tuss.Server.Endpoints;

/// <summary>
/// Ruttdefinitioner för versionshantering av filer.
/// </summary>
public static class VersionEndpoints
{
    public static void MapVersionEndpoints(this IEndpointRouteBuilder app)
    {
        // Lista alla versioner av en fil
        app.MapGet("/api/files/{filename}/versions",
            (string filename, FileRepository files, VersionRepository versions) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) return Results.NotFound();

                var result = versions.GetVersions(file.Id).Select(v => new
                {
                    version   = v.Version,
                    createdAt = v.CreatedAt,
                    bytes     = v.Bytes,
                    mimeType  = v.MimeType,
                    path      = v.PathSnapshot,
                    isDiff    = v.IsDiff,
                    isCurrent = v.Version == (file.CurrentVersion ?? 1),
                });

                return Results.Ok(result);
            });

                    isCurrent = v.Version == (file.CurrentVersion ?? 1),
                });

                return Results.Ok(result);
            });

        // Hämta en specifik version av en fil
        app.MapGet("/api/files/{filename}/versions/{version:int}",
            (string filename, int version, FileRepository files, VersionRepository versions) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) return Results.NotFound();

                var (content, mimeType) = versions.GetContent(file.Id, version);
                if (content is null) return Results.NotFound();
                return Results.File(content, mimeType);
            });

        // Återställ en specifik version
        app.MapPost("/api/files/{filename}/versions/{version:int}/restore",
            async (string filename, int version, FileRepository files, VersionRepository versions) =>
            {
                filename = Uri.UnescapeDataString(filename);
                var file = files.GetByName(filename);
                if (file is null) return Results.NotFound();

                var (content, mimeType) = versions.GetContent(file.Id, version);
                if (content is null) return Results.NotFound();
                await files.UpsertAsync(filename, content, mimeType);
                return Results.Ok();
            });
    }
}
