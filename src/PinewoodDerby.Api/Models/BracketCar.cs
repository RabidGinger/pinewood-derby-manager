namespace PinewoodDerby.Api.Models;

/// <summary>
/// Join table for many-to-many relationship between Brackets and Cars.
/// A car can participate in multiple brackets if it meets each bracket's rules.
/// </summary>
public class BracketCar
{
    public Guid Id { get; set; }
    public Guid BracketId { get; set; }
    public Guid CarId { get; set; }
    public bool Eliminated { get; set; } = false;
    public bool EliminationOverridden { get; set; } = false;

    // Navigation properties
    public Bracket Bracket { get; set; } = null!;
    public Car Car { get; set; } = null!;
}