using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;

namespace PinewoodDerby.Api.Controllers;

[ApiController]
[Route("api/events/{eventId}/[controller]")]
[Authorize(Roles = "RaceDirector")]
public class CarsController : ControllerBase
{
    private readonly AppDbContext _db;

    public CarsController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<CarResponse>>> GetAll(Guid eventId)
    {
        var cars = await _db.Cars
            .Where(c => c.EventId == eventId)
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .OrderBy(c => c.CarNumber)
            .ToListAsync();

        return Ok(cars.Select(MapToResponse).ToList());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<CarResponse>> GetById(Guid eventId, Guid id)
    {
        var car = await _db.Cars
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstOrDefaultAsync(c => c.Id == id && c.EventId == eventId);

        if (car == null) return NotFound();

        return Ok(MapToResponse(car));
    }

    [HttpPost]
    public async Task<ActionResult<CarResponse>> Create(Guid eventId, CreateCarRequest request)
    {
        var eventExists = await _db.Events.AnyAsync(e => e.Id == eventId);
        if (!eventExists) return NotFound("Event not found.");

        var car = new Car
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            CarName = request.CarName,
            OwnerName = request.OwnerName,
            CarNumber = request.CarNumber,
            Den = request.Den,
            Pack = request.Pack,
            Weight = request.Weight,
            PhotoUrl = request.PhotoUrl
        };

        _db.Cars.Add(car);
        await _db.SaveChangesAsync();

        // Reload with includes
        car = await _db.Cars
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstAsync(c => c.Id == car.Id);

        return CreatedAtAction(nameof(GetById), new { eventId, id = car.Id }, MapToResponse(car));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<CarResponse>> Update(Guid eventId, Guid id, UpdateCarRequest request)
    {
        var car = await _db.Cars
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstOrDefaultAsync(c => c.Id == id && c.EventId == eventId);

        if (car == null) return NotFound();

        car.CarName = request.CarName;
        car.OwnerName = request.OwnerName;
        car.CarNumber = request.CarNumber;
        car.Den = request.Den;
        car.Pack = request.Pack;
        car.Weight = request.Weight;
        car.PhotoUrl = request.PhotoUrl;
        car.CheckedIn = request.CheckedIn;

        await _db.SaveChangesAsync();

        return Ok(MapToResponse(car));
    }

    [HttpDelete("{id}")]
    public async Task<ActionResult> Delete(Guid eventId, Guid id)
    {
        var car = await _db.Cars.FirstOrDefaultAsync(c => c.Id == id && c.EventId == eventId);
        if (car == null) return NotFound();

        _db.Cars.Remove(car);
        await _db.SaveChangesAsync();

        return NoContent();
    }

    [HttpPost("{id}/check-in")]
    public async Task<ActionResult<CarResponse>> CheckIn(Guid eventId, Guid id)
    {
        var car = await _db.Cars
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstOrDefaultAsync(c => c.Id == id && c.EventId == eventId);

        if (car == null) return NotFound();

        car.CheckedIn = true;
        await _db.SaveChangesAsync();

        return Ok(MapToResponse(car));
    }

    [HttpPost("{id}/check-out")]
    public async Task<ActionResult<CarResponse>> CheckOut(Guid eventId, Guid id)
    {
        var car = await _db.Cars
            .Include(c => c.BracketCars).ThenInclude(bc => bc.Bracket)
            .FirstOrDefaultAsync(c => c.Id == id && c.EventId == eventId);

        if (car == null) return NotFound();

        car.CheckedIn = false;
        await _db.SaveChangesAsync();

        return Ok(MapToResponse(car));
    }

    private static CarResponse MapToResponse(Car car) => new(
        Id: car.Id,
        EventId: car.EventId,
        CarName: car.CarName,
        OwnerName: car.OwnerName,
        CarNumber: car.CarNumber,
        Den: car.Den,
        Pack: car.Pack,
        Weight: car.Weight,
        PhotoUrl: car.PhotoUrl,
        CheckedIn: car.CheckedIn,
        BracketNames: car.BracketCars?.Select(bc => bc.Bracket.Name).ToList() ?? new List<string>()
    );
}