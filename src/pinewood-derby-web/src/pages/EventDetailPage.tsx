import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { eventsApi, carsApi, bracketsApi, raceApi } from '../services/api';
import type {
  EventDetailResponse, BracketDetailResponse, HeatResponse,
  CreateCarRequest, CreateBracketRequest, CreateEventRequest, RecordResultRequest, CarResponse
} from '../types';

export default function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const [event, setEvent] = useState<EventDetailResponse | null>(null);
  const [selectedBracket, setSelectedBracket] = useState<BracketDetailResponse | null>(null);
  const [tab, setTab] = useState<'cars' | 'brackets' | 'race'>('cars');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Car form state
  const [showCarForm, setShowCarForm] = useState(false);
  const [editingCarId, setEditingCarId] = useState<string | null>(null);
  const [carForm, setCarForm] = useState<CreateCarRequest>({ carName: '', ownerName: '', carNumber: 1 });

  // Bracket form state
  const [showBracketForm, setShowBracketForm] = useState(false);
  const [editingBracketId, setEditingBracketId] = useState<string | null>(null);
  const [bracketForm, setBracketForm] = useState<CreateBracketRequest>({ name: '', sortOrder: 0 });

  // Event edit state
  const [showEventEdit, setShowEventEdit] = useState(false);
  const [eventForm, setEventForm] = useState<CreateEventRequest>({
    name: '', date: '', location: '', laneCount: 4, format: 'Points', laneRotation: true, checkInRequired: false,
  });

  // Heat editing state
  const [editingHeatId, setEditingHeatId] = useState<string | null>(null);
  const [editingLanes, setEditingLanes] = useState<{ laneNumber: number; carId: string | null }[]>([]);

  // Car assignment state
  const [showAssignCars, setShowAssignCars] = useState<string | null>(null);
  const [selectedCarIds, setSelectedCarIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (eventId) loadEvent();
  }, [eventId]);

  const loadEvent = async () => {
    try {
      setError('');
      const data = await eventsApi.getById(eventId!);
      setEvent(data);
    } catch (err: any) {
      console.error('Failed to load event', err);
      setError('Failed to load event: ' + (err.response?.data || err.message));
    } finally {
      setLoading(false);
    }
  };

  const loadBracketDetail = async (bracketId: string) => {
    try {
      setError('');
      const data = await bracketsApi.getById(eventId!, bracketId);
      setSelectedBracket(data);
    } catch (err: any) {
      console.error('Failed to load bracket', err);
      setError('Failed to load bracket details: ' + (err.response?.data || err.message));
    }
  };

  // ============ EVENT EDIT ============

  const startEditEvent = () => {
    if (!event) return;
    setEventForm({
      name: event.name,
      date: event.date.split('T')[0],
      location: event.location || '',
      laneCount: event.laneCount,
      format: event.format,
      laneRotation: event.laneRotation,
      checkInRequired: event.checkInRequired,
    });
    setShowEventEdit(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      await eventsApi.update(eventId!, eventForm);
      setShowEventEdit(false);
      await loadEvent();
    } catch (err: any) {
      console.error('Failed to update event', err);
      setError('Failed to update event: ' + (err.response?.data || err.message));
    }
  };

  // ============ CARS ============

  const resetCarForm = () => {
    setCarForm({ carName: '', ownerName: '', carNumber: (event?.cars.length || 0) + 1 });
    setEditingCarId(null);
    setShowCarForm(false);
  };

  const startEditCar = (car: CarResponse) => {
    setCarForm({
      carName: car.carName,
      ownerName: car.ownerName,
      carNumber: car.carNumber,
      den: car.den || undefined,
      pack: car.pack || undefined,
      weight: car.weight || undefined,
      photoUrl: car.photoUrl || undefined,
    });
    setEditingCarId(car.id);
    setShowCarForm(true);
  };

  const handleSaveCar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      if (editingCarId) {
        const existing = event?.cars.find(c => c.id === editingCarId);
        await carsApi.update(eventId!, editingCarId, {
          ...carForm,
          checkedIn: existing?.checkedIn || false,
        });
      } else {
        await carsApi.create(eventId!, carForm);
      }
      resetCarForm();
      await loadEvent();
    } catch (err: any) {
      console.error('Failed to save car', err);
      setError('Failed to save car: ' + (err.response?.data || err.message));
    }
  };

  const handleDeleteCar = async (carId: string) => {
    if (!confirm('Delete this car? This will also remove it from all brackets and heats.')) return;
    try {
      await carsApi.delete(eventId!, carId);
      await loadEvent();
    } catch (err: any) {
      setError('Failed to delete car: ' + (err.response?.data || err.message));
    }
  };

  const handleCheckIn = async (carId: string, isCheckedIn: boolean) => {
    try {
      if (isCheckedIn) await carsApi.checkOut(eventId!, carId);
      else await carsApi.checkIn(eventId!, carId);
      await loadEvent();
    } catch (err: any) {
      setError('Failed to update check-in: ' + (err.response?.data || err.message));
    }
  };

  // ============ BRACKETS ============

  const resetBracketForm = () => {
    setBracketForm({ name: '', sortOrder: 0 });
    setEditingBracketId(null);
    setShowBracketForm(false);
  };

  const startEditBracket = (bracket: any) => {
    setBracketForm({
      name: bracket.name,
      description: bracket.description || undefined,
      rules: bracket.rules || undefined,
      formatOverride: bracket.formatOverride || undefined,
      sortOrder: bracket.sortOrder,
    });
    setEditingBracketId(bracket.id);
    setShowBracketForm(true);
  };

  const handleSaveBracket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      if (editingBracketId) {
        await bracketsApi.update(eventId!, editingBracketId, bracketForm);
      } else {
        await bracketsApi.create(eventId!, { ...bracketForm, sortOrder: event?.brackets.length || 0 });
      }
      resetBracketForm();
      await loadEvent();
    } catch (err: any) {
      console.error('Failed to save bracket', err);
      setError('Failed to save bracket: ' + (err.response?.data || err.message));
    }
  };

  const handleDeleteBracket = async (bracketId: string) => {
    if (!confirm('Delete this bracket and all its heats?')) return;
    try {
      await bracketsApi.delete(eventId!, bracketId);
      if (selectedBracket?.id === bracketId) setSelectedBracket(null);
      await loadEvent();
    } catch (err: any) {
      setError('Failed to delete bracket: ' + (err.response?.data || err.message));
    }
  };

  // ============ CAR ASSIGNMENT ============

  const openAssignCars = async (bracketId: string) => {
    try {
      const detail = await bracketsApi.getById(eventId!, bracketId);
      const assignedIds = new Set(detail.cars.map(c => c.id));
      setSelectedCarIds(assignedIds);
      setShowAssignCars(bracketId);
    } catch (err: any) {
      setError('Failed to load bracket for assignment: ' + (err.response?.data || err.message));
    }
  };

  const toggleCarSelection = (carId: string) => {
    setSelectedCarIds(prev => {
      const next = new Set(prev);
      if (next.has(carId)) next.delete(carId);
      else next.add(carId);
      return next;
    });
  };

  const handleSaveAssignment = async () => {
    if (!showAssignCars) return;
    try {
      setError('');
      await bracketsApi.assignCars(eventId!, showAssignCars, Array.from(selectedCarIds));
      setShowAssignCars(null);
      await loadEvent();
      await loadBracketDetail(showAssignCars);
    } catch (err: any) {
      setError('Failed to assign cars: ' + (err.response?.data || err.message));
    }
  };

  // ============ HEATS ============

  const handleGenerateHeats = async (bracketId: string) => {
    try {
      setError('');
      // Check if bracket has cars assigned
      const detail = await bracketsApi.getById(eventId!, bracketId);
      if (detail.cars.length === 0) {
        setError('Cannot generate heats: No cars assigned to this bracket. Assign cars first.');
        return;
      }
      const heats = await bracketsApi.generateHeats(eventId!, bracketId);
      console.log(`Generated ${heats.length} heats for bracket ${bracketId}`);
      await loadEvent();
      await loadBracketDetail(bracketId);
    } catch (err: any) {
      console.error('Failed to generate heats', err);
      setError('Failed to generate heats: ' + JSON.stringify(err.response?.data || err.message));
    }
  };

  const startEditHeat = (heat: HeatResponse) => {
    setEditingHeatId(heat.id);
    setEditingLanes(heat.lanes.map(l => ({ laneNumber: l.laneNumber, carId: l.carId || null })));
  };

  const handleSaveHeatLanes = async () => {
    if (!editingHeatId) return;
    try {
      setError('');
      await raceApi.updateHeatLanes(eventId!, editingHeatId, editingLanes);
      setEditingHeatId(null);
      setEditingLanes([]);
      if (selectedBracket) await loadBracketDetail(selectedBracket.id);
    } catch (err: any) {
      console.error('Failed to update heat lanes', err);
      setError('Failed to update heat lanes: ' + JSON.stringify(err.response?.data || err.message));
    }
  };

  const handleStartHeat = async (heatId: string) => {
    try {
      setError('');
      await raceApi.startHeat(eventId!, heatId);
      if (selectedBracket) await loadBracketDetail(selectedBracket.id);
    } catch (err: any) {
      setError('Failed to start heat: ' + (err.response?.data || err.message));
    }
  };

  const handleCompleteHeat = async (heatId: string) => {
    try {
      setError('');
      await raceApi.completeHeat(eventId!, heatId);
      if (selectedBracket) await loadBracketDetail(selectedBracket.id);
    } catch (err: any) {
      setError('Failed to complete heat: ' + (err.response?.data || err.message));
    }
  };

  const handleResetHeat = async (heatId: string) => {
    if (!confirm('Reset this heat? All results will be cleared.')) return;
    try {
      setError('');
      await raceApi.resetHeat(eventId!, heatId);
      if (selectedBracket) await loadBracketDetail(selectedBracket.id);
    } catch (err: any) {
      setError('Failed to reset heat: ' + (err.response?.data || err.message));
    }
  };

  const handleRecordResults = async (heat: HeatResponse) => {
    const results: RecordResultRequest[] = [];
    for (const lane of heat.lanes) {
      if (!lane.carId) continue;
      const placementStr = prompt(
        `Placement for ${lane.carName} (Lane ${lane.laneNumber}):`,
        lane.placement?.toString() || ''
      );
      if (placementStr === null) return; // User cancelled
      const timeStr = prompt(
        `Time (seconds) for ${lane.carName} (Lane ${lane.laneNumber}), leave blank if N/A:`,
        lane.finishTime?.toString() || ''
      );
      if (timeStr === null) return; // User cancelled
      results.push({
        heatLaneId: lane.id,
        placement: placementStr ? parseInt(placementStr) : undefined,
        finishTime: timeStr ? parseFloat(timeStr) : undefined,
      });
    }
    try {
      setError('');
      await raceApi.recordResults(eventId!, heat.id, results);
      if (selectedBracket) await loadBracketDetail(selectedBracket.id);
    } catch (err: any) {
      setError('Failed to record results: ' + (err.response?.data || err.message));
    }
  };

  if (loading) return <div className="loading">Loading event...</div>;
  if (!event) return <div className="loading">Event not found</div>;

  return (
    <div className="app-container">
      {/* Error Banner */}
      {error && (
        <div style={{ background: '#fecaca', color: '#991b1b', padding: '10px 16px', borderRadius: 8, marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{error}</span>
          <button onClick={() => setError('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 'bold', color: '#991b1b' }}>✕</button>
        </div>
      )}

      {/* Header */}
      <div className="flex-between mb-4">
        <div>
          <Link to="/" style={{ color: 'var(--primary)', fontSize: '0.85rem' }}>← Back to Events</Link>
          <h2>{event.name}</h2>
          <p className="text-muted" style={{ fontSize: '0.85rem' }}>
            {new Date(event.date).toLocaleDateString()} {event.location && `• ${event.location}`} • {event.laneCount} lanes • {event.format}
            {event.laneRotation && ' • Lane Rotation'} {event.checkInRequired && ' • Check-in Required'}
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ fontSize: '0.85rem' }}>Share Code: <strong>{event.shareCode}</strong></p>
          <div className="btn-group mt-2">
            <button className="btn btn-outline btn-sm" onClick={startEditEvent}>✏️ Edit Event</button>
            <Link to={`/live/${event.shareCode}`} className="btn btn-outline btn-sm">Spectator View</Link>
            <Link to={`/display/${event.shareCode}`} className="btn btn-outline btn-sm">Projector View</Link>
          </div>
        </div>
      </div>

      {/* Event Edit Form */}
      {showEventEdit && (
        <div className="card mb-4">
          <h3 style={{ marginBottom: 16 }}>Edit Event</h3>
          <form onSubmit={handleSaveEvent}>
            <div className="form-row">
              <div className="form-group">
                <label>Event Name</label>
                <input type="text" value={eventForm.name} onChange={e => setEventForm({ ...eventForm, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Date</label>
                <input type="date" value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label>Location</label>
              <input type="text" value={eventForm.location || ''} onChange={e => setEventForm({ ...eventForm, location: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Number of Lanes</label>
                <input type="number" min={2} max={10} value={eventForm.laneCount} onChange={e => setEventForm({ ...eventForm, laneCount: parseInt(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>Format</label>
                <select value={eventForm.format} onChange={e => setEventForm({ ...eventForm, format: e.target.value as any })}>
                  <option value="Points">Points (Best Average)</option>
                  <option value="Elimination">Elimination</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-check">
                <input type="checkbox" id="editLaneRotation" checked={eventForm.laneRotation} onChange={e => setEventForm({ ...eventForm, laneRotation: e.target.checked })} />
                <label htmlFor="editLaneRotation">Lane Rotation (each car races in every lane)</label>
              </div>
              <div className="form-check">
                <input type="checkbox" id="editCheckIn" checked={eventForm.checkInRequired} onChange={e => setEventForm({ ...eventForm, checkInRequired: e.target.checked })} />
                <label htmlFor="editCheckIn">Require Car Check-In</label>
              </div>
            </div>
            <div className="btn-group mt-4">
              <button type="submit" className="btn btn-success">Save Changes</button>
              <button type="button" className="btn btn-outline" onClick={() => setShowEventEdit(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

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

      {/* ============ CARS TAB ============ */}
      {tab === 'cars' && (
        <div>
          <div className="flex-between mb-4">
            <h3>Registered Cars</h3>
            <button className="btn btn-primary btn-sm" onClick={() => { resetCarForm(); setShowCarForm(!showCarForm); }}>
              {showCarForm && !editingCarId ? 'Cancel' : '+ Add Car'}
            </button>
          </div>

          {showCarForm && (
            <div className="card">
              <h4 style={{ marginBottom: 12 }}>{editingCarId ? 'Edit Car' : 'Add New Car'}</h4>
              <form onSubmit={handleSaveCar}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Car Name *</label>
                    <input type="text" value={carForm.carName} onChange={e => setCarForm({ ...carForm, carName: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Owner Name *</label>
                    <input type="text" value={carForm.ownerName} onChange={e => setCarForm({ ...carForm, ownerName: e.target.value })} required />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Car Number *</label>
                    <input type="number" value={carForm.carNumber} onChange={e => setCarForm({ ...carForm, carNumber: parseInt(e.target.value) })} required />
                  </div>
                  <div className="form-group">
                    <label>Den</label>
                    <input type="text" value={carForm.den || ''} onChange={e => setCarForm({ ...carForm, den: e.target.value || undefined })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Pack</label>
                    <input type="text" value={carForm.pack || ''} onChange={e => setCarForm({ ...carForm, pack: e.target.value || undefined })} />
                  </div>
                  <div className="form-group">
                    <label>Weight (oz)</label>
                    <input type="number" step="0.001" value={carForm.weight ?? ''} onChange={e => setCarForm({ ...carForm, weight: e.target.value ? parseFloat(e.target.value) : undefined })} />
                  </div>
                </div>
                <div className="btn-group">
                  <button type="submit" className="btn btn-success">{editingCarId ? 'Save Changes' : 'Add Car'}</button>
                  {editingCarId && <button type="button" className="btn btn-outline" onClick={resetCarForm}>Cancel Edit</button>}
                </div>
              </form>
            </div>
          )}

          {event.cars.length === 0 ? (
            <div className="empty-state">No cars registered yet. Click "+ Add Car" to get started.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Car Name</th>
                  <th>Owner</th>
                  <th>Den</th>
                  <th>Weight</th>
                  <th>Checked In</th>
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
                    <td>
                      <button className={`btn btn-sm ${car.checkedIn ? 'btn-success' : 'btn-outline'}`}
                        onClick={() => handleCheckIn(car.id, car.checkedIn)}>
                        {car.checkedIn ? '✓ In' : 'Check In'}
                      </button>
                    </td>
                    <td>{car.bracketNames.length > 0 ? car.bracketNames.join(', ') : <span className="text-muted">None</span>}</td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-outline btn-sm" onClick={() => startEditCar(car)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteCar(car.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ============ BRACKETS TAB ============ */}
      {tab === 'brackets' && (
        <div>
          <div className="flex-between mb-4">
            <h3>Brackets</h3>
            <button className="btn btn-primary btn-sm" onClick={() => { resetBracketForm(); setShowBracketForm(!showBracketForm); }}>
              {showBracketForm && !editingBracketId ? 'Cancel' : '+ Add Bracket'}
            </button>
          </div>

          {showBracketForm && (
            <div className="card">
              <h4 style={{ marginBottom: 12 }}>{editingBracketId ? 'Edit Bracket' : 'Add New Bracket'}</h4>
              <form onSubmit={handleSaveBracket}>
                <div className="form-group">
                  <label>Bracket Name *</label>
                  <input type="text" value={bracketForm.name} onChange={e => setBracketForm({ ...bracketForm, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea rows={2} value={bracketForm.description || ''} onChange={e => setBracketForm({ ...bracketForm, description: e.target.value || undefined })} />
                </div>
                <div className="form-group">
                  <label>Rules</label>
                  <textarea rows={2} value={bracketForm.rules || ''} onChange={e => setBracketForm({ ...bracketForm, rules: e.target.value || undefined })} />
                </div>
                <div className="form-group">
                  <label>Format Override (leave empty to use event default)</label>
                  <select value={bracketForm.formatOverride || ''} onChange={e => setBracketForm({ ...bracketForm, formatOverride: e.target.value ? e.target.value as any : undefined })}>
                    <option value="">Use Event Default ({event.format})</option>
                    <option value="Points">Points</option>
                    <option value="Elimination">Elimination</option>
                  </select>
                </div>
                <div className="btn-group">
                  <button type="submit" className="btn btn-success">{editingBracketId ? 'Save Changes' : 'Add Bracket'}</button>
                  {editingBracketId && <button type="button" className="btn btn-outline" onClick={resetBracketForm}>Cancel Edit</button>}
                </div>
              </form>
            </div>
          )}

          {/* Car Assignment Modal */}
          {showAssignCars && (
            <div className="card" style={{ borderLeft: '4px solid var(--primary)' }}>
              <h4 style={{ marginBottom: 12 }}>
                Assign Cars to: {event.brackets.find(b => b.id === showAssignCars)?.name}
              </h4>
              <p className="text-muted mb-4" style={{ fontSize: '0.85rem' }}>
                Check the cars you want to include in this bracket. Uncheck to remove.
              </p>
              <div className="btn-group mb-4">
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedCarIds(new Set(event.cars.map(c => c.id)))}>
                  Select All
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedCarIds(new Set())}>
                  Deselect All
                </button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Assign</th>
                    <th>#</th>
                    <th>Car Name</th>
                    <th>Owner</th>
                    <th>Den</th>
                  </tr>
                </thead>
                <tbody>
                  {event.cars.map(car => (
                    <tr key={car.id} style={{ cursor: 'pointer' }} onClick={() => toggleCarSelection(car.id)}>
                      <td>
                        <input type="checkbox" checked={selectedCarIds.has(car.id)} onChange={() => toggleCarSelection(car.id)} />
                      </td>
                      <td>{car.carNumber}</td>
                      <td><strong>{car.carName}</strong></td>
                      <td>{car.ownerName}</td>
                      <td>{car.den || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="btn-group mt-4">
                <button className="btn btn-success" onClick={handleSaveAssignment}>
                  Save Assignment ({selectedCarIds.size} cars)
                </button>
                <button className="btn btn-outline" onClick={() => setShowAssignCars(null)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Bracket List */}
          {event.brackets.length === 0 && !showBracketForm ? (
            <div className="empty-state">No brackets yet. Click "+ Add Bracket" to create one.</div>
          ) : (
            event.brackets.map(bracket => (
              <div key={bracket.id} className="card">
                <div className="flex-between">
                  <div>
                    <h4>
                      {bracket.name}{' '}
                      <span className={`badge badge-${bracket.status.toLowerCase()}`}>{bracket.status}</span>
                    </h4>
                    {bracket.description && <p className="text-muted" style={{ fontSize: '0.85rem' }}>{bracket.description}</p>}
                    <p style={{ fontSize: '0.85rem' }}>
                      {bracket.carCount} cars • {bracket.heatCount} heats
                      {bracket.formatOverride && ` • Format: ${bracket.formatOverride}`}
                    </p>
                  </div>
                  <div className="btn-group">
                    <button className="btn btn-outline btn-sm" onClick={() => openAssignCars(bracket.id)}>
                      Assign Cars
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => handleGenerateHeats(bracket.id)}>
                      {bracket.heatCount > 0 ? 'Regenerate Heats' : 'Generate Heats'}
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => loadBracketDetail(bracket.id)}>
                      View Heats
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => startEditBracket(bracket)}>
                      Edit
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDeleteBracket(bracket.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Heat Details for Selected Bracket */}
          {selectedBracket && (
            <div className="card mt-4">
              <div className="flex-between mb-4">
                <h3>{selectedBracket.name} — Heats ({selectedBracket.heats.length})</h3>
                <button className="btn btn-outline btn-sm" onClick={() => setSelectedBracket(null)}>Close</button>
              </div>
              {selectedBracket.heats.length === 0 ? (
                <p className="text-muted">No heats generated yet. Assign cars and click "Generate Heats".</p>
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
                          <>
                            <button className="btn btn-outline btn-sm" onClick={() => startEditHeat(heat)}>✏️ Edit</button>
                            <button className="btn btn-success btn-sm" onClick={() => handleStartHeat(heat.id)}>▶ Start</button>
                          </>
                        )}
                        {heat.status === 'Active' && (
                          <>
                            <button className="btn btn-warning btn-sm" onClick={() => handleRecordResults(heat)}>📝 Record Results</button>
                            <button className="btn btn-primary btn-sm" onClick={() => handleCompleteHeat(heat.id)}>✓ Complete</button>
                          </>
                        )}
                        {heat.status === 'Completed' && (
                          <>
                            <button className="btn btn-warning btn-sm" onClick={() => handleRecordResults(heat)}>📝 Edit Results</button>
                            <button className="btn btn-outline btn-sm" onClick={() => handleResetHeat(heat.id)}>↺ Reset</button>
                          </>
                        )}
                      </div>
                    </div>
                    {editingHeatId === heat.id ? (
                      <div style={{ marginTop: 8 }}>
                        <div className="heat-lanes">
                          {editingLanes.map((lane, idx) => (
                            <div key={lane.laneNumber} className="lane-slot">
                              <div className="lane-number">Lane {lane.laneNumber}</div>
                              <select
                                value={lane.carId || ''}
                                onChange={e => {
                                  const updated = [...editingLanes];
                                  updated[idx] = { ...updated[idx], carId: e.target.value || null };
                                  setEditingLanes(updated);
                                }}
                                style={{ width: '100%', padding: '4px', fontSize: '0.85rem' }}
                              >
                                <option value="">— BYE —</option>
                                {selectedBracket?.cars.map(car => (
                                  <option key={car.id} value={car.id}>#{car.carNumber} {car.carName}</option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                        <div className="btn-group mt-2">
                          <button className="btn btn-success btn-sm" onClick={handleSaveHeatLanes}>💾 Save Lanes</button>
                          <button className="btn btn-outline btn-sm" onClick={() => { setEditingHeatId(null); setEditingLanes([]); }}>Cancel</button>
                        </div>
                        <p className="text-muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                          Swaps will cascade to all subsequent upcoming heats.
                        </p>
                      </div>
                    ) : (
                      <div className="heat-lanes">
                        {heat.lanes.map(lane => (
                          <div key={lane.id} className="lane-slot">
                            <div className="lane-number">Lane {lane.laneNumber}</div>
                            {lane.carName ? (
                              <>
                                <div className="car-name">{lane.carName}</div>
                                <div className="car-owner">{lane.ownerName}</div>
                                {lane.placement != null && <div style={{ fontWeight: 'bold', color: lane.placement === 1 ? 'var(--success)' : undefined }}>#{lane.placement}</div>}
                                {lane.finishTime != null && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{lane.finishTime}s</div>}
                              </>
                            ) : (
                              <div className="text-muted">— BYE —</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ============ RACE CONTROL TAB ============ */}
      {tab === 'race' && (
        <div>
          <h3 className="mb-4">Race Control</h3>
          {event.brackets.length === 0 ? (
            <div className="empty-state">
              <p>No brackets yet. Go to the Brackets tab to create brackets, assign cars, and generate heats.</p>
            </div>
          ) : (
            event.brackets.map(bracket => (
              <div key={bracket.id} className="card">
                <div className="flex-between">
                  <div>
                    <h4>
                      {bracket.name}{' '}
                      <span className={`badge badge-${bracket.status.toLowerCase()}`}>{bracket.status}</span>
                    </h4>
                    <p style={{ fontSize: '0.85rem' }}>{bracket.carCount} cars • {bracket.heatCount} heats</p>
                  </div>
                  <div className="btn-group">
                    <button className="btn btn-primary btn-sm" onClick={() => { setTab('brackets'); loadBracketDetail(bracket.id); }}>
                      Manage Heats →
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}