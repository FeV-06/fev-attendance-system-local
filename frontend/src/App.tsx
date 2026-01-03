import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomeRedirect } from './components/HomeRedirect';
import { GuestRoute } from './components/GuestRoute';
import { PageTransition } from './components/PageTransition';

import { Login } from './pages/Login';
import { StudentDashboard } from './pages/StudentDashboard';
import { StudentScan } from './pages/StudentScan';
import { ProfessorDashboard } from './pages/ProfessorDashboard';
import { ProfessorSessionView } from './pages/ProfessorSessionView';
import { AdminDashboard } from './pages/AdminDashboard';

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public Routes (Guest Only) */}
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        </Route>

        {/* Student Routes */}
        <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
          <Route path="/student" element={<PageTransition><StudentDashboard /></PageTransition>} />
          <Route path="/student/scan" element={<PageTransition><StudentScan /></PageTransition>} />
        </Route>

        {/* Professor Routes */}
        <Route element={<ProtectedRoute allowedRoles={['PROFESSOR']} />}>
          <Route path="/professor" element={<PageTransition><ProfessorDashboard /></PageTransition>} />
          <Route path="/professor/session/:id" element={<PageTransition><ProfessorSessionView /></PageTransition>} />
        </Route>

        {/* Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<PageTransition><AdminDashboard /></PageTransition>} />
        </Route>

        {/* Root Redirect Strategy */}
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </AnimatePresence>
  );
};

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <AnimatedRoutes />
      </AuthProvider>
    </Router>
  );
};

export default App;
