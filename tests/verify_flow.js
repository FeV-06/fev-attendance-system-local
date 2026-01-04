"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const assert_1 = require("assert");
const BASE_URL = 'http://localhost:3000';
async function verify() {
    console.log('--- Starting Verification ---');
    // 1. Login Professor
    console.log('1. Login Professor...');
    const profRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prof@school.edu' })
    });
    const profData = await profRes.json();
    const profToken = profData.token;
    (0, assert_1.strict)(profToken, 'Professor token missing');
    // 2. Login Student
    console.log('2. Login Student...');
    const stuRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@school.edu' })
    });
    const stuData = await stuRes.json();
    const stuToken = stuData.token;
    (0, assert_1.strict)(stuToken, 'Student token missing');
    // 3. Open Session
    console.log('3. Opening Session...');
    // Need courseId. Assuming seed created one for prof.
    // Actually, we need to know the courseId to pass it.
    // Since we can't easily query DB here without importing prisma (which might conflict with running server),
    // we might fail here unless we know the ID or have an endpoint to list courses.
    // For verification, let's just cheat and assume we can guess or we should have returned it in login? No.
    // Let's create a Helper route or just fail?
    // Actually, let's use the DB directly if possible or add a "list courses" route to Prof.
    // Or just hardcode the UUID if I can see it in seed output?
    // Seed output was: course: { id: '...' }
    // I can read the seed output from previous step!
    // Step 273 output: course: { id: '1509986c-cdad-4200-9b77-ce9f87418279' ... }
    // I will use THAT ID.
    const courseId = '1509986c-cdad-4200-9b77-ce9f87418279';
    const sessionRes = await fetch(`${BASE_URL}/attendance/session`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${profToken}`
        },
        body: JSON.stringify({ courseId })
    });
    if (sessionRes.status !== 200) {
        console.error(await sessionRes.text());
    }
    assert_1.strict.equal(sessionRes.status, 200, 'Failed to open session');
    const sessionData = await sessionRes.json();
    const sessionId = sessionData.id;
    console.log('Session Opened:', sessionId);
    // 4. Get QR
    console.log('4. Getting QR Token...');
    const qrRes = await fetch(`${BASE_URL}/attendance/session/${sessionId}/qr`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${profToken}` }
    });
    assert_1.strict.equal(qrRes.status, 200, 'Failed to get QR');
    const qrData = await qrRes.json();
    const qrToken = qrData.qrToken;
    console.log('QR Token received');
    // 5. Submit Attendance (Student)
    console.log('5. Student Submitting...');
    const subRes = await fetch(`${BASE_URL}/attendance/submit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${stuToken}`
        },
        body: JSON.stringify({ qrToken, lat: 10, lon: 10 })
    });
    const subData = await subRes.json();
    console.log('Submission Result:', subRes.status, subData);
    assert_1.strict.equal(subRes.status, 200, 'First submission should succeed');
    assert_1.strict.equal(subData.status, 'PRESENT', 'Should be marked PRESENT'); // or FLAGGED if logic flagged it logic is mocked
    // 6. Double Submit
    console.log('6. Student Submitting Again...');
    const sub2Res = await fetch(`${BASE_URL}/attendance/submit`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${stuToken}`
        },
        body: JSON.stringify({ qrToken, lat: 10, lon: 10 })
    });
    console.log('Double Submission Result:', sub2Res.status);
    assert_1.strict.equal(sub2Res.status, 409, 'Double submission should be conflict');
    console.log('--- Verification Passed ---');
}
verify().catch(e => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=verify_flow.js.map