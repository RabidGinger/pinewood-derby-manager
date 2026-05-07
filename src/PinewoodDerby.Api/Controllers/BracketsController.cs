using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Hubs;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;
using PinewoodDerby.Api.Services;

namespace PinewoodDerby.Api.Controllers;

[ApiController]
[Route("api/events/{eventId}/[controller]")]
[Authorize(Roles = "RaceDirector")]
public class BracketsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly HeatGeneratorService _heatGenerator;
    private readonly StandingsService _standingsService;
    private readonly IHubContext<RaceHub> _raceHub;

    public BracketsController(
        AppDbContext db,
        HeatGeneratorService heatGenerator,
        StandingsService standingsService,
        IHubContext<RaceHub> raceHub)
    {
        _db = db;
        _heatGenerator = heatGenerator;
        _standingsService = standingsService;
        _raceHub = raceHub;
    }

    [HttpGet]
    public async Task<ActionResult<List<BracketResponse>>> GetAll(Guid eventId)
    {
        var brackets = await _db.Brackets
            .Where(b => b.EventId == eventId)
            .Include(b => b.BracketCars)
            .Include(b => b.Heats)
            .OrderBy(b => b.SortOrder)
            .ToListAsync();

        return Ok(brackets.Select(MapToResponse).ToList());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<BracketDetailResponse>> GetById(Guid eventId, Guid id)
    {
        var bracket = await _db.Brackets
            .Include(b => b.BracketCars).ThenInclude(bc => bc.Car).ThenInclude(c => c.BracketCars).ThenInclude(bc2 => bc2.Bracket)
            .Include(b => b.Heats).ThenInclude(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .FirstOrDefaultAsync(b => b.Id == id && b.EventId == eventId);

        if (bracket == null) return NotFound();

        return Ok(new BracketDetailResponse(
            Id: bracket.Id,
            EventId: bracket.EventId,
            Name: bracket.Name,
            Description: bracket.Description,
            Rules: bracket.Rules,
            FormatOverride: bracket.FormatOverride,
            Status: bracket.Status,
            SortOrder: bracket.SortOrder,
            Cars: bracket.BracketCars.Select(bc => new CarResponse(
                Id: bc.Car.Id,
                EventId: bc.Car.EventId,
                CarName: bc.Car.CarName,
                OwnerName: bc.Car.OwnerName,
                CarNumber: bc.Car.CarNumber,
                Den: bc.Car.Den,
                Pack: bc.Car.Pack,
                Weight: bc.Car.Weight,
                PhotoUrl: bc.Car.PhotoUrl,
                CheckedIn: bc.Car.CheckedIn,
                BracketNames: bc.Car.BracketCars.Select(bc2 => bc2.Bracket.Name).ToList()
            )).ToList(),
            Heats: bracket.Heats.OrderBy(h => h.HeatNumber).Select(h => new HeatResponse(
                Id: h.Id,
                BracketId: h.BracketId,
                HeatNumber: h.HeatNumber,
                RoundNumber: h.RoundNumber,
                Status: h.Status,
                StartedAt: h.StartedAt,
                CompletedAt: h.CompletedAt,
                Lanes: h.HeatLanes.OrderBy(hl => hl.LaneNumber).Select(hl => new HeatLaneResponse(
                    Id: hl.Id,
                    LaneNumber: hl.LaneNumber,
                    CarId: hl.CarId,
                    CarName: hl.Car?.CarName,
                    OwnerName: hl.Car?.OwnerName,
                    CarNumber: hl.Car?.CarNumber,
                    FinishTime: hl.FinishTime,
                    Placement: hl.Placement
                )).ToList()
            )).ToList()
        ));
    }

    [HttpPost]
    public async Task<ActionResult<BracketResponse>> Create(Guid eventId, CreateBracketRequest request)
    {
        var eventExists = await _db.Events.AnyAsync(e => e.Id == eventId);
        if (!eventExists) return NotFound("Event not found.");

        var bracket = new Bracket
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            Name = request.Name,
            Description = request.Description,
            Rules = request.Rules,
            FormatOverride = request.FormatOverride,
            SortOrder = request.SortOrder
        };

        _db.Brackets.Add(bracket);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { eventId, id = bracket.Id }, MapToResponse(bracket));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<BracketResponse>> Update(Guid eventId, Guid id, UpdateBracketRequest request)
    {
        var bracket = await _db.Brackets
            .Include(b => b.BracketCars)
            .Include(b => b.Heats)
            .FirstOrDefaultAsync(b => b.Id == id && b.EventId == eventId);

        if (bracket == null) return NotFound();

        bracket.Name = request.Name;
        bracket.Description = request.Description;
        bracket.Rules = request.Rules;
        bracket.FormatOverride = request.FormatOverride;
        bracket.SortOrder = request.SortOrder;

        await _db.SaveChangesAsync();

        return Ok(MapToResponse(bracket));
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(Guid eventId, Guid id)
    {
        var bracket = await _db.Brackets.FirstOrDefaultAsync(b => b.Id == id && b.EventId == eventId);
        if (bracket == null) return NotFound();

        _db.Brackets.Remove(bracket);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPost("{id}/cars")]
    public async Task<ActionResult> AssignCars(Guid eventId, Guid id, AssignCarsToBracketRequest request)
    {
        var bracket = await _db.Brackets
            .Include(b => b.BracketCars)
            .FirstOrDefaultAsync(b => b.Id == id && b.EventId == eventId);

        if (bracket == null) return NotFound();

        // Remove existing assignments not in the new list
        var toRemove = bracket.BracketCars
            .Where(bc => !request.CarIds.Contains(bc.CarId))
            .ToList();
        _db.BracketCars.RemoveRange(toRemove);

        // Add new assignments
        var existingCarIds = bracket.BracketCars.Select(bc => bc.CarId).ToHashSet();
        foreach (var carId in request.CarIds.Where(cid => !existingCarIds.Contains(cid)))
        {
            var carExists = await _db.Cars.AnyAsync(c => c.Id == carId && c.EventId == eventId);
            if (!carExists) continue;

            _db.BracketCars.Add(new BracketCar
            {
                Id = Guid.NewGuid(),
                BracketId = id,
                CarId = carId
            });
        }

        await _db.SaveChangesAsync();

        return Ok();
    }

    [HttpPost("{id}/generate-heats")]
    public async Task<ActionResult<List<HeatResponse>>> GenerateHeats(Guid eventId, Guid id)
    {
        var bracket = await _db.Brackets
            .Include(b => b.Event)
            .Include(b => b.BracketCars).ThenInclude(bc => bc.Car)
            .Include(b => b.Heats).ThenInclude(h => h.HeatLanes)
            .FirstOrDefaultAsync(b => b.Id == id && b.EventId == eventId);

        if (bracket == null) return NotFound("Bracket not found for the given event.");

        // Remove existing heats first
        if (bracket.Heats.Any())
        {
            var heatLaneIds = bracket.Heats.SelectMany(h => h.HeatLanes).ToList();
            _db.HeatLanes.RemoveRange(heatLaneIds);
            _db.Heats.RemoveRange(bracket.Heats);
            await _db.SaveChangesAsync();
        }

        var ev = bracket.Event;
        var cars = bracket.BracketCars.Select(bc => bc.Car).ToList();

        if (cars.Count == 0)
            return BadRequest("No cars are assigned to this bracket.");

        var heats = _heatGenerator.GenerateHeats(bracket, cars, ev.LaneCount, ev.LaneRotation);

        _db.Heats.AddRange(heats);
        bracket.Status = BracketStatus.Pending;

        try
        {
            await _db.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            return StatusCode(500, $"Failed to save heats: {ex.Message} | Inner: {ex.InnerException?.Message}");
        }

        // Reload with car navigation properties
        var reloaded = await _db.Heats
            .Where(h => h.BracketId == id)
            .Include(h => h.HeatLanes).ThenInclude(hl => hl.Car)
            .OrderBy(h => h.HeatNumber)
            .ToListAsync();

        return Ok(reloaded.Select(h => new HeatResponse(
            Id: h.Id,
            BracketId: h.BracketId,
            HeatNumber: h.HeatNumber,
            RoundNumber: h.RoundNumber,
            Status: h.Status,
            StartedAt: h.StartedAt,
            CompletedAt: h.CompletedAt,
            Lanes: h.HeatLanes.OrderBy(hl => hl.LaneNumber).Select(hl => new HeatLaneResponse(
                Id: hl.Id,
                LaneNumber: hl.LaneNumber,
                CarId: hl.CarId,
                CarName: hl.Car?.CarName,
                OwnerName: hl.Car?.OwnerName,
                CarNumber: hl.Car?.CarNumber,
                FinishTime: hl.FinishTime,
                Placement: hl.Placement
            )).ToList()
        )).ToList());
    }

    [HttpGet("{id}/standings")]
    public async Task<ActionResult<List<StandingResponse>>> GetStandings(Guid eventId, Guid id)
    {
        var bracketExists = await _db.Brackets.AnyAsync(b => b.Id == id && b.EventId == eventId);
        if (!bracketExists) return NotFound();

        var standings = await _standingsService.CalculateStandings(id);
        return Ok(standings);
    }

    [HttpPost("{bracketId}/cars/{carId}/eliminate")]
    public async Task<ActionResult> EliminateCar(Guid eventId, Guid bracketId, Guid carId)
    {
        var bracketCar = await _db.BracketCars
            .FirstOrDefaultAsync(bc => bc.BracketId == bracketId && bc.CarId == carId);

        if (bracketCar == null) return NotFound();

        bracketCar.Eliminated = true;
        bracketCar.EliminationOverridden = false;
        await _db.SaveChangesAsync();

        return Ok();
    }

    [HttpPost("{bracketId}/cars/{carId}/reinstate")]
    public async Task<ActionResult> ReinstateCar(Guid eventId, Guid bracketId, Guid carId)
    {
        var bracketCar = await _db.BracketCars
            .FirstOrDefaultAsync(bc => bc.BracketId == bracketId && bc.CarId == carId);

        if (bracketCar == null) return NotFound();

        bracketCar.Eliminated = false;
        bracketCar.EliminationOverridden = true;
        await _db.SaveChangesAsync();

        return Ok();
    }

    private static BracketResponse MapToResponse(Bracket bracket) => new(
        Id: bracket.Id,
        EventId: bracket.EventId,
        Name: bracket.Name,
        Description: bracket.Description,
        Rules: bracket.Rules,
        FormatOverride: bracket.FormatOverride,
        Status: bracket.Status,
        SortOrder: bracket.SortOrder,
        CarCount: bracket.BracketCars?.Count ?? 0,
        HeatCount: bracket.Heats?.Count ?? 0
    );
}