using Client;

if (args.Length < 2)
{
    Console.WriteLine("Usage: client <pull|push> <server-ip>");
    return 1;
}

var cwd = Directory.GetCurrentDirectory();
var command = args[0];
var raw = args[1];

if (!raw.StartsWith("http://") && !raw.StartsWith("https://"))
{
    var isLocal = raw.StartsWith("localhost") || raw.StartsWith("127.0.0.1");
    raw = isLocal 
        ? $"http://{raw}" 
        : $"https://{raw}";
}

if (!Uri.TryCreate(raw, UriKind.Absolute, out var baseUri))
{
    Console.WriteLine($"Ogiltig server-adress: {raw}");
    return 1;
}

using var http = new HttpClient
{
    BaseAddress = baseUri
};
http.DefaultRequestHeaders.Add("X-Machine-Name", Environment.MachineName);


return command switch
{
    "pull" => await FileSync.PullAsync(http, cwd),
    "push" => await FileSync.PushAsync(http, cwd),
    _ => Error($"Okänt kommando: {command}")  
};

int Error(string msg)
{
    Console.WriteLine(msg); 
    return 1;
}