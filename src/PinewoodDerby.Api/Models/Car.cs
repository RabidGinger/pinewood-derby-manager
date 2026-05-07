namespace PinewoodDerby.Api.Models;

public class Car
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string CarName { get; set; } = string.Empty;
    public string OwnerName { get; set; } = string.Empty;
    public int CarNumber { get; set; }
    public string? Den { get; set; }
    public string? Pack { get; set; }
    public decimal? Weight { get; set; }
    public string? PhotoUrl { get; set; }
    public bool CheckedIn { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public Event Event { get; set; } = null!;
    public ICollection<BracketCar> BracketCars { get; set; } = new List<BracketCar>();
    public ICollection<HeatLane> HeatLanes { get; set; } = new List<HeatLane>();
}