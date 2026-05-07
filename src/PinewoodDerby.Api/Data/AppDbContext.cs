using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Models;

namespace PinewoodDerby.Api.Data;

public class AppDbContext : IdentityDbContext<AppUser>
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Event> Events => Set<Event>();
    public DbSet<Car> Cars => Set<Car>();
    public DbSet<Bracket> Brackets => Set<Bracket>();
    public DbSet<BracketCar> BracketCars => Set<BracketCar>();
    public DbSet<Heat> Heats => Set<Heat>();
    public DbSet<HeatLane> HeatLanes => Set<HeatLane>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Event
        builder.Entity<Event>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Location).HasMaxLength(500);
            e.Property(x => x.ShareCode).HasMaxLength(20).IsRequired();
            e.HasIndex(x => x.ShareCode).IsUnique();
        });

        // Car
        builder.Entity<Car>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.CarName).HasMaxLength(200).IsRequired();
            e.Property(x => x.OwnerName).HasMaxLength(200).IsRequired();
            e.Property(x => x.Den).HasMaxLength(100);
            e.Property(x => x.Pack).HasMaxLength(100);
            e.Property(x => x.PhotoUrl).HasMaxLength(1000);
            e.Property(x => x.Weight).HasPrecision(6, 3);
            e.HasOne(x => x.Event)
                .WithMany(x => x.Cars)
                .HasForeignKey(x => x.EventId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Bracket
        builder.Entity<Bracket>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Description).HasMaxLength(1000);
            e.Property(x => x.Rules).HasMaxLength(2000);
            e.HasOne(x => x.Event)
                .WithMany(x => x.Brackets)
                .HasForeignKey(x => x.EventId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // BracketCar (many-to-many join)
        builder.Entity<BracketCar>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.BracketId, x.CarId }).IsUnique();
            e.HasOne(x => x.Bracket)
                .WithMany(x => x.BracketCars)
                .HasForeignKey(x => x.BracketId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Car)
                .WithMany(x => x.BracketCars)
                .HasForeignKey(x => x.CarId)
                .OnDelete(DeleteBehavior.NoAction);
        });

        // Heat
        builder.Entity<Heat>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasOne(x => x.Bracket)
                .WithMany(x => x.Heats)
                .HasForeignKey(x => x.BracketId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // HeatLane
        builder.Entity<HeatLane>(e =>
        {
            e.HasKey(x => x.Id);
            e.Property(x => x.FinishTime).HasPrecision(8, 4);
            e.HasIndex(x => new { x.HeatId, x.LaneNumber }).IsUnique();
            e.HasOne(x => x.Heat)
                .WithMany(x => x.HeatLanes)
                .HasForeignKey(x => x.HeatId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Car)
                .WithMany(x => x.HeatLanes)
                .HasForeignKey(x => x.CarId)
                .OnDelete(DeleteBehavior.NoAction);
        });
    }
}