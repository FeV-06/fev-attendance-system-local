// Basic API fetch wrapper
// Ensures no caching headers are respected if we want to force validation, 
// though standard fetch complies with browser cache.
// Vite proxy handles /api -> localhost:3000

export class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = 'ApiError';
    }
}

export async function apiRequest(endpoint: string, method: string = 'GET', body?: any, token?: string) {
    const headers: HeadersInit = {};

    if (body !== undefined) {
        (headers as any)['Content-Type'] = 'application/json';
    }

    // Auto-inject token from storage if not provided explicitly.
    // This keeps transport convenient while AuthContext manages the lifecycle.
    const authToken = token || localStorage.getItem('token');
    if (authToken) {
        headers['Authorization'] = `Bearer ${authToken}`;
    }

    const baseUrl = import.meta.env.VITE_API_URL || '';
    const res = await fetch(`${baseUrl}/api${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
        // Return error object if json, else status text
        let errorMessage = 'API Request Failed';
        try {
            const err = await res.json();
            errorMessage = err.error || err.message || errorMessage;
        } catch (e: any) {
            errorMessage = res.statusText || errorMessage;
        }
        throw new ApiError(errorMessage, res.status);
    }

    // Handle 204 No Content
    if (res.status === 204) return null;

    return res.json();
}
