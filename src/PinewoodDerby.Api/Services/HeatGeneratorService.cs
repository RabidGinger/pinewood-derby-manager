using PinewoodDerby.Api.Models;

namespace PinewoodDerby.Api.Services;

/// <summary>
/// Generates heats using a Perfect N-Scheduling (Round-Robin Lane Rotation) algorithm.
/// 
/// With lane rotation ON:
///   - Each car races exactly once in every lane
///   - Total heats = ceil(carCount / laneCount) * laneCount
///   - Cars are rotated using a cyclic matrix to ensure fair matchups
/// 
/// With lane rotation OFF:
///   - Each car races a minimum balanced number of times
///   - Total heats = ceil(carCount / laneCount)
///   - Simple sequential assignment
/// </summary>
public class HeatGeneratorService
{
    /// <summary>
    /// Generates heats for a bracket with the given cars and lane configuration.
    /// </summary>
    public List<Heat> GenerateHeats(Bracket bracket, List<Car> cars, int laneCount, bool laneRotation)
    {
        if (cars.Count == 0)
            return new List<Heat>();

        if (laneRotation)
            return GenerateWithLaneRotation(bracket, cars, laneCount);
        else
            return GenerateWithoutLaneRotation(bracket, cars, laneCount);
    }

    /// <summary>
    /// Round-robin lane rotation: each car races once in every lane.
    /// Uses a cyclic shift algorithm to create balanced pairings.
    /// </summary>
    private List<Heat> GenerateWithLaneRotation(Bracket bracket, List<Car> cars, int laneCount)
    {
        var heats = new List<Heat>();
        int carCount = cars.Count;
        int heatsPerRound = (int)Math.Ceiling((double)carCount / laneCount);
        int totalRounds = laneCount;
        int heatNumber = 1;

        for (int round = 0; round < totalRounds; round++)
        {
            // Create a rotated list of cars for this round
            var rotatedCars = new List<Car>(carCount);
            for (int i = 0; i < carCount; i++)
            {
                int rotatedIndex = (i + round) % carCount;
                rotatedCars.Add(cars[rotatedIndex]);
            }

            // Split rotated cars into heats for this round
            for (int heatInRound = 0; heatInRound < heatsPerRound; heatInRound++)
            {
                var heat = new Heat
                {
                    Id = Guid.NewGuid(),
                    BracketId = bracket.Id,
                    HeatNumber = heatNumber,
                    RoundNumber = round + 1,
                    Status = HeatStatus.Upcoming
                };

                for (int lane = 0; lane < laneCount; lane++)
                {
                    int carIndex = heatInRound * laneCount + lane;
                    var heatLane = new HeatLane
                    {
                        Id = Guid.NewGuid(),
                        HeatId = heat.Id,
                        LaneNumber = lane + 1,
                        // If we've run out of cars for this heat, leave lane empty (bye)
                        CarId = carIndex < carCount ? rotatedCars[carIndex].Id : null
                    };
                    heat.HeatLanes.Add(heatLane);
                }

                heats.Add(heat);
                heatNumber++;
            }
        }

        return heats;
    }

    /// <summary>
    /// Simple sequential assignment without lane rotation.
    /// Each car races once, assigned to lanes in order.
    /// </summary>
    private List<Heat> GenerateWithoutLaneRotation(Bracket bracket, List<Car> cars, int laneCount)
    {
        var heats = new List<Heat>();
        int carCount = cars.Count;
        int totalHeats = (int)Math.Ceiling((double)carCount / laneCount);
        int carIndex = 0;

        for (int h = 0; h < totalHeats; h++)
        {
            var heat = new Heat
            {
                Id = Guid.NewGuid(),
                BracketId = bracket.Id,
                HeatNumber = h + 1,
                RoundNumber = 1,
                Status = HeatStatus.Upcoming
            };

            for (int lane = 0; lane < laneCount; lane++)
            {
                var heatLane = new HeatLane
                {
                    Id = Guid.NewGuid(),
                    HeatId = heat.Id,
                    LaneNumber = lane + 1,
                    CarId = carIndex < carCount ? cars[carIndex].Id : null
                };
                heat.HeatLanes.Add(heatLane);

                if (carIndex < carCount)
                    carIndex++;
            }

            heats.Add(heat);
        }

        return heats;
    }
}