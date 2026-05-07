namespace PinewoodDerby.Api.Models.DTOs;

public record HeatResponse(
    Guid Id,
    Guid BracketId,
    int HeatNumber,
    int RoundNumber,
    HeatStatus Status,
    DateTime? StartedAt,
    DateTime? CompletedAt,
    List<HeatLaneResponse> Lanes
);

public record HeatLaneResponse(
    Guid Id,
    int LaneNumber,
    Guid? CarId,
    string? CarName,
    string? OwnerName,
    int? CarNumber,
    decimal? FinishTime,
    int? Placement
);

public record UpdateHeatLanesRequest(
    List<UpdateHeatLaneEntry> Lanes
);

public record UpdateHeatLaneEntry(
    int LaneNumber,
    Guid? CarId
);

public record RecordResultRequest(
    Guid HeatLaneId,
    decimal? FinishTime,
    int? Placement
);

public record RecordHeatResultsRequest(
    List<RecordResultRequest> Results
);

public record StandingResponse(
    Guid CarId,
    string CarName,
    string OwnerName,
    int CarNumber,
    int TotalRaces,
    int Wins,
    decimal? AverageTime,
    decimal? BestTime,
    int TotalPoints,
    int Rank,
    bool Eliminated,
    bool EliminationOverridden
);

public record LiveRaceStatusResponse(
    EventResponse Event,
    string? CurrentBracketName,
    HeatResponse? CurrentHeat,
    HeatResponse? NextHeat,
    List<CarHeatStatusResponse> AllCars
);

public record CarHeatStatusResponse(
    Guid CarId,
    string CarName,
    string OwnerName,
    int CarNumber,
    string Status, // "Racing Now", "Up Next", "Upcoming", "Completed"
    int? HeatNumber,
    int? LaneNumber,
    string BracketName
);