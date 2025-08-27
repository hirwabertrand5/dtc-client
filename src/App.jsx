import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Buses from './pages/Buses';
import Crew from './pages/Crew';
import DutyScheduler from './pages/DutyScheduler';
import RoutePlanner from './pages/RoutePlanner';
import ViewRoutes from './pages/ViewRoutes';
import AdminSettings from './pages/AdminSettings';
import Reports from './pages/Reports';
import Simulation from './pages/Simulation';

function App() {
  return (
    <Router>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Login />} />

        {/* App pages (each page can include <Layout> internally) */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/buses" element={<Buses />} />
        <Route path="/crew" element={<Crew />} />
        <Route path="/duties" element={<DutyScheduler />} />
        <Route path="/routes" element={<RoutePlanner />} />
        <Route path="/view-routes" element={<ViewRoutes />} />
        <Route path="/settings" element={<AdminSettings />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/simulation" element={<Simulation />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}

export default App;