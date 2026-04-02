namespace Tuss.Server.Services;

public class DatabaseService(AppDbContext db)
{
    /// <summary>
    /// Skapar tabellerna vid serveruppstart.
    /// </summary>
    public void Initialize()
    {
        db.Database.EnsureCreated();
    }
}
