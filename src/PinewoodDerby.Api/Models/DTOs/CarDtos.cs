namespace PinewoodDerby.Api.Models.DTOs;

public record CreateCarRequest(
    string CarName,
    string OwnerName,
    int CarNumber,
    string? Den,
    string? Pack,
    decimal? Weight,
    string? PhotoUrl
);

public record UpdateCarRequest(
    string CarName,
    string OwnerName,
    int CarNumber,
    string? Den,
    string? Pack,
    decimal? Weight,
    string? PhotoUrl,
    bool CheckedIn
);

public record CarResponse(
    Guid Id,
    Guid EventId,
    string CarName,
    string OwnerName,
    int CarNumber,
    string? Den,
    string? Pack,
    decimal? Weight,
    string? PhotoUrl,
    bool CheckedIn,
    List<string> BracketNames
);