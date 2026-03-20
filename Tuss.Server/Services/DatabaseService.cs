namespace Tuss.Server.Services;

public class DatabaseService
{
    private readonly AppDbContext _db;

    public DatabaseService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Skapar tabellerna vid serveruppstart.
    /// </summary>
    public void Initialize()
    {
        _db.Database.EnsureCreated();
    }
}
