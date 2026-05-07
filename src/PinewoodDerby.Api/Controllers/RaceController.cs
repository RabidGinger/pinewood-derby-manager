using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Hubs;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;

namespace PinewoodDerby.Api.Controllers;

[ApiController]
[Route("api/events/{eventId}/race")]
[Authorize(Roles = "RaceDirector")]
public class RaceController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IHubContext<RaceHub> _raceHub;

    public RaceController(AppDbContext db, IHubContext<RaceHub> raceHub)
    {
        _db = db;
        _raceHub = raceHub;
    }

    [HttpPost("heats/{heatId}/start")]
    public async Task<ActionResult<HeatResponse>> StartHeat(Guid eventId, Guid heatId)
    {
        var heat = await _db.Heats
            .Include(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .Include(h => h.Bracket).ThenInclude(b => b.Event)
            .FirstOrDefaultAsync(h => h.Id == heatId && h.Bracket.EventId == eventId);

        if (heat == null) return NotFound();

        // Set any currently active heats in this bracket to upcoming (only one active at a time)
        var activeHeats = await _db.Heats
            .Where(h => h.BracketId == heat.BracketId && h.Status == HeatStatus.Active)
            .ToListAsync();
        foreach (var ah in activeHeats)
            ah.Status = HeatStatus.Upcoming;

        heat.Status = HeatStatus.Active;
        heat.StartedAt = DateTime.UtcNow;
        heat.Bracket.Status = BracketStatus.Active;

        await _db.SaveChangesAsync();

        var shareCode = heat.Bracket.Event.ShareCode;
        await _raceHub.Clients.Group($"event-{shareCode}")
            .SendAsync(RaceHubMethods.HeatStarted, MapHeatResponse(heat));

        return Ok(MapHeatResponse(heat));
    }

    [HttpPost("heats/{heatId}/complete")]
    public async Task<ActionResult<HeatResponse>> CompleteHeat(Guid eventId, Guid heatId)
    {
        var heat = await _db.Heats
            .Include(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .Include(h => h.Bracket).ThenInclude(b => b.Event)
            .FirstOrDefaultAsync(h => h.Id == heatId && h.Bracket.EventId == eventId);

        if (heat == null) return NotFound();

        heat.Status = HeatStatus.Completed;
        heat.CompletedAt = DateTime.UtcNow;

        // Check if all heats in bracket are completed
        var allHeatsCompleted = await _db.Heats
            .Where(h => h.BracketId == heat.BracketId && h.Id != heat.Id)
            .AllAsync(h => h.Status == HeatStatus.Completed);

        if (allHeatsCompleted)
            heat.Bracket.Status = BracketStatus.Completed;

        await _db.SaveChangesAsync();

        var shareCode = heat.Bracket.Event.ShareCode;
        await _raceHub.Clients.Group($"event-{shareCode}")
            .SendAsync(RaceHubMethods.HeatCompleted, MapHeatResponse(heat));

        return Ok(MapHeatResponse(heat));
    }

    [HttpPost("heats/{heatId}/results")]
    public async Task<ActionResult<HeatResponse>> RecordResults(Guid eventId, Guid heatId, RecordHeatResultsRequest request)
    {
        var heat = await _db.Heats
            .Include(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .Include(h => h.Bracket).ThenInclude(b => b.Event)
            .FirstOrDefaultAsync(h => h.Id == heatId && h.Bracket.EventId == eventId);

        if (heat == null) return NotFound();

        foreach (var result in request.Results)
        {
            var lane = heat.HeatLanes.FirstOrDefault(hl => hl.Id == result.HeatLaneId);
            if (lane == null) continue;

            lane.FinishTime = result.FinishTime;
            lane.Placement = result.Placement;
        }

        await _db.SaveChangesAsync();

        var shareCode = heat.Bracket.Event.ShareCode;
        await _raceHub.Clients.Group($"event-{shareCode}")
            .SendAsync(RaceHubMethods.ResultsUpdated, MapHeatResponse(heat));

        return Ok(MapHeatResponse(heat));
    }

    [HttpPost("heats/{heatId}/reset")]
    public async Task<ActionResult<HeatResponse>> ResetHeat(Guid eventId, Guid heatId)
    {
        var heat = await _db.Heats
            .Include(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .Include(h => h.Bracket).ThenInclude(b => b.Event)
            .FirstOrDefaultAsync(h => h.Id == heatId && h.Bracket.EventId == eventId);

        if (heat == null) return NotFound();

        heat.Status = HeatStatus.Upcoming;
        heat.StartedAt = null;
        heat.CompletedAt = null;
        foreach (var lane in heat.HeatLanes)
        {
            lane.FinishTime = null;
            lane.Placement = null;
        }

        await _db.SaveChangesAsync();

        return Ok(MapHeatResponse(heat));
    }

    private static HeatResponse MapHeatResponse(Heat heat) => new(
        Id: heat.Id,
        BracketId: heat.BracketId,
        HeatNumber: heat.HeatNumber,
        RoundNumber: heat.RoundNumber,
        Status: heat.Status,
        StartedAt: heat.StartedAt,
        CompletedAt: heat.CompletedAt,
        Lanes: heat.HeatLanes.OrderBy(hl => hl.LaneNumber).Select(hl => new HeatLaneResponse(
            Id: hl.Id,
            LaneNumber: hl.LaneNumber,
            CarId: hl.CarId,
            CarName: hl.Car?.CarName,
            OwnerName: hl.Car?.OwnerName,
            CarNumber: hl.Car?.CarNumber,
            FinishTime: hl.FinishTime,
            Placement: hl.Placement
        )).ToList()
    );
}