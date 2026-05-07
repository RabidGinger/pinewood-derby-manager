import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EventDetailPage from './pages/EventDetailPage';
import LiveViewPage from './pages/LiveViewPage';
import DisplayViewPage from './pages/DisplayViewPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function NavBar() {
  const { isAuthenticated, user, logout } = useAuth();

  if (!isAuthenticated) return null;

  return (
    <nav className="navbar">
      <Link to="/"><h1>🏎️ Pinewood Derby</h1></Link>
      <div className="navbar-links">
        <Link to="/">Events</Link>
        <span style={{ fontSize: '0.85rem', opacity: 0.8 }}>{user?.displayName}</span>
        <button onClick={logout}>Logout</button>
      </div>
    </nav>
  );
}

function AppContent() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/events/:eventId" element={<ProtectedRoute><EventDetailPage /></ProtectedRoute>} />
        <Route path="/live/:shareCode" element={<LiveViewPage />} />
        <Route path="/display/:shareCode" element={<DisplayViewPage />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}