using Microsoft.AspNetCore.SignalR;

namespace PinewoodDerby.Api.Hubs;

/// <summary>
/// SignalR hub for real-time race updates.
/// Spectators and projector views join an event group to receive live updates.
/// </summary>
public class RaceHub : Hub
{
    /// <summary>
    /// Join a specific event's live update group.
    /// Called by spectators/projector views using the event's share code.
    /// </summary>
    public async Task JoinEvent(string shareCode)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"event-{shareCode}");
    }

    /// <summary>
    /// Leave an event's live update group.
    /// </summary>
    public async Task LeaveEvent(string shareCode)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"event-{shareCode}");
    }
}

/// <summary>
/// Helper methods for broadcasting updates from controllers/services.
/// </summary>
public static class RaceHubMethods
{
    public const string HeatStarted = "HeatStarted";
    public const string HeatCompleted = "HeatCompleted";
    public const string ResultsUpdated = "ResultsUpdated";
    public const string StandingsUpdated = "StandingsUpdated";
    public const string RaceStatusChanged = "RaceStatusChanged";
}