import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { LogOut, QrCode, CheckCircle, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';


interface SessionStat {
    sessionId: string;
    courseId: string; // Add course name if available? Backend only sends ID currently.
    date: string;
    status: 'PRESENT' | 'ABSENT' | 'FLAGGED' | 'PENDING';
    isCompleted: boolean | null;
    canSubmit?: boolean;
}

interface StatsResponse {
    sessions: SessionStat[];
    summary: {
        present: number;
        totalCompleted: number;
        percentage: number;
    };
}

export const StudentDashboard: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState<StatsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // State for Receipts
    interface Receipt {
        receiptId: string;
        sessionId: string;
        courseCode: string;
        courseName: string;
        sessionDate: string;
        effectiveStatus: string;
        generatedAt: string;
    }
    const [receipts, setReceipts] = useState<Receipt[]>([]);
    const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);

    useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        try {
            const [statsData, receiptsData] = await Promise.all([
                apiRequest('/attendance/my-stats'),
                apiRequest('/attendance/receipts')
            ]);
            setStats(statsData);
            setReceipts(receiptsData.receipts);
        } catch (err: any) {
            if (err.status === 401 || err.status === 403) {
                setError('Session expired or unauthorized. Please refresh or sign in again.');
            } else {
                setError(err.message || 'Failed to load data');
            }
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'PRESENT': return <span className="badge badge-PRESENT"><CheckCircle size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Present</span>;
            case 'ABSENT': return <span className="badge badge-ABSENT"><XCircle size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Absent</span>;
            case 'FLAGGED': return <span className="badge badge-FLAGGED"><AlertTriangle size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Flagged</span>;
            case 'EXCUSED': return <span className="badge badge-PRESENT"><CheckCircle size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Excused</span>;
            default: return <span className="badge" style={{ background: 'rgba(255,255,255,0.1)' }}><Clock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> Pending</span>;
        }
    };

    // Find active session that allows submission
    const activeSession = stats?.sessions.find(s => s.canSubmit);

    return (
        <div className="container" style={{ padding: '2rem', minHeight: '100vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <h1 style={{ fontSize: '1.75rem' }}>Welcome, {user?.name}</h1>
                    <p className="text-muted">Student Portal</p>
                </div>
                <button onClick={logout} className="btn btn-danger" aria-label="Sign Out">
                    <LogOut size={18} style={{ marginRight: '0.5rem' }} /> Sign Out
                </button>
            </div>

            {loading ? (
                <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
                    <p className="text-muted">Loading dashboard...</p>
                </div>
            ) : error ? (
                <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)', border: '1px solid var(--danger)' }}>
                    <AlertTriangle size={32} style={{ marginBottom: '1rem' }} />
                    <p>{error}</p>
                </div>
            ) : (
                <>
                    {/* Active Action Card */}
                    {/* Active Action Card */}
                    {activeSession ? (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="glass-panel"
                            style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--accent-primary)', boxShadow: '0 0 20px rgba(59, 130, 246, 0.2)' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
                                <div>
                                    <h2 style={{ color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                                        <Clock size={24} /> Active Session Open
                                    </h2>
                                    <p className="text-muted">Session ID: <span className="text-primary">{activeSession.sessionId.slice(0, 8)}...</span></p>
                                </div>
                                <button
                                    className="btn btn-primary"
                                    style={{ padding: '0.9rem 1.8rem', fontSize: '1.1rem' }}
                                    onClick={() => navigate('/student/scan')}
                                >
                                    <QrCode size={20} style={{ marginRight: '0.75rem' }} />
                                    Scan QR Code
                                </button>
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="glass-panel"
                            style={{ padding: '1.5rem', marginBottom: '2rem', opacity: 0.8, textAlign: 'center' }}
                        >
                            <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>No Active Sessions</h3>
                            <p className="text-sm text-muted">You are all caught up.</p>
                        </motion.div>
                    )}

                    {/* Stats Summary */}
                    <motion.div
                        className="grid-responsive"
                        style={{ marginBottom: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}
                        initial="hidden"
                        animate="show"
                        variants={{
                            hidden: { opacity: 0 },
                            show: {
                                opacity: 1,
                                transition: {
                                    staggerChildren: 0.1
                                }
                            }
                        }}
                    >
                        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--success)' }}>{stats?.summary.present}</div>
                            <div className="text-sm text-muted">Classes Attended</div>
                        </motion.div>
                        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{stats?.summary.totalCompleted}</div>
                            <div className="text-sm text-muted">Classes Completed</div>
                        </motion.div>
                        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: stats?.summary.percentage && stats.summary.percentage < 75 ? 'var(--danger)' : 'var(--accent-primary)' }}>
                                {stats?.summary.percentage}%
                            </div>
                            <div className="text-sm text-muted">Attendance Rate</div>
                        </motion.div>
                    </motion.div>

                    {/* Receipts Section */}
                    <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <CheckCircle size={20} color="var(--primary)" />
                        <h3 style={{ margin: 0 }}>Attendance Receipts</h3>
                    </div>

                    <div className="glass-panel" style={{ padding: '0', overflow: 'hidden', marginBottom: '2rem' }}>
                        {receipts.length === 0 ? (
                            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                                <p>No receipts available yet.</p>
                            </div>
                        ) : (
                            <div className="table-container">
                                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                                    <thead>
                                        <tr style={{ background: 'rgba(0,0,0,0.2)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                                            <th style={{ padding: '1rem' }}>Date</th>
                                            <th style={{ padding: '1rem' }}>Course</th>
                                            <th style={{ padding: '1rem' }}>Status</th>
                                            <th style={{ padding: '1rem', textAlign: 'right' }}>Receipt</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receipts.map((r) => (
                                            <tr key={r.receiptId} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                                <td style={{ padding: '1rem' }} className="text-sm">{new Date(r.sessionDate).toLocaleDateString()}</td>
                                                <td style={{ padding: '1rem' }}>
                                                    <div style={{ fontWeight: '500' }}>{r.courseCode}</div>
                                                    <div className="text-sm text-muted truncate" style={{ maxWidth: '200px' }}>{r.courseName}</div>
                                                </td>
                                                <td style={{ padding: '1rem' }}>{getStatusBadge(r.effectiveStatus)}</td>
                                                <td style={{ padding: '1rem', textAlign: 'right' }}>
                                                    <button
                                                        className="btn btn-outline"
                                                        style={{ paddingTop: '0.4rem', paddingBottom: '0.4rem', fontSize: '0.85rem' }}
                                                        onClick={() => setSelectedReceipt(r)}
                                                    >
                                                        View Proof
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Receipt Detail Modal */}
                    {selectedReceipt && (
                        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, backdropFilter: 'blur(5px)' }}>
                            <div className="glass-panel fade-in" style={{ padding: '2rem', maxWidth: '500px', width: '90%', position: 'relative', border: '1px solid var(--glass-border)' }}>
                                <button
                                    onClick={() => setSelectedReceipt(null)}
                                    style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                                >
                                    <XCircle size={24} />
                                </button>

                                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                                    <CheckCircle size={48} color="var(--success)" style={{ marginBottom: '1rem' }} />
                                    <h2 style={{ marginBottom: '0.5rem' }}>Official Attendance Receipt</h2>
                                    <p className="text-sm text-muted">System-Generated Immutable Proof</p>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(255,255,255,0.03)', padding: '1.5rem', borderRadius: 'var(--radius-md)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span className="text-muted">Receipt ID</span>
                                        <span className="text-sm" style={{ fontFamily: 'monospace', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={selectedReceipt.receiptId}>
                                            {selectedReceipt.receiptId}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span className="text-muted">Student Name</span>
                                        <span>{user?.name}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span className="text-muted">Course</span>
                                        <span>{selectedReceipt.courseCode}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span className="text-muted">Session Date</span>
                                        <span>{new Date(selectedReceipt.sessionDate).toLocaleString()}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span className="text-muted">Status</span>
                                        {getStatusBadge(selectedReceipt.effectiveStatus)}
                                    </div>
                                </div>

                                <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
                                    <div className="text-sm text-muted" style={{ marginBottom: '1rem' }}>
                                        Generated: {new Date(selectedReceipt.generatedAt).toLocaleString()}
                                    </div>
                                    <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => window.print()}>
                                        Print / Save as PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};
