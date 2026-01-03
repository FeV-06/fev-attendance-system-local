import React, { useEffect, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { apiRequest } from '../lib/api';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, CheckCircle } from 'lucide-react';

export const StudentScan: React.FC = () => {
    const navigate = useNavigate();
    const [scanResult, setScanResult] = useState<{ status: string; message?: string } | null>(null);
    const [scanner, setScanner] = useState<any>(null); // Keep ref to scanner instance

    useEffect(() => {
        // Initialize Scanner on Mount
        const scannerId = "reader";

        function onScanSuccess(decodedText: string) {
            handleSubmit(decodedText);
        }

        function onScanFailure() {
            // handle scan failure
        }

        const html5QrcodeScanner = new Html5QrcodeScanner(
            scannerId,
            {
                fps: 10,
                qrbox: { width: 250, height: 250 },
                supportedScanTypes: [0], // SCAN_TYPE_CAMERA
            },
            /* verbose= */ false
        );

        html5QrcodeScanner.render(onScanSuccess, onScanFailure);
        setScanner(html5QrcodeScanner);

        return () => {
            // Cleanup is async in library, best effort
            html5QrcodeScanner.clear().catch(error => {
                console.error("Failed to clear html5QrcodeScanner. ", error);
            });
        };
    }, []);

    const isSubmitting = React.useRef(false);

    const handleSubmit = async (token: string) => {
        if (isSubmitting.current) return;

        if (!token || typeof token !== 'string') {
            console.warn("Invalid QR scan result:", token);
            return;
        }

        // Lock submission
        isSubmitting.current = true;

        if (scanner) {
            try {
                // Pause/Clear immediately to prevent further scans
                scanner.pause(true);
                scanner.clear();
            } catch (e) {
                // Ignore lifecycle errors
            }
        }

        try {
            const res = await apiRequest('/attendance/submit', 'POST', { qrToken: token, lat: 1, lon: 1 });

            // Show exact backend status
            if (res.status === 'FLAGGED') {
                setScanResult({ status: 'WARNING', message: 'Attendance Flagged (Check with Professor)' });
            } else if (res.status === 'PRESENT') {
                setScanResult({ status: 'SUCCESS', message: 'Attendance Recorded: PRESENT' });
            } else {
                setScanResult({ status: 'SUCCESS', message: `Attendance Recorded: ${res.status}` });
            }

            // Scanner is already cleared above
        } catch (err: any) {
            console.error("Submission error", err);
            setScanResult({ status: 'ERROR', message: err.message || 'Submission failed' });
            // Do not restart scanner automatically; user must click "Try Again"
        } finally {
            // We remain locked (isSubmitting = true) because we either succeeded (done) 
            // or failed (show error UI). "Try Again" will remount/reset state.
        }
    };

    const handleBack = () => {
        navigate('/student');
    };

    return (
        <div className="container" style={{ minHeight: '100vh', padding: '1rem', display: 'flex', flexDirection: 'column' }}>
            <button onClick={handleBack} className="btn" style={{ alignSelf: 'flex-start', marginBottom: '1rem', paddingLeft: 0 }}>
                <ArrowLeft size={20} /> Back
            </button>

            <h1 style={{ marginBottom: '1rem', textAlign: 'center' }}>Scan QR Code</h1>

            {!scanResult ? (
                <div className="glass-panel" style={{ padding: '1rem', overflow: 'hidden' }}>
                    <div id="reader" style={{ width: '100%' }}></div>
                    <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                        Point your camera at the professor's screen.
                    </p>
                </div>
            ) : (
                <div className="glass-panel fade-in" style={{ padding: '3rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
                    {scanResult.status === 'SUCCESS' ? (
                        <>
                            <div style={{ background: 'rgba(16, 185, 129, 0.2)', padding: '1.5rem', borderRadius: '50%' }}>
                                <CheckCircle size={64} color="var(--success)" />
                            </div>
                            <h2 style={{ color: 'var(--success)' }}>Success!</h2>
                            <p>{scanResult.message}</p>
                        </>
                    ) : (
                        <>
                            <div style={{ background: 'rgba(239, 68, 68, 0.2)', padding: '1.5rem', borderRadius: '50%' }}>
                                <AlertTriangle size={64} color="var(--danger)" />
                            </div>
                            <h2 style={{ color: 'var(--danger)' }}>Submission Failed</h2>
                            <p>{scanResult.message}</p>
                        </>
                    )}

                    <button className="btn btn-primary" onClick={handleBack}>Return to Dashboard</button>
                </div>
            )}
        </div>
    );
};
