import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { eventsApi } from '../services/api';
import type { EventResponse, CreateEventRequest } from '../types';

export default function DashboardPage() {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const navigate = useNavigate();

  const [form, setForm] = useState<CreateEventRequest>({
    name: '',
    date: new Date().toISOString().split('T')[0],
    location: '',
    laneCount: 4,
    format: 'Points',
    laneRotation: true,
    checkInRequired: false,
  });

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const data = await eventsApi.getAll();
      setEvents(data);
    } catch (err) {
      console.error('Failed to load events', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await eventsApi.create(form);
      navigate(`/events/${created.id}`);
    } catch (err) {
      console.error('Failed to create event', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this event?')) return;
    try {
      await eventsApi.delete(id);
      setEvents(events.filter(e => e.id !== id));
    } catch (err) {
      console.error('Failed to delete event', err);
    }
  };

  if (loading) return <div className="loading">Loading events...</div>;

  return (
    <div className="app-container">
      <div className="flex-between mb-4">
        <h2>Your Events</h2>
        <div className="btn-group">
          <button
            className="btn btn-warning"
            disabled={seeding}
            onClick={async () => {
              setSeeding(true);
              try {
                const created = await eventsApi.seedTestData();
                navigate(`/events/${created.id}`);
              } catch (err: any) {
                const message = err?.response?.data || err?.message || 'Unknown error';
                alert(`Failed to seed test data: ${JSON.stringify(message)}`);
                console.error('Failed to seed test data', err);
              } finally {
                setSeeding(false);
              }
            }}
          >
            {seeding ? 'Generating...' : '🧪 Generate Test Data'}
          </button>
          <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cancel' : '+ New Event'}
          </button>
        </div>
      </div>

      {showForm && (
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Create New Event</h3>
          <form onSubmit={handleCreate}>
            <div className="form-row">
              <div className="form-group">
                <label>Event Name</label>
                <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Date</label>
                <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label>Location</label>
              <input type="text" value={form.location || ''} onChange={e => setForm({ ...form, location: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Number of Lanes</label>
                <input type="number" min={2} max={10} value={form.laneCount} onChange={e => setForm({ ...form, laneCount: parseInt(e.target.value) })} />
              </div>
              <div className="form-group">
                <label>Format</label>
                <select value={form.format} onChange={e => setForm({ ...form, format: e.target.value as any })}>
                  <option value="Points">Points (Best Average)</option>
                  <option value="Elimination">Elimination</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-check">
                <input type="checkbox" id="laneRotation" checked={form.laneRotation} onChange={e => setForm({ ...form, laneRotation: e.target.checked })} />
                <label htmlFor="laneRotation">Lane Rotation (each car races in every lane)</label>
              </div>
              <div className="form-check">
                <input type="checkbox" id="checkIn" checked={form.checkInRequired} onChange={e => setForm({ ...form, checkInRequired: e.target.checked })} />
                <label htmlFor="checkIn">Require Car Check-In</label>
              </div>
            </div>
            <button type="submit" className="btn btn-success mt-4">Create Event</button>
          </form>
        </div>
      )}

      {events.length === 0 ? (
        <div className="empty-state">
          <p>No events yet. Create your first Pinewood Derby event!</p>
        </div>
      ) : (
        events.map(event => (
          <div key={event.id} className="card" style={{ cursor: 'pointer' }} onClick={() => navigate(`/events/${event.id}`)}>
            <div className="flex-between">
              <div>
                <h3>{event.name}</h3>
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {new Date(event.date).toLocaleDateString()} {event.location && `• ${event.location}`}
                </p>
                <p style={{ fontSize: '0.85rem', marginTop: 4 }}>
                  {event.laneCount} lanes • {event.format} • {event.bracketCount} brackets • {event.carCount} cars
                </p>
              </div>
              <div className="btn-group" onClick={e => e.stopPropagation()}>
                <span className="badge badge-upcoming" style={{ fontSize: '0.8rem' }}>
                  Code: {event.shareCode}
                </span>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(event.id)}>
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}