import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const HomeRedirect: React.FC = () => {
    const { user, isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div style={{
                height: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
            }}>
                Redirecting...
            </div>
        );
    }

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />;
    }

    switch (user.role) {
        case 'STUDENT':
            return <Navigate to="/student" replace />;
        case 'PROFESSOR':
            return <Navigate to="/professor" replace />;
        case 'ADMIN':
            return <Navigate to="/admin" replace />;
        default:
            // FAIL SAFE: Do NOT redirect to /login here if authenticated.
            // That would cause an infinite loop with GuestRoute (/login -> / -> /login).
            // Instead, force the user to correct the state (Logout).
            return (
                <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <h1>Account Role Error</h1>
                    <p>Your account (Role: {user.role}) is not authorized for any dashboard.</p>
                    <button
                        className="btn btn-primary"
                        onClick={() => {
                            localStorage.removeItem('token');
                            window.location.href = '/login';
                        }}
                        style={{ marginTop: '1rem' }}
                    >
                        Sign Out
                    </button>
                </div>
            );
    }
};
