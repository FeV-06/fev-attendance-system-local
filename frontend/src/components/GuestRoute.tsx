import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const GuestRoute: React.FC = () => {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
        return null; // Or spinner, but usually quick
    }

    if (isAuthenticated) {
        // Authenticated users shouldn't see login, send them to root to be routed correctly
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
};
