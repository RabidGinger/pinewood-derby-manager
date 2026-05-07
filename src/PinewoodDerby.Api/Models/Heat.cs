namespace PinewoodDerby.Api.Models;

public class Heat
{
    public Guid Id { get; set; }
    public Guid BracketId { get; set; }
    public int HeatNumber { get; set; }
    public int RoundNumber { get; set; } = 1;
    public HeatStatus Status { get; set; } = HeatStatus.Upcoming;
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }

    // Navigation properties
    public Bracket Bracket { get; set; } = null!;
    public ICollection<HeatLane> HeatLanes { get; set; } = new List<HeatLane>();
}

public enum HeatStatus
{
    Upcoming,
    Active,
    Completed
}