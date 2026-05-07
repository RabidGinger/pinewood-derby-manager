using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;
using PinewoodDerby.Api.Services;

namespace PinewoodDerby.Api.Controllers;

/// <summary>
/// Public (anonymous) controller for spectators and projector views.
/// Accessed via share code — no authentication required.
/// </summary>
[ApiController]
[Route("api/live/{shareCode}")]
public class LiveController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly StandingsService _standingsService;

    public LiveController(AppDbContext db, StandingsService standingsService)
    {
        _db = db;
        _standingsService = standingsService;
    }

    [HttpGet]
    public async Task<ActionResult<LiveRaceStatusResponse>> GetLiveStatus(string shareCode)
    {
        var ev = await _db.Events
            .Include(e => e.Brackets).ThenInclude(b => b.Heats).ThenInclude(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .Include(e => e.Brackets).ThenInclude(b => b.BracketCars).ThenInclude(bc => bc.Car)
            .Include(e => e.Cars)
            .FirstOrDefaultAsync(e => e.ShareCode == shareCode);

        if (ev == null) return NotFound("Invalid share code.");

        // Find current active heat across all brackets
        Heat? currentHeat = null;
        Bracket? currentBracket = null;
        foreach (var bracket in ev.Brackets.OrderBy(b => b.SortOrder))
        {
            var active = bracket.Heats.FirstOrDefault(h => h.Status == HeatStatus.Active);
            if (active != null)
            {
                currentHeat = active;
                currentBracket = bracket;
                break;
            }
        }

        // Find next upcoming heat
        Heat? nextHeat = null;
        if (currentHeat != null && currentBracket != null)
        {
            nextHeat = currentBracket.Heats
                .Where(h => h.Status == HeatStatus.Upcoming && h.HeatNumber > currentHeat.HeatNumber)
                .OrderBy(h => h.HeatNumber)
                .FirstOrDefault();
        }

        if (nextHeat == null)
        {
            // Look across all brackets for next upcoming heat
            foreach (var bracket in ev.Brackets.OrderBy(b => b.SortOrder))
            {
                var upcoming = bracket.Heats
                    .Where(h => h.Status == HeatStatus.Upcoming)
                    .OrderBy(h => h.HeatNumber)
                    .FirstOrDefault();
                if (upcoming != null)
                {
                    nextHeat = upcoming;
                    break;
                }
            }
        }

        // Build car status list
        var allCarStatuses = new List<CarHeatStatusResponse>();
        foreach (var bracket in ev.Brackets.OrderBy(b => b.SortOrder))
        {
            foreach (var bc in bracket.BracketCars)
            {
                var car = bc.Car;
                
                // Check if car is racing now
                var racingNowLane = currentHeat?.HeatLanes.FirstOrDefault(hl => hl.CarId == car.Id);
                if (racingNowLane != null)
                {
                    allCarStatuses.Add(new CarHeatStatusResponse(
                        CarId: car.Id, CarName: car.CarName, OwnerName: car.OwnerName,
                        CarNumber: car.CarNumber, Status: "Racing Now",
                        HeatNumber: currentHeat!.HeatNumber, LaneNumber: racingNowLane.LaneNumber,
                        BracketName: bracket.Name));
                    continue;
                }

                // Check if car is up next
                var upNextLane = nextHeat?.HeatLanes.FirstOrDefault(hl => hl.CarId == car.Id);
                if (upNextLane != null)
                {
                    allCarStatuses.Add(new CarHeatStatusResponse(
                        CarId: car.Id, CarName: car.CarName, OwnerName: car.OwnerName,
                        CarNumber: car.CarNumber, Status: "Up Next",
                        HeatNumber: nextHeat!.HeatNumber, LaneNumber: upNextLane.LaneNumber,
                        BracketName: bracket.Name));
                    continue;
                }

                // Check if car has upcoming heats
                var upcomingLane = bracket.Heats
                    .Where(h => h.Status == HeatStatus.Upcoming)
                    .SelectMany(h => h.HeatLanes.Select(hl => new { Heat = h, Lane = hl }))
                    .FirstOrDefault(x => x.Lane.CarId == car.Id);

                if (upcomingLane != null)
                {
                    allCarStatuses.Add(new CarHeatStatusResponse(
                        CarId: car.Id, CarName: car.CarName, OwnerName: car.OwnerName,
                        CarNumber: car.CarNumber, Status: "Upcoming",
                        HeatNumber: upcomingLane.Heat.HeatNumber, LaneNumber: upcomingLane.Lane.LaneNumber,
                        BracketName: bracket.Name));
                    continue;
                }

                // Car has completed all heats
                allCarStatuses.Add(new CarHeatStatusResponse(
                    CarId: car.Id, CarName: car.CarName, OwnerName: car.OwnerName,
                    CarNumber: car.CarNumber, Status: "Completed",
                    HeatNumber: null, LaneNumber: null,
                    BracketName: bracket.Name));
            }
        }

        var eventResponse = new EventResponse(
            Id: ev.Id, Name: ev.Name, Date: ev.Date, Location: ev.Location,
            LaneCount: ev.LaneCount, Format: ev.Format, LaneRotation: ev.LaneRotation,
            CheckInRequired: ev.CheckInRequired, ShareCode: ev.ShareCode,
            CreatedAt: ev.CreatedAt, BracketCount: ev.Brackets.Count, CarCount: ev.Cars.Count);

        return Ok(new LiveRaceStatusResponse(
            Event: eventResponse,
            CurrentBracketName: currentBracket?.Name,
            CurrentHeat: currentHeat != null ? MapHeatResponse(currentHeat) : null,
            NextHeat: nextHeat != null ? MapHeatResponse(nextHeat) : null,
            AllCars: allCarStatuses
        ));
    }

    [HttpGet("standings/{bracketId}")]
    public async Task<ActionResult<List<StandingResponse>>> GetStandings(string shareCode, Guid bracketId)
    {
        var ev = await _db.Events.FirstOrDefaultAsync(e => e.ShareCode == shareCode);
        if (ev == null) return NotFound("Invalid share code.");

        var bracketExists = await _db.Brackets.AnyAsync(b => b.Id == bracketId && b.EventId == ev.Id);
        if (!bracketExists) return NotFound();

        var standings = await _standingsService.CalculateStandings(bracketId);
        return Ok(standings);
    }

    [HttpGet("brackets")]
    public async Task<ActionResult<List<BracketResponse>>> GetBrackets(string shareCode)
    {
        var ev = await _db.Events
            .Include(e => e.Brackets).ThenInclude(b => b.BracketCars)
            .Include(e => e.Brackets).ThenInclude(b => b.Heats)
            .FirstOrDefaultAsync(e => e.ShareCode == shareCode);

        if (ev == null) return NotFound("Invalid share code.");

        return Ok(ev.Brackets.OrderBy(b => b.SortOrder).Select(b => new BracketResponse(
            Id: b.Id, EventId: b.EventId, Name: b.Name,
            Description: b.Description, Rules: b.Rules,
            FormatOverride: b.FormatOverride, Status: b.Status,
            SortOrder: b.SortOrder, CarCount: b.BracketCars.Count,
            HeatCount: b.Heats.Count
        )).ToList());
    }

    private static HeatResponse MapHeatResponse(Heat heat) => new(
        Id: heat.Id, BracketId: heat.BracketId,
        HeatNumber: heat.HeatNumber, RoundNumber: heat.RoundNumber,
        Status: heat.Status, StartedAt: heat.StartedAt,
        CompletedAt: heat.CompletedAt,
        Lanes: heat.HeatLanes.OrderBy(hl => hl.LaneNumber).Select(hl => new HeatLaneResponse(
            Id: hl.Id, LaneNumber: hl.LaneNumber, CarId: hl.CarId,
            CarName: hl.Car?.CarName, OwnerName: hl.Car?.OwnerName,
            CarNumber: hl.Car?.CarNumber, FinishTime: hl.FinishTime,
            Placement: hl.Placement
        )).ToList()
    );
}