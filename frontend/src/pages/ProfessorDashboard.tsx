import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Plus, ChevronRight, BookOpen, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

interface Session {
    id: string;
    startTime: string;
    endTime: string | null;
    status: 'OPEN' | 'CLOSED';
}

interface Course {
    id: string;
    code: string;
    name: string;
    sessions: Session[];
}

export const ProfessorDashboard: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState<string | null>(null);
    const [creatingSessionId, setCreatingSessionId] = useState<string | null>(null);

    useEffect(() => {
        loadCourses();
    }, []);

    const loadCourses = async () => {
        try {
            const data = await apiRequest('/attendance/professor/courses');
            setCourses(data.courses);
        } catch (err) {
            console.error("Failed to load courses", err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateSession = async (courseId: string) => {
        setCreatingSessionId(courseId);
        setError(null);
        try {
            const session = await apiRequest('/attendance/session', 'POST', {
                courseId
            });
            navigate(`/professor/session/${session.id}`);
        } catch (err: any) {
            setError(err.message || 'Failed to create session');
            setCreatingSessionId(null);
        }
    };

    return (
        <div className="container" style={{ padding: '2rem', minHeight: '100vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <BookOpen size={32} color="var(--primary)" />
                    <div>
                        <h1>Professor Dashboard</h1>
                        <p className="text-sm text-muted">{user?.email}</p>
                    </div>
                </div>
                <button className="btn btn-outline" onClick={logout}>Sign Out</button>
            </div>

            {error && <div style={{ background: 'rgba(239, 68, 68, 0.2)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><AlertCircle size={20} /> {error}</div>}

            {loading ? <p className="text-muted" style={{ textAlign: 'center', padding: '4rem' }}>Loading courses...</p> : (
                <motion.div
                    style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}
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
                    {courses.map(course => (
                        <motion.div
                            key={course.id}
                            className="glass-panel"
                            style={{ padding: '2rem' }}
                            variants={{
                                hidden: { opacity: 0, y: 20 },
                                show: { opacity: 1, y: 0 }
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                                <div>
                                    <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        {course.code} <span style={{ opacity: 0.5 }}>|</span> {course.name}
                                    </h2>
                                    <p className="text-sm text-muted">Managed by you</p>
                                </div>
                                <button
                                    className="btn btn-primary"
                                    onClick={() => handleCreateSession(course.id)}
                                    disabled={creatingSessionId === course.id}
                                >
                                    <Plus size={18} /> {creatingSessionId === course.id ? 'Creating...' : 'New Session'}
                                </button>
                            </div>

                            {course.sessions.length === 0 ? (
                                <div style={{ textAlign: 'center', padding: '2rem', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--radius-md)' }}>
                                    <p className="text-muted">No sessions created yet.</p>
                                </div>
                            ) : (
                                <div className="grid-responsive">
                                    {course.sessions.map((session: any) => {
                                        const now = new Date();
                                        const startTime = new Date(session.startTime);
                                        const endTime = new Date(session.endTime);
                                        const isActive = now >= startTime && now <= endTime;
                                        const isPast = now > endTime;

                                        return (
                                            <div key={session.id} className="glass-panel" style={{ padding: '1.25rem', background: 'rgba(255,255,255,0.03)', border: isActive ? '1px solid var(--accent-primary)' : 'var(--glass-border)', cursor: 'pointer', transition: 'transform 0.2s' }} onClick={() => navigate(`/professor/session/${session.id}`)}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                                                    <span className={`badge ${isActive ? 'badge-PRESENT' : isPast ? 'badge-neutral' : 'badge-warning'}`}>
                                                        {isActive ? 'ACTIVE' : isPast ? 'COMPLETED' : 'SCHEDULED'}
                                                    </span>
                                                    <span className="text-sm text-muted">
                                                        {startTime.toLocaleDateString()}
                                                    </span>
                                                </div>

                                                <div style={{ marginBottom: '1rem' }}>
                                                    <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>
                                                        {startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                    <div className="text-sm text-muted">
                                                        Duration: {Math.round((endTime.getTime() - startTime.getTime()) / 60000)} mins
                                                    </div>
                                                </div>

                                                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                                    <ChevronRight size={18} color="var(--text-secondary)" />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </motion.div>
                    ))}
                    {courses.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '4rem' }}>You have no assigned courses.</p>}
                </motion.div>
            )}
        </div>
    );
};
