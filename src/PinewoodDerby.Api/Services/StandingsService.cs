using Microsoft.EntityFrameworkCore;
using PinewoodDerby.Api.Data;
using PinewoodDerby.Api.Models;
using PinewoodDerby.Api.Models.DTOs;

namespace PinewoodDerby.Api.Services;

public class StandingsService
{
    private readonly AppDbContext _db;

    public StandingsService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Calculates standings for a bracket using points-based scoring.
    /// Points: 1st place = laneCount points, 2nd = laneCount-1, etc.
    /// </summary>
    public async Task<List<StandingResponse>> CalculateStandings(Guid bracketId)
    {
        var bracket = await _db.Brackets
            .Include(b => b.Event)
            .Include(b => b.BracketCars).ThenInclude(bc => bc.Car)
            .Include(b => b.Heats).ThenInclude(h => h.HeatLanes)
            .FirstOrDefaultAsync(b => b.Id == bracketId);

        if (bracket == null)
            return new List<StandingResponse>();

        var laneCount = bracket.Event.LaneCount;
        var completedHeats = bracket.Heats.Where(h => h.Status == HeatStatus.Completed).ToList();

        var standings = new List<StandingResponse>();

        foreach (var bracketCar in bracket.BracketCars)
        {
            var car = bracketCar.Car;

            // Get all completed heat lanes for this car in this bracket
            var carLanes = completedHeats
                .SelectMany(h => h.HeatLanes)
                .Where(hl => hl.CarId == car.Id && hl.Placement.HasValue)
                .ToList();

            int totalRaces = carLanes.Count;
            int wins = carLanes.Count(hl => hl.Placement == 1);

            decimal? averageTime = carLanes.Any(hl => hl.FinishTime.HasValue)
                ? carLanes.Where(hl => hl.FinishTime.HasValue).Average(hl => hl.FinishTime!.Value)
                : null;

            decimal? bestTime = carLanes.Any(hl => hl.FinishTime.HasValue)
                ? carLanes.Where(hl => hl.FinishTime.HasValue).Min(hl => hl.FinishTime!.Value)
                : null;

            // Points: 1st place = laneCount, 2nd = laneCount-1, etc.
            int totalPoints = carLanes.Sum(hl =>
            {
                int placement = hl.Placement!.Value;
                return Math.Max(0, laneCount - placement + 1);
            });

            standings.Add(new StandingResponse(
                CarId: car.Id,
                CarName: car.CarName,
                OwnerName: car.OwnerName,
                CarNumber: car.CarNumber,
                TotalRaces: totalRaces,
                Wins: wins,
                AverageTime: averageTime.HasValue ? Math.Round(averageTime.Value, 4) : null,
                BestTime: bestTime,
                TotalPoints: totalPoints,
                Rank: 0, // Will be set after sorting
                Eliminated: bracketCar.Eliminated,
                EliminationOverridden: bracketCar.EliminationOverridden
            ));
        }

        // Sort by total points descending, then by average time ascending
        standings = standings
            .OrderByDescending(s => s.TotalPoints)
            .ThenBy(s => s.AverageTime ?? decimal.MaxValue)
            .Select((s, index) => s with { Rank = index + 1 })
            .ToList();

        return standings;
    }
}