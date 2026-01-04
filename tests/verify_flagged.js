"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const assert_1 = require("assert");
const BASE_URL = 'http://localhost:3000';
async function verifyFlaggedFlow() {
    console.log('--- Starting Flagged -> Override Flow Verification ---');
    // 1. Auth Headers
    const profRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prof@school.edu' })
    });
    const profToken = (await profRes.json()).token;
    const stuRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@school.edu' })
    });
    const stuId = '03ed6b97-c612-4483-9635-473f785f7ead'; // From seed
    const stuToken = (await stuRes.json()).token;
    // 2. Open Session
    const courseId = '1509986c-cdad-4200-9b77-ce9f87418279'; // From seed
    const sessionRes = await fetch(`${BASE_URL}/attendance/session`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${profToken}`
        },
        body: JSON.stringify({ courseId })
    });
    const sessionId = (await sessionRes.json()).id;
    console.log('Session Opened:', sessionId);
    // 3. Get QR
    const qrRes = await fetch(`${BASE_URL}/attendance/session/${sessionId}/qr`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${profToken}` }
    });
    const qrToken = (await qrRes.json()).qrToken;
    // 4. Submit AMBIGUOUS Attendance (Simulate Flagged)
    // We simulate "Flagged" by NOT sending location (as per current logic in attendance.ts)
    console.log('4. Student Submitting (Ambiguous/No Location)...');
    const subRes = await fetch(`${BASE_URL}/attendance/submit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${stuToken}`
        },
        body: JSON.stringify({ qrToken }) // Missing lat/lon
    });
    const subData = await subRes.json();
    console.log('Submission Result:', subData);
    assert_1.strict.equal(subRes.status, 200);
    assert_1.strict.equal(subData.status, 'FLAGGED', 'Submission should be FLAGGED due to missing location');
    // 5. Professor Resolves with Override
    console.log('5. Professor Overriding to PRESENT...');
    const overrideRes = await fetch(`${BASE_URL}/attendance/session/${sessionId}/override`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${profToken}`
        },
        body: JSON.stringify({ studentId: stuId, status: 'PRESENT' })
    });
    const overrideData = await overrideRes.json();
    console.log('Override Result:', overrideData);
    assert_1.strict.equal(overrideRes.status, 200, 'Override should succeed');
    assert_1.strict.equal(overrideData.status, 'PRESENT');
    console.log('--- Verification Passed ---');
}
verifyFlaggedFlow().catch(e => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=verify_flagged.js.map