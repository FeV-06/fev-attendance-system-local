import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

export const Login: React.FC = () => {
    const { requestLogin, verifyLogin } = useAuth();
    const navigate = useNavigate();

    const [step, setStep] = useState<'EMAIL' | 'TOKEN'>('EMAIL');
    const [email, setEmail] = useState('');
    const [token, setToken] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);


    const handleEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            await requestLogin(email);
            setStep('TOKEN');
        } catch (err: any) {
            // In strict mode, we might not get an error if user doesn't exist (fake success).
            // If we DO get 403 or 500, show it.
            setError(err.message || 'Failed to send verification code');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleTokenSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            const user = await verifyLogin(email, token);

            // Success!
            if (user.role === 'STUDENT') navigate('/student', { replace: true });
            else if (user.role === 'PROFESSOR') navigate('/professor', { replace: true });
            else if (user.role === 'ADMIN') navigate('/admin', { replace: true });
            else navigate('/', { replace: true });

        } catch (err: any) {
            if (err.status === 401) {
                setError('Invalid or expired token. Please try again.');
            } else {
                setError(err.message || 'Verification failed');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="container" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
                <h1 style={{ marginBottom: '0.5rem', textAlign: 'center' }}>Attendance System</h1>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                    {step === 'EMAIL' ? 'Sign in to your account' : 'Verify your identity'}
                </p>

                <AnimatePresence>
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                            animate={{ opacity: 1, height: 'auto', marginBottom: '1rem' }}
                            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                            style={{ background: 'rgba(239, 68, 68, 0.2)', padding: '0.75rem', borderRadius: '8px', color: '#fca5a5', overflow: 'hidden' }}
                        >
                            {error}
                        </motion.div>
                    )}
                </AnimatePresence>

                <AnimatePresence mode="wait">
                    {step === 'EMAIL' ? (
                        <motion.form
                            key="email-form"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.2 }}
                            onSubmit={handleEmailSubmit}
                        >
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>Email Address</label>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="name@school.edu"
                                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={isSubmitting}>
                                {isSubmitting ? 'Sending Code...' : 'Continue'}
                            </button>
                        </motion.form>
                    ) : (
                        <motion.form
                            key="token-form"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.2 }}
                            onSubmit={handleTokenSubmit}
                        >
                            <div style={{ marginBottom: '1rem' }}>
                                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                                    We sent a verification code to <strong>{email}</strong>.
                                </p>
                                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>Verification Token</label>
                                <input
                                    type="text"
                                    required
                                    value={token}
                                    onChange={(e) => setToken(e.target.value)}
                                    placeholder="123456"
                                    style={{ letterSpacing: '0.2rem', textAlign: 'center', fontSize: '1.2rem' }}
                                    maxLength={6}
                                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                                />
                            </div>
                            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginBottom: '1rem' }} disabled={isSubmitting}>
                                {isSubmitting ? 'Verifying...' : 'Verify & Login'}
                            </button>
                            <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ width: '100%' }}
                                onClick={() => { setStep('EMAIL'); setToken(''); setError(''); }}
                                disabled={isSubmitting}
                            >
                                Back to Email
                            </button>
                        </motion.form>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};
