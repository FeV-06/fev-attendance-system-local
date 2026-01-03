import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { ArrowLeft, Users, FileText, Download, Printer } from 'lucide-react';
import QRCode from 'react-qr-code';

interface Attendee {
    studentId: string;
    name: string;
    email: string;
    status: string;
    isOverride: boolean;
}

interface SessionDetail {
    session: {
        id: string;
        status: 'OPEN' | 'CLOSED';
        courseId?: string;
        startTime?: string;
        endTime?: string;
    };
    attendees: Attendee[];
}

export const ProfessorSessionView: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [data, setData] = useState<SessionDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [qrToken, setQrToken] = useState<string | null>(null);
    const [summary, setSummary] = useState<any | null>(null);

    // State for Data
    useEffect(() => {
        if (id) loadData();
    }, [id]);

    const loadData = async () => {
        try {
            const res = await apiRequest(`/attendance/professor/session/${id}`); // Role-scoped endpoint
            setData(res);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const loadSummary = async () => {
        if (!id) return;
        try {
            const summaryData = await apiRequest(`/attendance/session/${id}/summary`);
            setSummary(summaryData);
        } catch (e) {
            console.error('Failed to load summary', e);
        }
    };

    useEffect(() => {
        if (data && (data.session.status === 'CLOSED' || new Date(data.session.endTime || '').getTime() < Date.now())) {
            loadSummary();
        }
    }, [data]);

    const handleExportCSV = async () => {
        if (!id) return;
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/attendance/session/${id}/summary?format=csv`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error('Download failed');

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `session_${id}_summary.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
        } catch (e) {
            alert('Export failed');
        }
    };

    // 1. Global Ticker (Source of Truth for "Now")
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, []);

    // 2. Poll for QR Token (Independent of Timer)
    useEffect(() => {
        if (!data || data.session.status !== 'OPEN' || !id) {
            setQrToken(null); // Clear token if not open or no data
            return;
        }

        const fetchQR = async () => {
            try {
                const res = await apiRequest(`/attendance/session/${id}/qr`);
                setQrToken(res.qrToken);
            } catch (e) {
                console.error("Failed to fetch QR", e);
            }
        };

        fetchQR();
        const interval = setInterval(fetchQR, 7000); // 7s rotation
        return () => clearInterval(interval);
    }, [id, data?.session.status]);

    // 3. Derived State (Pure Calculation)
    const session = data?.session;
    const endTime = session?.endTime ? new Date(session.endTime).getTime() : null;
    const isExpired = endTime ? now >= endTime : false;

    // Calculate remaining seconds for display
    let displaySeconds = 0;
    if (session?.status === 'OPEN') {
        if (endTime) {
            displaySeconds = Math.max(0, Math.floor((endTime - now) / 1000));
        } else {
            displaySeconds = -1; // Infinite
        }
    }

    // Force strict visual closure if expired (UI Projection)
    const visualStatus = (session?.status === 'CLOSED' || (session?.status === 'OPEN' && isExpired)) ? 'CLOSED' : 'OPEN';

    const handleOverride = async (studentId: string, status: string) => {
        if (!confirm(`Mark active student as ${status}?`)) return;
        try {
            await apiRequest(`/attendance/session/${id}/override`, 'POST', { studentId, status });
            loadData(); // Reload to see derived status update
        } catch (err) {
            alert('Override failed');
        }
    };

    return (
        <div className="container">
            <button onClick={() => navigate('/professor')} className="btn" style={{ marginBottom: '1rem', paddingLeft: 0 }}>
                <ArrowLeft size={18} /> Back
            </button>

            {loading ? <p>Loading...</p> : !data ? <p>Session not found</p> : (
                <>
                    <header style={{ marginBottom: '2rem' }}>
                        <h1>Session Detail</h1>
                        <p style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>ID: {data.session.id}</p>
                        <div className="badge" style={{ display: 'inline-block', marginTop: '0.5rem', background: visualStatus === 'OPEN' ? 'var(--success)' : 'var(--text-secondary)' }}>
                            {visualStatus}
                        </div>
                    </header>

                    {visualStatus === 'OPEN' ? (
                        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', textAlign: 'center' }}>
                            <h2 style={{ marginBottom: '1rem' }}>Live Attendance QR</h2>
                            <div style={{ background: 'white', padding: '16px', display: 'inline-block', borderRadius: '8px', marginBottom: '1rem' }}>
                                {qrToken ? (
                                    <QRCode value={qrToken} size={256} />
                                ) : (
                                    <p style={{ color: 'black' }}>Generating...</p>
                                )}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '2rem', color: 'var(--text-secondary)' }}>
                                <div>
                                    <p style={{ fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Unlocks Submissions</p>
                                </div>
                            </div>
                            <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: 'var(--accent-primary)' }}>
                                {displaySeconds >= 0 ? (
                                    <>Session Active: {Math.floor(displaySeconds / 60)}m {displaySeconds % 60}s remaining</>
                                ) : (
                                    <>Session Active (No Time Limit)</>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="glass-panel fade-in" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--primary)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <FileText size={24} /> Session Summary
                                </h2>
                                <div className="no-print" style={{ display: 'flex', gap: '1rem' }}>
                                    <button className="btn btn-outline" onClick={() => window.print()}>
                                        <Printer size={18} style={{ marginRight: '0.5rem' }} /> Print / PDF
                                    </button>
                                    <button className="btn btn-primary" onClick={handleExportCSV}>
                                        <Download size={18} style={{ marginRight: '0.5rem' }} /> Export CSV
                                    </button>
                                </div>
                            </div>

                            {summary ? (
                                <>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                                        <div className="card" style={{ textAlign: 'center', padding: '1.5rem' }}>
                                            <h3>{summary.stats.totalEnrolled}</h3>
                                            <p>Enrolled</p>
                                        </div>
                                        <div className="card" style={{ textAlign: 'center', padding: '1.5rem', borderLeft: '4px solid var(--success)' }}>
                                            <h3>{summary.stats.present}</h3>
                                            <p>Present</p>
                                        </div>
                                        <div className="card" style={{ textAlign: 'center', padding: '1.5rem', borderLeft: '4px solid var(--danger)' }}>
                                            <h3>{summary.stats.absent}</h3>
                                            <p>Absent</p>
                                        </div>
                                        <div className="card" style={{ textAlign: 'center', padding: '1.5rem', borderLeft: '4px solid var(--warning)' }}>
                                            <h3>{summary.stats.flagged}</h3>
                                            <p>Flagged</p>
                                        </div>
                                    </div>
                                    {summary.overrides.length > 0 && (
                                        <div style={{ marginTop: '2rem' }}>
                                            <h3>Override History</h3>
                                            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '1rem' }}>
                                                <thead>
                                                    <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                                        <th style={{ padding: '0.5rem' }}>Student ID</th>
                                                        <th style={{ padding: '0.5rem' }}>Status Applied</th>
                                                        <th style={{ padding: '0.5rem' }}>Timestamp</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {summary.overrides.map((o: any) => (
                                                        <tr key={o.studentId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                                            <td style={{ padding: '0.5rem', fontFamily: 'monospace' }}>{o.studentId}</td>
                                                            <td style={{ padding: '0.5rem' }}>{o.status}</td>
                                                            <td style={{ padding: '0.5rem' }}>{new Date(o.timestamp).toLocaleString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </>
                            ) : <p>Loading summary...</p>}
                        </div>
                    )}

                    <div className="glass-panel" style={{ padding: '2rem' }}>
                        <h2 style={{ display: 'flex', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <Users size={20} style={{ marginRight: '0.75rem' }} /> Attendees
                        </h2>

                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                    <th style={{ padding: '1rem' }}>Student</th>
                                    <th style={{ padding: '1rem' }}>Status</th>
                                    <th style={{ padding: '1rem', textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.attendees.map(a => (
                                    <tr key={a.studentId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        <td style={{ padding: '1rem' }}>
                                            <div style={{ fontWeight: '500' }}>{a.name}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{a.email}</div>
                                        </td>
                                        <td style={{ padding: '1rem' }}>
                                            <span className={`badge badge-${a.status}`}>
                                                {a.status} {a.isOverride && '(Override)'}
                                            </span>
                                        </td>
                                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                                            {/* Simple Override Actions */}
                                            <button className="btn" style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem', marginRight: '0.5rem' }} onClick={() => handleOverride(a.studentId, 'PRESENT')}>
                                                Mark Present
                                            </button>
                                            <button className="btn btn-danger" style={{ padding: '0.25rem 0.5rem', fontSize: '0.8rem', background: 'transparent' }} onClick={() => handleOverride(a.studentId, 'ABSENT')}>
                                                Mark Absent
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
};
