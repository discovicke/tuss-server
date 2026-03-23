using Microsoft.EntityFrameworkCore;
using Tuss.Server.Models;

namespace Tuss.Server.Services;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<StoredFile> Files => Set<StoredFile>();
    public DbSet<FileVersion> Versions => Set<FileVersion>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StoredFile>(entity =>
        {
            entity.ToTable("Files");
            entity.HasKey(f => f.Id);
            entity.Property(f => f.Id).ValueGeneratedOnAdd();
            entity.Property(f => f.Name).IsRequired();
            
            // Partiellt unikt index: Namnet måste vara unikt bland aktiva filer.
            // SQLite-specifikt filter.
            entity.HasIndex(f => f.Name)
                .IsUnique()
                .HasFilter("IsDeleted = 0");
                
            entity.Property(f => f.Created).IsRequired();
            entity.Property(f => f.Changed).IsRequired();
            entity.Property(f => f.IsFile).HasDefaultValue(true);
            entity.Property(f => f.Bytes).HasDefaultValue(0L);
            entity.Property(f => f.Extension).HasDefaultValue(string.Empty);
            entity.Property(f => f.CurrentVersion).HasDefaultValue(1);
            entity.Property(f => f.IsDeleted).HasDefaultValue(false);
            entity.Property(f => f.IsFavorite).HasDefaultValue(false);
        });

        modelBuilder.Entity<FileVersion>(entity =>
        {
            entity.ToTable("Versions");
            entity.HasKey(v => v.Id);
            entity.Property(v => v.Id).ValueGeneratedOnAdd();
            entity.Property(v => v.FileId).IsRequired();
            entity.Property(v => v.PathSnapshot).IsRequired();
            entity.Property(v => v.Version).IsRequired();
            entity.Property(v => v.MimeType).HasDefaultValue(string.Empty);
            entity.Property(v => v.CreatedAt).IsRequired();
            entity.Property(v => v.Bytes).HasDefaultValue(0L);
            entity.Property(v => v.IsDiff).HasDefaultValue(false);
            entity.HasIndex(v => new { v.FileId, v.Version }).IsUnique();
            entity.HasOne(v => v.File)
                .WithMany()
                .HasForeignKey(v => v.FileId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}

