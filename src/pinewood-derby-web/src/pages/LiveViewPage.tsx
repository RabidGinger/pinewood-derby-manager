import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { HubConnectionBuilder } from '@microsoft/signalr';
import { liveApi } from '../services/api';
import type { LiveRaceStatusResponse, BracketResponse, StandingResponse } from '../types';

const SIGNALR_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5062';

export default function LiveViewPage() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [status, setStatus] = useState<LiveRaceStatusResponse | null>(null);
  const [brackets, setBrackets] = useState<BracketResponse[]>([]);
  const [standings, setStandings] = useState<StandingResponse[]>([]);
  const [selectedBracketId, setSelectedBracketId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shareCode) return;
    loadData();

    // Set up SignalR
    const connection = new HubConnectionBuilder()
      .withUrl(`${SIGNALR_URL}/hubs/race`)
      .withAutomaticReconnect()
      .build();

    connection.start().then(() => {
      connection.invoke('JoinEvent', shareCode);
    }).catch(err => console.error('SignalR connection failed', err));

    connection.on('HeatStarted', () => loadData());
    connection.on('HeatCompleted', () => loadData());
    connection.on('ResultsUpdated', () => loadData());
    connection.on('StandingsUpdated', () => {
      if (selectedBracketId) loadStandings(selectedBracketId);
    });

    // Auto-refresh every 10 seconds as backup
    const interval = setInterval(loadData, 10000);

    return () => {
      connection.stop();
      clearInterval(interval);
    };
  }, [shareCode]);

  useEffect(() => {
    if (selectedBracketId) loadStandings(selectedBracketId);
  }, [selectedBracketId]);

  const loadData = async () => {
    try {
      const [statusData, bracketsData] = await Promise.all([
        liveApi.getStatus(shareCode!),
        liveApi.getBrackets(shareCode!),
      ]);
      setStatus(statusData);
      setBrackets(bracketsData);
      if (!selectedBracketId && bracketsData.length > 0) {
        setSelectedBracketId(bracketsData[0].id);
      }
    } catch (err) {
      setError('Unable to load race data. Check the share code.');
    } finally {
      setLoading(false);
    }
  };

  const loadStandings = async (bracketId: string) => {
    try {
      const data = await liveApi.getStandings(shareCode!, bracketId);
      setStandings(data);
    } catch (err) {
      console.error('Failed to load standings', err);
    }
  };

  if (loading) return <div className="loading">Loading race data...</div>;
  if (error) return <div className="empty-state">{error}</div>;
  if (!status) return <div className="empty-state">No race data available.</div>;

  const racingNow = status.allCars.filter(c => c.status === 'Racing Now');
  const upNext = status.allCars.filter(c => c.status === 'Up Next');
  const upcoming = status.allCars.filter(c => c.status === 'Upcoming');
  const completed = status.allCars.filter(c => c.status === 'Completed');

  return (
    <div className="app-container">
      <div className="text-center mb-4">
        <h1>🏎️ {status.event.name}</h1>
        <p className="text-muted">
          {new Date(status.event.date).toLocaleDateString()} {status.event.location && `• ${status.event.location}`}
        </p>
      </div>

      {/* Current Heat */}
      {status.currentHeat ? (
        <div className="card" style={{ borderLeft: '4px solid var(--success)' }}>
          <h3>🟢 Racing Now — {status.currentBracketName} — Heat {status.currentHeat.heatNumber}</h3>
          <div className="heat-lanes">
            {status.currentHeat.lanes.map(lane => (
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
      ) : (
        <div className="card text-center">
          <p className="text-muted">No heat currently racing.</p>
        </div>
      )}

      {/* Next Heat */}
      {status.nextHeat && (
        <div className="card" style={{ borderLeft: '4px solid var(--primary-light)' }}>
          <h3>⏭️ Up Next — Heat {status.nextHeat.heatNumber}</h3>
          <div className="heat-lanes">
            {status.nextHeat.lanes.map(lane => (
              <div key={lane.id} className="lane-slot">
                <div className="lane-number">Lane {lane.laneNumber}</div>
                {lane.carName ? (
                  <>
                    <div className="car-name">{lane.carName}</div>
                    <div className="car-owner">{lane.ownerName}</div>
                  </>
                ) : (
                  <div className="text-muted">— BYE —</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Cars Status */}
      <div className="card">
        <h3 className="mb-4">All Cars</h3>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Car</th>
              <th>Owner</th>
              <th>Bracket</th>
              <th>Status</th>
              <th>Heat</th>
              <th>Lane</th>
            </tr>
          </thead>
          <tbody>
            {[...racingNow, ...upNext, ...upcoming, ...completed].map((car, i) => (
              <tr key={`${car.carId}-${car.bracketName}-${i}`}>
                <td>{car.carNumber}</td>
                <td><strong>{car.carName}</strong></td>
                <td>{car.ownerName}</td>
                <td>{car.bracketName}</td>
                <td>
                  <span className={`badge ${
                    car.status === 'Racing Now' ? 'badge-racing' :
                    car.status === 'Up Next' ? 'badge-active' :
                    car.status === 'Upcoming' ? 'badge-upcoming' :
                    'badge-completed'
                  }`}>{car.status}</span>
                </td>
                <td>{car.heatNumber || '—'}</td>
                <td>{car.laneNumber || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Standings */}
      <div className="card">
        <div className="flex-between mb-4">
          <h3>Standings</h3>
          <select value={selectedBracketId} onChange={e => setSelectedBracketId(e.target.value)}>
            {brackets.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        {standings.length === 0 ? (
          <p className="text-muted">No results yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Car</th>
                <th>Owner</th>
                <th>Races</th>
                <th>Wins</th>
                <th>Avg Time</th>
                <th>Best Time</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {standings.map(s => (
                <tr key={s.carId} style={s.eliminated ? { opacity: 0.5 } : {}}>
                  <td><strong>{s.rank}</strong></td>
                  <td>{s.carName} {s.eliminated && <span className="badge badge-eliminated">Eliminated</span>}</td>
                  <td>{s.ownerName}</td>
                  <td>{s.totalRaces}</td>
                  <td>{s.wins}</td>
                  <td>{s.averageTime?.toFixed(4) || '—'}</td>
                  <td>{s.bestTime?.toFixed(4) || '—'}</td>
                  <td><strong>{s.totalPoints}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}