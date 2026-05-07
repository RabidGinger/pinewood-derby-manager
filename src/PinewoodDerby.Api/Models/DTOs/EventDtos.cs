namespace PinewoodDerby.Api.Models.DTOs;

public record CreateEventRequest(
    string Name,
    DateTime Date,
    string? Location,
    int LaneCount = 4,
    EventFormat Format = EventFormat.Points,
    bool LaneRotation = true,
    bool CheckInRequired = false
);

public record UpdateEventRequest(
    string Name,
    DateTime Date,
    string? Location,
    int LaneCount,
    EventFormat Format,
    bool LaneRotation,
    bool CheckInRequired
);

public record EventResponse(
    Guid Id,
    string Name,
    DateTime Date,
    string? Location,
    int LaneCount,
    EventFormat Format,
    bool LaneRotation,
    bool CheckInRequired,
    string ShareCode,
    DateTime CreatedAt,
    int BracketCount,
    int CarCount
);

public record EventDetailResponse(
    Guid Id,
    string Name,
    DateTime Date,
    string? Location,
    int LaneCount,
    EventFormat Format,
    bool LaneRotation,
    bool CheckInRequired,
    string ShareCode,
    DateTime CreatedAt,
    List<BracketResponse> Brackets,
    List<CarResponse> Cars
);