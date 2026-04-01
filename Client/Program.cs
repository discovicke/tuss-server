using Client;

if (args.Length < 2)
{
    Console.WriteLine("Usage: client <pull|push> <server-ip>");
    return 1;
}

var command = args[0];
var serverIp = args[1];
var baseUrl = $"http://{serverIp}:5000";
var cwd = Directory.GetCurrentDirectory();

using var http = new HttpClient
{
    BaseAddress = new Uri(baseUrl)
};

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