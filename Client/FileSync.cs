using System.Net.Http.Json;

namespace Client;

public static class FileSync
{
    public static async Task<int> PullAsync(HttpClient http, string cwd)
    {
        var files = await FetchServerFilesAsync(http);
        if (files is null)
            return 1;

        foreach (var file in files)
        {
            var path = Path.Combine(cwd, file.Name);
            await File.WriteAllTextAsync(path, file.Content);
            Console.WriteLine($"Hämtad: {file.Name}");
        }

        return 0;
    }

    public static async Task<int> PushAsync(HttpClient http, string cwd)
    {
        var localFiles = Directory.GetFiles(cwd)
            .Select(f => Path.GetFileName(f)!)
            .ToList();

        foreach (var name in localFiles)
        {
            try
            {
                var content = await File.ReadAllTextAsync(Path.Combine(cwd, name));
                var response = await http.PutAsJsonAsync($"/api/files/{name}", new { Content = content });

                if (!response.IsSuccessStatusCode)
                {
                    Console.WriteLine($"Misslyckades att ladda upp: {name}");
                    return 1;
                }

                Console.WriteLine($"Uppladdad: {name}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Uppladdning av {name} misslyckades: {ex.Message}");
                return 1;
            }
            catch (TaskCanceledException)
            {
                Console.WriteLine($"Uppladdning av {name} tog för lång tid (timeout).");
                return 1;
            }
        }

        var serverFiles = await FetchServerFilesAsync(http);
        if (serverFiles is null)
            return 1;

        var toDelete = serverFiles
            .Select(f => f.Name)
            .Except(localFiles);

        foreach (var name in toDelete)
        {
            try
            {
                await http.DeleteAsync($"/api/files/{name}");
                Console.WriteLine($"Borttagen på server: {name}");
            }
            catch (HttpRequestException ex)
            {
                Console.WriteLine($"Borttagning av {name} misslyckades: {ex.Message}");
                return 1;
            }
        }

        return 0;
    }

    private static async Task<List<FileDto>?> FetchServerFilesAsync(HttpClient http)
    {
        try
        {
            var response = await http.GetAsync("/api/files");

            if (response.IsSuccessStatusCode) 
                return await response.Content.ReadFromJsonAsync<List<FileDto>>();
            
            Console.WriteLine($"Server svarade med fel: {response.StatusCode}");
            return null;

        }
        catch (HttpRequestException ex)
        {
            Console.WriteLine($"Kunde inte nå servern: {ex.Message}");
            return null;
        }
        catch (TaskCanceledException)
        {
            Console.WriteLine("Anslutningen tog för lång tid (timeout).");
            return null;
        }
    }
}