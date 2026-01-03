import React, { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Users, FileText, Settings, AlertCircle, CheckCircle, RefreshCw, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

// Types
interface AuditLog {
    id: string;
    actorId: string;
    actorEmail?: string;
    actorRole?: string;
    action: string;
    targetId?: string;
    details?: string;
    timestamp: string;
}

interface User {
    id: string;
    email: string;
    name: string;
    role: string;
    isSuspended: boolean;
}

interface SystemConfig {
    defaultSessionDurationSeconds: number;
    maxSessionDurationSeconds: number;
    attendanceThresholdPercentage: number;
}

export const AdminDashboard: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'audit' | 'users' | 'config' | 'analytics'>('audit');

    // Audit State
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [auditFilter, setAuditFilter] = useState({ role: '', action: '' });

    // User State
    const [users, setUsers] = useState<User[]>([]);
    const [userRoleFilter, setUserRoleFilter] = useState('ALL');

    const filteredAndSortedUsers = React.useMemo(() => {
        let res = [...users];
        if (userRoleFilter !== 'ALL') {
            res = res.filter(u => u.role === userRoleFilter);
        }
        // Determinisitic Sort: Role Priority (ADMIN > PROFESSOR > STUDENT) -> Name
        const rolePriority: Record<string, number> = { ADMIN: 0, PROFESSOR: 1, STUDENT: 2 };
        res.sort((a, b) => {
            const roleScoreA = rolePriority[a.role] ?? 99;
            const roleScoreB = rolePriority[b.role] ?? 99;
            if (roleScoreA !== roleScoreB) return roleScoreA - roleScoreB;
            return a.name.localeCompare(b.name);
        });
        return res;
    }, [users, userRoleFilter]);

    // Config State
    const [config, setConfig] = useState<SystemConfig | null>(null);
    const [configForm, setConfigForm] = useState<SystemConfig>({
        defaultSessionDurationSeconds: 600,
        maxSessionDurationSeconds: 3600,
        attendanceThresholdPercentage: 75
    });

    // Analytics State
    const [courses, setCourses] = useState<any[]>([]); // List for dropdown
    const [selectedCourseId, setSelectedCourseId] = useState<string>(''); // '' = All Courses
    const [analyticsOverview, setAnalyticsOverview] = useState<any>(null);
    const [analyticsTrends, setAnalyticsTrends] = useState<any[]>([]);
    const [analyticsRisks, setAnalyticsRisks] = useState<any>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(false);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    // Initial Load
    useEffect(() => {
        if (!user || user.role !== 'ADMIN') {
            navigate('/login');
            return;
        }
        loadTab(activeTab);
    }, [user, activeTab, navigate]);

    // Refetch analytics when filter changes (only if active tab is analytics)
    useEffect(() => {
        if (activeTab === 'analytics') {
            fetchAnalytics();
        }
    }, [selectedCourseId]);

    const loadTab = async (tab: string) => {
        setLoading(true);
        setError(null);
        try {
            if (tab === 'audit') {
                const query = new URLSearchParams(auditFilter as any).toString();
                const data = await apiRequest(`/admin/audit-logs?${query}`, 'GET');
                setLogs(data);
            } else if (tab === 'users') {
                const data = await apiRequest('/admin/users', 'GET');
                setUsers(data);
            } else if (tab === 'config') {
                const data = await apiRequest('/admin/config', 'GET');
                if (data) {
                    setConfig(data);
                    setConfigForm(data);
                }
            } else if (tab === 'analytics') {
                // Fetch courses for dropdown if not loaded
                if (courses.length === 0) {
                    const coursesData = await apiRequest('/admin/courses');
                    setCourses(coursesData);
                }
                await fetchAnalytics();
            }
        } catch (err: any) {
            setError(err.message || 'Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const fetchAnalytics = async () => {
        setAnalyticsLoading(true);
        try {
            const query = selectedCourseId ? `?courseId=${selectedCourseId}` : '';
            const overview = await apiRequest(`/admin/analytics/overview${query}`);
            const trends = await apiRequest(`/admin/analytics/attendance-trends${query}`);
            const risks = await apiRequest(`/admin/analytics/risk-signals${query}`);

            setAnalyticsOverview(overview);
            setAnalyticsTrends(trends);
            setAnalyticsRisks(risks);
        } catch (e) {
            console.error("Failed to fetch analytics", e);
        } finally {
            setAnalyticsLoading(false);
        }
    };

    // Actions
    const handleToggleUser = async (userId: string, currentStatus: boolean) => {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'ENABLE' : 'DISABLE'} this user?`)) return;

        try {
            const action = currentStatus ? 'enable' : 'disable';
            await apiRequest(`/admin/users/${userId}/${action}`, 'POST');
            loadTab('users'); // Reload
            setSuccessMsg(`User ${currentStatus ? 'enabled' : 'disabled'} successfully`);
            setTimeout(() => setSuccessMsg(null), 3000);
        } catch (err: any) {
            alert(err.message || 'Action failed');
        }
    };

    const handleSaveConfig = async () => {
        try {
            await apiRequest('/admin/config', 'PATCH', configForm);
            setSuccessMsg('Configuration saved');
            setTimeout(() => setSuccessMsg(null), 3000);
            loadTab('config');
        } catch (err: any) {
            setError(err.message || 'Save failed');
        }
    };

    return (
        <div className="container" style={{ padding: '2rem', display: 'flex', gap: '2rem', minHeight: '100vh', alignItems: 'flex-start' }}>
            {/* Sidebar */}
            <div className="glass-panel" style={{ width: '250px', display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.5rem', position: 'sticky', top: '2rem' }}>
                <div style={{ paddingBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: '0.5rem' }}>
                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.25rem' }}>
                        <Shield size={24} color="var(--primary)" /> Admin
                    </h2>
                    <p className="text-sm text-muted truncate" title={user?.email}>{user?.email}</p>
                </div>

                <button
                    className={`btn ${activeTab === 'audit' ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setActiveTab('audit')}
                >
                    <FileText size={18} /> Audit Logs
                </button>
                <button
                    className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setActiveTab('users')}
                >
                    <Users size={18} /> Users
                </button>
                <button
                    className={`btn ${activeTab === 'config' ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setActiveTab('config')}
                >
                    <Settings size={18} /> System Config
                </button>
                <button
                    className={`btn ${activeTab === 'analytics' ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => setActiveTab('analytics')}
                >
                    <Activity size={18} /> Analytics
                </button>

                <div style={{ marginTop: 'auto', paddingTop: '1rem' }}>
                    <button className="btn btn-outline" style={{ width: '100%' }} onClick={logout}>Sign Out</button>
                </div>
            </div>

            {/* Main Content */}
            <div className="glass-panel fade-in" style={{ flex: 1, padding: '2rem', minHeight: '80vh', overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                    <h1>
                        {activeTab === 'audit' && 'Audit Logs'}
                        {activeTab === 'users' && 'User Governance'}
                        {activeTab === 'config' && 'System Configuration'}
                        {activeTab === 'analytics' && 'System Health & Analytics'}
                    </h1>
                    <button className="btn btn-ghost" onClick={() => loadTab(activeTab)} disabled={loading}>
                        <RefreshCw size={20} className={loading ? 'spin' : ''} />
                    </button>
                </div>

                {error && <div style={{ background: 'rgba(239, 68, 68, 0.2)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={20} /> {error}</div>}
                {successMsg && <div style={{ background: 'rgba(16, 185, 129, 0.2)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><CheckCircle size={20} /> {successMsg}</div>}

                {/* TAB: AUDIT */}
                {activeTab === 'audit' && (
                    <div>
                        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'center' }}>
                            <select
                                value={auditFilter.role}
                                onChange={e => { setAuditFilter({ ...auditFilter, role: e.target.value }); }}
                                style={{ width: '180px', marginBottom: 0 }}
                            >
                                <option value="">All Roles</option>
                                <option value="STUDENT">Student</option>
                                <option value="PROFESSOR">Professor</option>
                                <option value="ADMIN">Admin</option>
                            </select>
                            <button className="btn btn-outline" onClick={() => loadTab('audit')}>Filter</button>
                        </div>

                        <div className="table-container">
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>
                                        <th style={{ padding: '1rem', width: '180px' }}>Time</th>
                                        <th style={{ padding: '1rem', width: '200px' }}>Actor</th>
                                        <th style={{ padding: '1rem', width: '100px' }}>Role</th>
                                        <th style={{ padding: '1rem', width: '150px' }}>Action</th>
                                        <th style={{ padding: '1rem' }}>Details</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.map(log => (
                                        <tr key={log.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                            <td style={{ padding: '1rem' }} className="text-sm text-muted">{new Date(log.timestamp).toLocaleString()}</td>
                                            <td style={{ padding: '1rem' }}>
                                                <div className="truncate" style={{ maxWidth: '180px' }} title={log.actorEmail}>
                                                    {log.actorEmail || 'Unknown'}
                                                </div>
                                            </td>
                                            <td style={{ padding: '1rem' }}>
                                                <span className={`badge badge-${log.actorRole === 'ADMIN' ? 'success' : log.actorRole === 'PROFESSOR' ? 'warning' : 'neutral'}`}>
                                                    {log.actorRole}
                                                </span>
                                            </td>
                                            <td style={{ padding: '1rem', fontWeight: 'bold' }}>{log.action}</td>
                                            <td style={{ padding: '1rem' }} className="text-muted">
                                                <div className="truncate" style={{ maxWidth: '300px' }} title={log.details}>
                                                    {log.details || '-'}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {logs.length === 0 && !loading && <p style={{ textAlign: 'center', margin: '2rem', color: 'var(--text-secondary)' }}>No logs found.</p>}
                    </div>
                )}

                {/* TAB: USERS */}
                {activeTab === 'users' && (
                    <div>
                        <div style={{ marginBottom: '1.5rem' }}>
                            <select
                                value={userRoleFilter}
                                onChange={e => setUserRoleFilter(e.target.value)}
                                style={{ width: '180px', marginBottom: 0 }}
                            >
                                <option value="ALL">All Roles</option>
                                <option value="STUDENT">Students</option>
                                <option value="PROFESSOR">Professors</option>
                                <option value="ADMIN">Admins</option>
                            </select>
                        </div>

                        <div className="table-container">
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                        <th style={{ padding: '1rem' }}>Name</th>
                                        <th style={{ padding: '1rem' }}>Email</th>
                                        <th style={{ padding: '1rem' }}>Role</th>
                                        <th style={{ padding: '1rem' }}>Status</th>
                                        <th style={{ padding: '1rem' }}>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAndSortedUsers.map((u, idx, arr) => {
                                        const showHeader = idx === 0 || u.role !== arr[idx - 1].role;
                                        return (
                                            <React.Fragment key={u.id}>
                                                {showHeader && (
                                                    <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                                                        <td colSpan={5} style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--primary)', letterSpacing: '1px', textTransform: 'uppercase' }}>
                                                            {u.role}S
                                                        </td>
                                                    </tr>
                                                )}
                                                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', opacity: u.isSuspended ? 0.6 : 1 }}>
                                                    <td style={{ padding: '1rem' }}>{u.name}</td>
                                                    <td style={{ padding: '1rem' }} className="text-muted">{u.email}</td>
                                                    <td style={{ padding: '1rem' }}>
                                                        <span className={`badge badge-${u.role === 'ADMIN' ? 'success' : u.role === 'PROFESSOR' ? 'warning' : 'neutral'}`}>
                                                            {u.role}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '1rem' }}>
                                                        {u.isSuspended ? (
                                                            <span style={{ color: 'var(--danger)', display: 'flex', gap: '0.4rem', alignItems: 'center' }}><AlertCircle size={16} /> Suspended</span>
                                                        ) : (
                                                            <span style={{ color: 'var(--success)', display: 'flex', gap: '0.4rem', alignItems: 'center' }}><CheckCircle size={16} /> Active</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '1rem' }}>
                                                        {u.role !== 'ADMIN' && (
                                                            <button
                                                                className={`btn ${u.isSuspended ? 'btn-primary' : 'btn-outline'}`}
                                                                onClick={() => handleToggleUser(u.id, u.isSuspended)}
                                                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                                                            >
                                                                {u.isSuspended ? 'Extend Grace' : 'Suspend'}
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {filteredAndSortedUsers.length === 0 && !loading && <p style={{ textAlign: 'center', margin: '2rem', color: 'var(--text-secondary)' }}>No users found.</p>}
                    </div>
                )}

                {/* TAB: CONFIG */}
                {activeTab === 'config' && config && (
                    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
                        <div className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                            <h3 style={{ borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem', marginBottom: '0.5rem' }}>Core Settings</h3>

                            <div>
                                <label>Default Session Duration (Seconds)</label>
                                <input
                                    type="number"
                                    value={configForm.defaultSessionDurationSeconds}
                                    onChange={e => setConfigForm({ ...configForm, defaultSessionDurationSeconds: parseInt(e.target.value) })}
                                />
                                <p className="text-sm text-muted">Usually 600 (10 minutes)</p>
                            </div>

                            <div>
                                <label>Max Session Duration (Seconds)</label>
                                <input
                                    type="number"
                                    value={configForm.maxSessionDurationSeconds}
                                    onChange={e => setConfigForm({ ...configForm, maxSessionDurationSeconds: parseInt(e.target.value) })}
                                />
                            </div>

                            <div>
                                <label>Minimum Attendance Threshold (%)</label>
                                <input
                                    type="number"
                                    value={configForm.attendanceThresholdPercentage}
                                    onChange={e => setConfigForm({ ...configForm, attendanceThresholdPercentage: parseInt(e.target.value) })}
                                />
                            </div>

                            <button className="btn btn-primary" onClick={handleSaveConfig} style={{ marginTop: '1rem' }}>
                                Save Configuration
                            </button>
                        </div>
                    </div>
                )}

                {/* TAB: ANALYTICS */}
                {activeTab === 'analytics' && (
                    <div className="fade-in">
                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '2rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                <label style={{ marginBottom: 0, whiteSpace: 'nowrap' }}>Filter by Course:</label>
                                <select
                                    value={selectedCourseId}
                                    onChange={(e) => setSelectedCourseId(e.target.value)}
                                    style={{ width: '250px', marginBottom: 0 }}
                                >
                                    <option value="">All Courses</option>
                                    {courses.map((c: any) => (
                                        <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {analyticsLoading && !analyticsOverview ? (
                            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
                                <RefreshCw size={32} className="spin" style={{ marginBottom: '1rem' }} />
                                <p>Calculating system metrics...</p>
                            </div>
                        ) : (
                            <>
                                {/* 1. Overview Cards */}
                                {analyticsOverview && (
                                    <div className="grid-responsive" style={{ marginBottom: '2rem' }}>
                                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold' }}>{analyticsOverview.users.TOTAL || (analyticsOverview.users.STUDENT + analyticsOverview.users.PROFESSOR + analyticsOverview.users.ADMIN)}</div>
                                            <div style={{ color: 'var(--text-secondary)' }}>Total Users</div>
                                            <div className="text-sm text-muted" style={{ marginTop: '0.5rem' }}>
                                                {analyticsOverview.users.STUDENT} Students · {analyticsOverview.users.PROFESSOR} Profs
                                            </div>
                                        </div>
                                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold' }}>{analyticsOverview.totalCourses}</div>
                                            <div style={{ color: 'var(--text-secondary)' }}>Active Courses</div>
                                        </div>
                                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold' }}>{analyticsOverview.totalSessions}</div>
                                            <div style={{ color: 'var(--text-secondary)' }}>{selectedCourseId ? 'Sessions in Course' : 'Total Sessions'}</div>
                                        </div>
                                        <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', borderBottom: '4px solid var(--accent-primary)' }}>
                                            <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--accent-primary)' }}>{analyticsOverview.averageAttendanceRate}%</div>
                                            <div style={{ color: 'var(--text-secondary)' }}>Avg. Attendance Rate</div>
                                            <div className="text-sm text-muted" style={{ marginTop: '0.5rem' }}>Across {analyticsOverview.totalRecords} records</div>
                                        </div>
                                    </div>
                                )}

                                {/* 2. Trends Chart */}
                                <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
                                    <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center' }}>
                                        <TrendingUp size={20} style={{ marginRight: '0.75rem' }} /> Attendance Trends
                                    </h3>
                                    <div style={{ height: '350px', width: '100%' }}>
                                        <ResponsiveContainer>
                                            <LineChart data={analyticsTrends}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                                <XAxis dataKey="date" stroke="var(--text-secondary)" tick={{ fontSize: 12 }} />
                                                <YAxis stroke="var(--text-secondary)" tick={{ fontSize: 12 }} domain={[0, 100]} />
                                                <RechartsTooltip
                                                    contentStyle={{ backgroundColor: 'var(--bg-app)', border: '1px solid var(--glass-border)', borderRadius: '8px' }}
                                                />
                                                <Legend />
                                                <Line type="monotone" dataKey="attendancePct" name="Attendance %" stroke="var(--success)" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                                                <Line type="monotone" dataKey="flaggedPct" name="Flagged %" stroke="var(--warning)" strokeWidth={2} dot={false} />
                                                <Line type="monotone" dataKey="overridePct" name="Overrides %" stroke="var(--danger)" strokeWidth={2} dot={false} />
                                            </LineChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                {/* 3. Risk Signals */}
                                {analyticsRisks && (
                                    <div className="glass-panel" style={{ padding: '2rem' }}>
                                        <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center' }}>
                                            <AlertTriangle size={20} style={{ marginRight: '0.75rem', color: 'var(--warning)' }} /> Risk Signals
                                        </h3>

                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '2rem' }}>
                                            <div>
                                                <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem', color: 'var(--danger)' }}>High Override Professors</h4>
                                                {analyticsRisks.professors.length === 0 ? <p className="text-muted">No anomalies detected.</p> : (
                                                    <ul style={{ listStyle: 'none', padding: 0 }}>
                                                        {analyticsRisks.professors.map((p: any) => (
                                                            <li key={p.id} style={{ marginBottom: '1rem', background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px' }}>
                                                                <div style={{ fontWeight: 'bold' }}>{p.name}</div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                                                    <span className="badge badge-ABSENT">{p.value} Overrides</span>
                                                                    <span className="text-sm text-muted">{p.details}</span>
                                                                </div>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>

                                            <div>
                                                <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem', color: 'var(--warning)' }}>High Flagged Students</h4>
                                                {analyticsRisks.students.length === 0 ? <p className="text-muted">No anomalies detected.</p> : (
                                                    <ul style={{ listStyle: 'none', padding: 0 }}>
                                                        {analyticsRisks.students.map((s: any) => (
                                                            <li key={s.id} style={{ marginBottom: '1rem', background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px' }}>
                                                                <div style={{ fontWeight: 'bold' }}>{s.name}</div>
                                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                                                                    <span className="badge badge-FLAGGED">{s.value} Flagged</span>
                                                                    <span className="text-sm text-muted">{s.details}</span>
                                                                </div>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        </div>

                                        <div style={{ marginTop: '2rem' }}>
                                            <h4 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.5rem' }}>Abnormal Sessions</h4>
                                            {analyticsRisks.sessions.length === 0 ? <p className="text-muted">No anomalies detected.</p> : (
                                                <div className="table-container">
                                                    <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                                                        <thead>
                                                            <tr style={{ textAlign: 'left', color: 'var(--text-secondary)' }}>
                                                                <th style={{ padding: '0.75rem' }}>Session</th>
                                                                <th style={{ padding: '0.75rem' }}>Issue</th>
                                                                <th style={{ padding: '0.75rem' }}>Metric</th>
                                                                <th style={{ padding: '0.75rem' }}>Details</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {analyticsRisks.sessions.map((s: any) => (
                                                                <tr key={s.id} style={{ borderBottom: '1px solid var(--glass-border)' }}>
                                                                    <td style={{ padding: '1rem 0.75rem' }}>{s.name}</td>
                                                                    <td style={{ padding: '1rem 0.75rem', color: 'var(--danger)' }}>{s.metric}</td>
                                                                    <td style={{ padding: '1rem 0.75rem', fontWeight: 'bold' }}>{s.value}</td>
                                                                    <td style={{ padding: '1rem 0.75rem' }} className="text-sm text-muted">{s.details}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
