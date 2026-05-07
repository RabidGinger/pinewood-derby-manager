using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;

namespace PinewoodDerby.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "RaceDirector")]
public class EventsController : ControllerBase
{
    private readonly AppDbContext _db;

    public EventsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<EventResponse>>> GetAll()
    {
        var events = await _db.Events
            .Include(e => e.Brackets)
            .Include(e => e.Cars)
            .OrderByDescending(e => e.Date)
            .ToListAsync();

        return Ok(events.Select(MapToResponse).ToList());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<EventDetailResponse>> GetById(Guid id)
    {
        var ev = await _db.Events
            .Include(e => e.Brackets).ThenInclude(b => b.BracketCars)
            .Include(e => e.Brackets).ThenInclude(b => b.Heats)
            .Include(e => e.Cars).ThenInclude(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev == null) return NotFound();

        return Ok(new EventDetailResponse(
            Id: ev.Id,
            Name: ev.Name,
            Date: ev.Date,
            Location: ev.Location,
            LaneCount: ev.LaneCount,
            Format: ev.Format,
            LaneRotation: ev.LaneRotation,
            CheckInRequired: ev.CheckInRequired,
            ShareCode: ev.ShareCode,
            CreatedAt: ev.CreatedAt,
            Brackets: ev.Brackets.OrderBy(b => b.SortOrder).Select(b => new BracketResponse(
                Id: b.Id,
                EventId: b.EventId,
                Name: b.Name,
                Description: b.Description,
                Rules: b.Rules,
                FormatOverride: b.FormatOverride,
                Status: b.Status,
                SortOrder: b.SortOrder,
                CarCount: b.BracketCars.Count,
                HeatCount: b.Heats.Count
            )).ToList(),
            Cars: ev.Cars.Select(c => new CarResponse(
                Id: c.Id,
                EventId: c.EventId,
                CarName: c.CarName,
                OwnerName: c.OwnerName,
                CarNumber: c.CarNumber,
                Den: c.Den,
                Pack: c.Pack,
                Weight: c.Weight,
                PhotoUrl: c.PhotoUrl,
                CheckedIn: c.CheckedIn,
                BracketNames: c.BracketCars.Select(bc => bc.Bracket.Name).ToList()
            )).ToList()
        ));
    }

    [HttpPost]
    public async Task<ActionResult<EventResponse>> Create(CreateEventRequest request)
    {
        var ev = new Event
        {
            Id = Guid.NewGuid(),
            Name = request.Name,
            Date = request.Date,
            Location = request.Location,
            LaneCount = request.LaneCount,
            Format = request.Format,
            LaneRotation = request.LaneRotation,
            CheckInRequired = request.CheckInRequired,
            ShareCode = GenerateShareCode()
        };

        _db.Events.Add(ev);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = ev.Id }, MapToResponse(ev));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<EventResponse>> Update(Guid id, UpdateEventRequest request)
    {
        var ev = await _db.Events
            .Include(e => e.Brackets)
            .Include(e => e.Cars)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev == null) return NotFound();

        ev.Name = request.Name;
        ev.Date = request.Date;
        ev.Location = request.Location;
        ev.LaneCount = request.LaneCount;
        ev.Format = request.Format;
        ev.LaneRotation = request.LaneRotation;
        ev.CheckInRequired = request.CheckInRequired;
        ev.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        return Ok(MapToResponse(ev));
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(Guid id)
    {
        var ev = await _db.Events.FindAsync(id);
        if (ev == null) return NotFound();

        _db.Events.Remove(ev);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPost("{id}/regenerate-share-code")]
    public async Task<ActionResult<EventResponse>> RegenerateShareCode(Guid id)
    {
        var ev = await _db.Events
            .Include(e => e.Brackets)
            .Include(e => e.Cars)
            .FirstOrDefaultAsync(e => e.Id == id);

        if (ev == null) return NotFound();

        ev.ShareCode = GenerateShareCode();
        ev.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return Ok(MapToResponse(ev));
    }

    private static EventResponse MapToResponse(Event ev) => new(
        Id: ev.Id,
        Name: ev.Name,
        Date: ev.Date,
        Location: ev.Location,
        LaneCount: ev.LaneCount,
        Format: ev.Format,
        LaneRotation: ev.LaneRotation,
        CheckInRequired: ev.CheckInRequired,
        ShareCode: ev.ShareCode,
        CreatedAt: ev.CreatedAt,
        BracketCount: ev.Brackets?.Count ?? 0,
        CarCount: ev.Cars?.Count ?? 0
    );

    private static string GenerateShareCode()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var random = new Random();
        return new string(Enumerable.Range(0, 8).Select(_ => chars[random.Next(chars.Length)]).ToArray());
    }
}