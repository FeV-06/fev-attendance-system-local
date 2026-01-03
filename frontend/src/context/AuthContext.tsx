import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { apiRequest } from '../lib/api';

interface User {
    id: string;
    email: string;
    name: string;
    role: 'STUDENT' | 'PROFESSOR' | 'ADMIN';
}

interface AuthContextType {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    requestLogin: (email: string) => Promise<void>;
    verifyLogin: (email: string, token: string) => Promise<User>;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [token, setToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Strict Hydration Logic: Single Authority for LocalStorage
    useEffect(() => {
        const storedToken = localStorage.getItem('token');

        if (!storedToken) {
            setIsLoading(false);
            return;
        }

        try {
            const parts = storedToken.split('.');
            if (parts.length !== 3) throw new Error("Invalid Token Format");

            const payload = JSON.parse(atob(parts[1]));

            setToken(storedToken);
            setUser({
                id: payload.id,
                email: payload.email,
                role: payload.role,
                name: payload.name || 'User'
            });
        } catch (e) {
            console.error("Hydration Failed: Invalid token", e);
            localStorage.removeItem('token');
            setToken(null);
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const requestLogin = async (email: string): Promise<void> => {
        // Stage 1: Request Token
        await apiRequest('/auth/login', 'POST', { email });
    };

    const verifyLogin = async (email: string, verifyToken: string): Promise<User> => {
        // Stage 2: Verify Token & Get JWT
        try {
            const data = await apiRequest('/auth/verify', 'POST', { email, token: verifyToken });

            localStorage.setItem('token', data.token);
            setToken(data.token);
            setUser(data.user);
            return data.user;
        } catch (e) {
            throw e;
        }
    };

    const logout = () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
    };

    const isAuthenticated = useMemo(() => !!user && !!token, [user, token]);

    return (
        <AuthContext.Provider value={{ user, token, isAuthenticated, requestLogin, verifyLogin, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within AuthProvider');
    return context;
};
