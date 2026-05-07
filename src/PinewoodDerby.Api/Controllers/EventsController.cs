using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;
using PinewoodDerby.Api.Services;

namespace PinewoodDerby.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "RaceDirector")]
public class EventsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly HeatGeneratorService _heatGenerator;

    public EventsController(AppDbContext db, HeatGeneratorService heatGenerator)
    {
        _db = db;
        _heatGenerator = heatGenerator;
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

    [HttpPost("seed-test-data")]
    public async Task<ActionResult<EventResponse>> SeedTestData()
    {
        // 1. Create event
        var ev = new Event
        {
            Id = Guid.NewGuid(),
            Name = "Test Derby Event",
            Date = DateTime.UtcNow.Date,
            Location = "Test Location",
            LaneCount = 4,
            Format = EventFormat.Points,
            LaneRotation = true,
            CheckInRequired = false,
            ShareCode = GenerateShareCode()
        };
        _db.Events.Add(ev);

        // 2. Create 16 cars
        var cars = new List<Car>();
        var denNames = new[] { "Den 1", "Den 2", "Den 3", "Den 4" };
        for (int i = 1; i <= 16; i++)
        {
            var car = new Car
            {
                Id = Guid.NewGuid(),
                EventId = ev.Id,
                CarName = $"Car {i}",
                OwnerName = $"Racer {i}",
                CarNumber = i,
                Den = denNames[(i - 1) / 4],
                Pack = "Pack 100",
                Weight = 5.0m,
                CheckedIn = true
            };
            cars.Add(car);
            _db.Cars.Add(car);
        }

        // 3. Create 3 brackets
        var bracketOpen = new Bracket
        {
            Id = Guid.NewGuid(),
            EventId = ev.Id,
            Name = "Open",
            Description = "All cars compete",
            SortOrder = 0
        };
        var bracketSpeed = new Bracket
        {
            Id = Guid.NewGuid(),
            EventId = ev.Id,
            Name = "Speed Demons",
            Description = "Speed bracket",
            SortOrder = 1
        };
        var bracketRookies = new Bracket
        {
            Id = Guid.NewGuid(),
            EventId = ev.Id,
            Name = "Rookies",
            Description = "First-time racers",
            SortOrder = 2
        };
        _db.Brackets.AddRange(bracketOpen, bracketSpeed, bracketRookies);

        // 4. Assign all 16 cars to the first bracket
        foreach (var car in cars)
        {
            _db.BracketCars.Add(new BracketCar
            {
                Id = Guid.NewGuid(),
                BracketId = bracketOpen.Id,
                CarId = car.Id
            });
        }

        await _db.SaveChangesAsync();

        // 5. Generate heats for the first bracket
        try
        {
            var heats = _heatGenerator.GenerateHeats(bracketOpen, cars, ev.LaneCount, ev.LaneRotation);
            if (heats.Count == 0)
            {
                return Ok(new { error = "HeatGenerator returned 0 heats", eventId = ev.Id, carCount = cars.Count, laneCount = ev.LaneCount });
            }
            _db.Heats.AddRange(heats);
            await _db.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { error = "Failed to generate/save heats", message = ex.Message, inner = ex.InnerException?.Message, eventId = ev.Id });
        }

        // Reload for response
        var loaded = await _db.Events
            .Include(e => e.Brackets)
            .Include(e => e.Cars)
            .FirstAsync(e => e.Id == ev.Id);

        return Ok(MapToResponse(loaded));
    }

    private static string GenerateShareCode()
    {
        const string chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var random = new Random();
        return new string(Enumerable.Range(0, 8).Select(_ => chars[random.Next(chars.Length)]).ToArray());
    }
}
