import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { HubConnectionBuilder } from '@microsoft/signalr';
import { liveApi } from '../services/api';
import type { LiveRaceStatusResponse, StandingResponse, BracketResponse } from '../types';

const SIGNALR_URL = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5062';

export default function DisplayViewPage() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [status, setStatus] = useState<LiveRaceStatusResponse | null>(null);
  const [brackets, setBrackets] = useState<BracketResponse[]>([]);
  const [standings, setStandings] = useState<StandingResponse[]>([]);
  const [showStandings, setShowStandings] = useState(false);
  const [activeBracketIdx, setActiveBracketIdx] = useState(0);

  useEffect(() => {
    if (!shareCode) return;
    loadData();

    const connection = new HubConnectionBuilder()
      .withUrl(`${SIGNALR_URL}/hubs/race`)
      .withAutomaticReconnect()
      .build();

    connection.start().then(() => {
      connection.invoke('JoinEvent', shareCode);
    }).catch(err => console.error('SignalR connection failed', err));

    connection.on('HeatStarted', () => loadData());
    connection.on('HeatCompleted', () => { loadData(); setShowStandings(true); });
    connection.on('ResultsUpdated', () => loadData());

    const interval = setInterval(loadData, 8000);

    // Rotate standings display between heats
    const standingsRotation = setInterval(() => {
      setShowStandings(prev => !prev);
      setActiveBracketIdx(prev => prev + 1);
    }, 15000);

    return () => {
      connection.stop();
      clearInterval(interval);
      clearInterval(standingsRotation);
    };
  }, [shareCode]);

  useEffect(() => {
    if (brackets.length > 0) {
      const idx = activeBracketIdx % brackets.length;
      liveApi.getStandings(shareCode!, brackets[idx].id).then(setStandings).catch(() => {});
    }
  }, [activeBracketIdx, brackets]);

  const loadData = async () => {
    try {
      const [statusData, bracketsData] = await Promise.all([
        liveApi.getStatus(shareCode!),
        liveApi.getBrackets(shareCode!),
      ]);
      setStatus(statusData);
      setBrackets(bracketsData);
    } catch (err) {
      console.error('Failed to load data', err);
    }
  };

  if (!status) {
    return (
      <div className="display-mode" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <h1>🏎️ Loading Race Data...</h1>
      </div>
    );
  }

  const currentBracketName = brackets.length > 0 ? brackets[activeBracketIdx % brackets.length]?.name : '';

  return (
    <div className="display-mode">
      <h1>🏎️ {status.event.name}</h1>

      {/* Current Heat - Big Display */}
      {status.currentHeat ? (
        <div>
          <h2 style={{ textAlign: 'center', color: '#22c55e' }}>
            🟢 RACING NOW — {status.currentBracketName} — Heat {status.currentHeat.heatNumber}
          </h2>
          <div className="display-heat-lanes" style={{ marginBottom: 32 }}>
            {status.currentHeat.lanes.map(lane => (
              <div key={lane.id} className="lane-slot" style={{ padding: 24 }}>
                <div className="lane-number" style={{ fontSize: '1rem', marginBottom: 8 }}>
                  LANE {lane.laneNumber}
                </div>
                {lane.carName ? (
                  <>
                    <div className="car-name" style={{ fontSize: '2rem' }}>{lane.carName}</div>
                    <div style={{ color: '#94a3b8', fontSize: '1.1rem' }}>{lane.ownerName}</div>
                    {lane.placement && (
                      <div style={{ fontSize: '1.5rem', color: '#fbbf24', marginTop: 8 }}>
                        #{lane.placement}
                      </div>
                    )}
                    {lane.finishTime && (
                      <div style={{ fontSize: '1.2rem', color: '#94a3b8' }}>
                        {lane.finishTime}s
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ fontSize: '1.5rem', color: '#475569' }}>— BYE —</div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <h2 style={{ color: '#94a3b8' }}>Waiting for next heat...</h2>
        </div>
      )}

      {/* Next Heat Preview */}
      {status.nextHeat && (
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ textAlign: 'center' }}>⏭️ UP NEXT — Heat {status.nextHeat.heatNumber}</h2>
          <div className="display-heat-lanes">
            {status.nextHeat.lanes.map(lane => (
              <div key={lane.id} className="lane-slot" style={{ padding: 16 }}>
                <div className="lane-number">LANE {lane.laneNumber}</div>
                {lane.carName ? (
                  <>
                    <div className="car-name" style={{ fontSize: '1.3rem' }}>{lane.carName}</div>
                    <div style={{ color: '#94a3b8' }}>{lane.ownerName}</div>
                  </>
                ) : (
                  <div style={{ color: '#475569' }}>— BYE —</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standings Rotation */}
      {showStandings && standings.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <h2 style={{ textAlign: 'center' }}>🏆 STANDINGS — {currentBracketName}</h2>
          <table style={{ color: 'white', maxWidth: 800, margin: '0 auto' }}>
            <thead>
              <tr>
                <th style={{ color: '#94a3b8' }}>Rank</th>
                <th style={{ color: '#94a3b8' }}>Car</th>
                <th style={{ color: '#94a3b8' }}>Owner</th>
                <th style={{ color: '#94a3b8' }}>Points</th>
                <th style={{ color: '#94a3b8' }}>Avg Time</th>
              </tr>
            </thead>
            <tbody>
              {standings.slice(0, 10).map(s => (
                <tr key={s.carId} style={{ fontSize: '1.1rem', borderBottom: '1px solid #334155' }}>
                  <td style={{ padding: '12px', fontWeight: 700, fontSize: '1.3rem' }}>
                    {s.rank <= 3 ? ['🥇', '🥈', '🥉'][s.rank - 1] : s.rank}
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{s.carName}</td>
                  <td style={{ padding: '12px', color: '#94a3b8' }}>{s.ownerName}</td>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#fbbf24' }}>{s.totalPoints}</td>
                  <td style={{ padding: '12px', color: '#94a3b8' }}>{s.averageTime?.toFixed(4) || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}