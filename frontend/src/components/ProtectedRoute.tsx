import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
    allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
    const { user, isAuthenticated, isLoading } = useAuth();

    // Rule 1: Block rendering until auth loading is complete.
    // Pure logic: if loading, show loader. No side effects.
    if (isLoading) {
        return (
            <div style={{
                height: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
            }}>
                Loading session...
            </div>
        );
    }

    // Rule 2: If not authenticated → pure declarative redirect.
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Rule 3: Check Roles (if authenticated, user must be present per Contract).
    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
        // Strict Requirement: On mismatch, redirect to / (Home/Dispatcher) instead of /login.
        // HomeRedirect will then dispatch them to their correct dashboard.
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
};
