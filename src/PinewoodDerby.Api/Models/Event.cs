namespace PinewoodDerby.Api.Models;

public class Event
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public string? Location { get; set; }
    public int LaneCount { get; set; } = 4;
    public EventFormat Format { get; set; } = EventFormat.Points;
    public bool LaneRotation { get; set; } = true;
    public bool CheckInRequired { get; set; } = false;
    public string ShareCode { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    public ICollection<Bracket> Brackets { get; set; } = new List<Bracket>();
    public ICollection<Car> Cars { get; set; } = new List<Car>();
}

public enum EventFormat
{
    Points,
    Elimination
}