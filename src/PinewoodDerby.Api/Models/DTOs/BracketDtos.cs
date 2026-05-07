namespace PinewoodDerby.Api.Models.DTOs;

public record CreateBracketRequest(
    string Name,
    string? Description,
    string? Rules,
    EventFormat? FormatOverride,
    int SortOrder = 0
);

public record UpdateBracketRequest(
    string Name,
    string? Description,
    string? Rules,
    EventFormat? FormatOverride,
    int SortOrder
);

public record BracketResponse(
    Guid Id,
    Guid EventId,
    string Name,
    string? Description,
    string? Rules,
    EventFormat? FormatOverride,
    BracketStatus Status,
    int SortOrder,
    int CarCount,
    int HeatCount
);

public record BracketDetailResponse(
    Guid Id,
    Guid EventId,
    string Name,
    string? Description,
    string? Rules,
    EventFormat? FormatOverride,
    BracketStatus Status,
    int SortOrder,
    List<CarResponse> Cars,
    List<HeatResponse> Heats
);

public record AssignCarsToBracketRequest(
    List<Guid> CarIds
);