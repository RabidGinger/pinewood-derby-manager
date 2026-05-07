namespace PinewoodDerby.Api.Models;

public class HeatLane
{
    public Guid Id { get; set; }
    public Guid HeatId { get; set; }
    public Guid? CarId { get; set; }
    public int LaneNumber { get; set; }
    public decimal? FinishTime { get; set; }
    public int? Placement { get; set; }

    // Navigation properties
    public Heat Heat { get; set; } = null!;
    public Car? Car { get; set; }
}