import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { eventsApi, carsApi, bracketsApi, raceApi } from '../services/api';
import type { EventDetailResponse, BracketDetailResponse, HeatResponse, CreateCarRequest, CreateBracketRequest, RecordResultRequest } from '../types';

export default function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const [event, setEvent] = useState<EventDetailResponse | null>(null);
  const [selectedBracket, setSelectedBracket] = useState<BracketDetailResponse | null>(null);
  const [tab, setTab] = useState<'cars' | 'brackets' | 'race'>('cars');
  const [loading, setLoading] = useState(true);

  // Car form
  const [showCarForm, setShowCarForm] = useState(false);
  const [carForm, setCarForm] = useState<CreateCarRequest>({ carName: '', ownerName: '', carNumber: 1 });

  // Bracket form
  const [showBracketForm, setShowBracketForm] = useState(false);
  const [bracketForm, setBracketForm] = useState<CreateBracketRequest>({ name: '', sortOrder: 0 });

  useEffect(() => {
    if (eventId) loadEvent();
  }, [eventId]);

  const loadEvent = async () => {
    try {
      const data = await eventsApi.getById(eventId!);
      setEvent(data);
    } catch (err) {
      console.error('Failed to load event', err);
    } finally {
      setLoading(false);
    }
  };

  const loadBracketDetail = async (bracketId: string) => {
    try {
      const data = await bracketsApi.getById(eventId!, bracketId);
      setSelectedBracket(data);
    } catch (err) {
      console.error('Failed to load bracket', err);
    }
  };

  const handleAddCar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await carsApi.create(eventId!, carForm);
      setCarForm({ carName: '', ownerName: '', carNumber: (event?.cars.length || 0) + 2 });
      setShowCarForm(false);
      loadEvent();
    } catch (err) {
      console.error('Failed to add car', err);
    }
  };

  const handleDeleteCar = async (carId: string) => {
    if (!confirm('Delete this car?')) return;
    await carsApi.delete(eventId!, carId);
    loadEvent();
  };

  const handleCheckIn = async (carId: string, isCheckedIn: boolean) => {
    if (isCheckedIn) await carsApi.checkOut(eventId!, carId);
    else await carsApi.checkIn(eventId!, carId);
    loadEvent();
  };

  const handleAddBracket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await bracketsApi.create(eventId!, { ...bracketForm, sortOrder: event?.brackets.length || 0 });
      setBracketForm({ name: '', sortOrder: 0 });
      setShowBracketForm(false);
      loadEvent();
    } catch (err) {
      console.error('Failed to add bracket', err);
    }
  };

  const handleAssignAllCars = async (bracketId: string) => {
    if (!event) return;
    const carIds = event.cars.map(c => c.id);
    await bracketsApi.assignCars(eventId!, bracketId, carIds);
    loadEvent();
    loadBracketDetail(bracketId);
  };

  const handleGenerateHeats = async (bracketId: string) => {
    await bracketsApi.generateHeats(eventId!, bracketId);
    loadEvent();
    loadBracketDetail(bracketId);
  };

  const handleStartHeat = async (heatId: string) => {
    await raceApi.startHeat(eventId!, heatId);
    if (selectedBracket) loadBracketDetail(selectedBracket.id);
  };

  const handleCompleteHeat = async (heatId: string) => {
    await raceApi.completeHeat(eventId!, heatId);
    if (selectedBracket) loadBracketDetail(selectedBracket.id);
  };

  const handleRecordResults = async (heat: HeatResponse) => {
    const results: RecordResultRequest[] = [];
    for (const lane of heat.lanes) {
      if (!lane.carId) continue;
      const placementStr = prompt(`Placement for ${lane.carName} (Lane ${lane.laneNumber}):`, lane.placement?.toString() || '');
      if (placementStr === null) return;
      const timeStr = prompt(`Time for ${lane.carName} (Lane ${lane.laneNumber}), leave blank if N/A:`, lane.finishTime?.toString() || '');
      results.push({
        heatLaneId: lane.id,
        placement: placementStr ? parseInt(placementStr) : undefined,
        finishTime: timeStr ? parseFloat(timeStr) : undefined,
      });
    }
    await raceApi.recordResults(eventId!, heat.id, results);
    if (selectedBracket) loadBracketDetail(selectedBracket.id);
  };

  if (loading) return <div className="loading">Loading event...</div>;
  if (!event) return <div className="loading">Event not found</div>;

  return (
    <div className="app-container">
      <div className="flex-between mb-4">
        <div>
          <Link to="/" style={{ color: 'var(--primary)', fontSize: '0.85rem' }}>← Back to Events</Link>
          <h2>{event.name}</h2>
          <p className="text-muted" style={{ fontSize: '0.85rem' }}>
            {new Date(event.date).toLocaleDateString()} {event.location && `• ${event.location}`} • {event.laneCount} lanes • {event.format}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ fontSize: '0.85rem' }}>Share Code: <strong>{event.shareCode}</strong></p>
          <div className="btn-group mt-2">
            <Link to={`/live/${event.shareCode}`} className="btn btn-outline btn-sm">Spectator View</Link>
            <Link to={`/display/${event.shareCode}`} className="btn btn-outline btn-sm">Projector View</Link>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="btn-group mb-4">
        <button className={`btn ${tab === 'cars' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('cars')}>
          Cars ({event.cars.length})
        </button>
        <button className={`btn ${tab === 'brackets' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('brackets')}>
          Brackets ({event.brackets.length})
        </button>
        <button className={`btn ${tab === 'race' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('race')}>
          Race Control
        </button>
      </div>

      {/* Cars Tab */}
      {tab === 'cars' && (
        <div>
          <div className="flex-between mb-4">
            <h3>Registered Cars</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowCarForm(!showCarForm)}>
              {showCarForm ? 'Cancel' : '+ Add Car'}
            </button>
          </div>

          {showCarForm && (
            <div className="card">
              <form onSubmit={handleAddCar}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Car Name</label>
                    <input type="text" value={carForm.carName} onChange={e => setCarForm({ ...carForm, carName: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Owner Name</label>
                    <input type="text" value={carForm.ownerName} onChange={e => setCarForm({ ...carForm, ownerName: e.target.value })} required />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Car Number</label>
                    <input type="number" value={carForm.carNumber} onChange={e => setCarForm({ ...carForm, carNumber: parseInt(e.target.value) })} required />
                  </div>
                  <div className="form-group">
                    <label>Den</label>
                    <input type="text" value={carForm.den || ''} onChange={e => setCarForm({ ...carForm, den: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Pack</label>
                    <input type="text" value={carForm.pack || ''} onChange={e => setCarForm({ ...carForm, pack: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Weight (oz)</label>
                    <input type="number" step="0.001" value={carForm.weight || ''} onChange={e => setCarForm({ ...carForm, weight: parseFloat(e.target.value) || undefined })} />
                  </div>
                </div>
                <button type="submit" className="btn btn-success">Add Car</button>
              </form>
            </div>
          )}

          {event.cars.length === 0 ? (
            <div className="empty-state">No cars registered yet.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Car Name</th>
                  <th>Owner</th>
                  <th>Den</th>
                  <th>Weight</th>
                  {event.checkInRequired && <th>Checked In</th>}
                  <th>Brackets</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {event.cars.map(car => (
                  <tr key={car.id}>
                    <td>{car.carNumber}</td>
                    <td><strong>{car.carName}</strong></td>
                    <td>{car.ownerName}</td>
                    <td>{car.den || '—'}</td>
                    <td>{car.weight ? `${car.weight} oz` : '—'}</td>
                    {event.checkInRequired && (
                      <td>
                        <button className={`btn btn-sm ${car.checkedIn ? 'btn-success' : 'btn-outline'}`}
                          onClick={() => handleCheckIn(car.id, car.checkedIn)}>
                          {car.checkedIn ? '✓ In' : 'Check In'}
                        </button>
                      </td>
                    )}
                    <td>{car.bracketNames.join(', ') || '—'}</td>
                    <td>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDeleteCar(car.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Brackets Tab */}
      {tab === 'brackets' && (
        <div>
          <div className="flex-between mb-4">
            <h3>Brackets</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setShowBracketForm(!showBracketForm)}>
              {showBracketForm ? 'Cancel' : '+ Add Bracket'}
            </button>
          </div>

          {showBracketForm && (
            <div className="card">
              <form onSubmit={handleAddBracket}>
                <div className="form-group">
                  <label>Bracket Name</label>
                  <input type="text" value={bracketForm.name} onChange={e => setBracketForm({ ...bracketForm, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea value={bracketForm.description || ''} onChange={e => setBracketForm({ ...bracketForm, description: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Rules</label>
                  <textarea value={bracketForm.rules || ''} onChange={e => setBracketForm({ ...bracketForm, rules: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-success">Add Bracket</button>
              </form>
            </div>
          )}

          {event.brackets.map(bracket => (
            <div key={bracket.id} className="card">
              <div className="flex-between">
                <div>
                  <h4>{bracket.name} <span className={`badge badge-${bracket.status.toLowerCase()}`}>{bracket.status}</span></h4>
                  {bracket.description && <p className="text-muted" style={{ fontSize: '0.85rem' }}>{bracket.description}</p>}
                  <p style={{ fontSize: '0.85rem' }}>{bracket.carCount} cars • {bracket.heatCount} heats</p>
                </div>
                <div className="btn-group">
                  <button className="btn btn-outline btn-sm" onClick={() => { handleAssignAllCars(bracket.id); }}>
                    Assign All Cars
                  </button>
                  <button className="btn btn-primary btn-sm" onClick={() => { handleGenerateHeats(bracket.id); }}>
                    Generate Heats
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => loadBracketDetail(bracket.id)}>
                    View Details
                  </button>
                </div>
              </div>
            </div>
          ))}

          {selectedBracket && (
            <div className="card mt-4">
              <h3>{selectedBracket.name} — Heats</h3>
              {selectedBracket.heats.length === 0 ? (
                <p className="text-muted mt-2">No heats generated yet.</p>
              ) : (
                selectedBracket.heats.map(heat => (
                  <div key={heat.id} className={`heat-card ${heat.status.toLowerCase()}`}>
                    <div className="flex-between">
                      <div>
                        <strong>Heat {heat.heatNumber}</strong> (Round {heat.roundNumber})
                        <span className={`badge badge-${heat.status.toLowerCase()}`} style={{ marginLeft: 8 }}>{heat.status}</span>
                      </div>
                      <div className="btn-group">
                        {heat.status === 'Upcoming' && (
                          <button className="btn btn-success btn-sm" onClick={() => handleStartHeat(heat.id)}>Start</button>
                        )}
                        {heat.status === 'Active' && (
                          <>
                            <button className="btn btn-warning btn-sm" onClick={() => handleRecordResults(heat)}>Record Results</button>
                            <button className="btn btn-primary btn-sm" onClick={() => handleCompleteHeat(heat.id)}>Complete</button>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="heat-lanes">
                      {heat.lanes.map(lane => (
                        <div key={lane.id} className="lane-slot">
                          <div className="lane-number">Lane {lane.laneNumber}</div>
                          {lane.carName ? (
                            <>
                              <div className="car-name">{lane.carName}</div>
                              <div className="car-owner">{lane.ownerName}</div>
                              {lane.placement && <div><strong>#{lane.placement}</strong></div>}
                              {lane.finishTime && <div style={{ fontSize: '0.8rem' }}>{lane.finishTime}s</div>}
                            </>
                          ) : (
                            <div className="text-muted">— BYE —</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Race Control Tab */}
      {tab === 'race' && (
        <div>
          <h3 className="mb-4">Race Control</h3>
          <p className="text-muted mb-4">Select a bracket from the Brackets tab and generate heats to start racing. Use Start/Record Results/Complete to run each heat.</p>
          {event.brackets.map(bracket => (
            <div key={bracket.id} className="card">
              <div className="flex-between">
                <h4>{bracket.name} <span className={`badge badge-${bracket.status.toLowerCase()}`}>{bracket.status}</span></h4>
                <button className="btn btn-primary btn-sm" onClick={() => { setTab('brackets'); loadBracketDetail(bracket.id); }}>
                  Manage Heats
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}