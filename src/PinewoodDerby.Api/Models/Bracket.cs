namespace PinewoodDerby.Api.Models;

public class Bracket
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Rules { get; set; }
    public EventFormat? FormatOverride { get; set; }
    public BracketStatus Status { get; set; } = BracketStatus.Pending;
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Event Event { get; set; } = null!;
    public ICollection<BracketCar> BracketCars { get; set; } = new List<BracketCar>();
    public ICollection<Heat> Heats { get; set; } = new List<Heat>();
}

public enum BracketStatus
{
    Pending,
    Active,
    Completed
}