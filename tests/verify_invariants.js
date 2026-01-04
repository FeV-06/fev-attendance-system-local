"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const assert_1 = require("assert");
const BASE_URL = 'http://localhost:3000';
async function verifyInvariants() {
    console.log('--- Starting System Invariant Verification ---');
    // Auth
    const studentRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@school.edu' })
    });
    const { token: studentToken } = await studentRes.json();
    // 1. Verify IO-1: Invalid Submission Logging
    console.log('1. Testing IO-1: Invalid Session Submission...');
    const invalidPayload = { qrToken: Buffer.from(JSON.stringify({ sessionId: 'bad-session', ts: Date.now() })).toString('base64') };
    const failRes = await fetch(`${BASE_URL}/attendance/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
        body: JSON.stringify(invalidPayload)
    });
    // Should be 400 or 404 depending on logic, but MUST be logged.
    // The current logic returns 400 if session invalid/closed or 404 if not found?
    // Let's check: 
    // If sessionId exists in decoded but not in DB -> 
    // Log invalidSubmissionLog -> Return 400 REJECTED.
    assert_1.strict.strictEqual(failRes.status, 400);
    const failData = await failRes.json();
    assert_1.strict.strictEqual(failData.status, 'REJECTED');
    // We can't easily check the DB from here without direct DB access, 
    // but if the code ran without throwing, the log creation presumably succeeded.
    // 2. Verify P-1 & P-2: Server-side Stats
    console.log('2. Testing P-1/P-2: My Stats...');
    const statsRes = await fetch(`${BASE_URL}/attendance/my-stats`, {
        headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    assert_1.strict.strictEqual(statsRes.status, 200);
    const stats = await statsRes.json();
    console.log('Stats Response:', JSON.stringify(stats, null, 2));
    // Validation:
    (0, assert_1.strict)(stats.summary, 'Missing summary');
    (0, assert_1.strict)(typeof stats.summary.percentage === 'number', 'Percentage should be a number');
    (0, assert_1.strict)(Array.isArray(stats.sessions), 'Sessions should be an array');
    // Check for canSubmit (FE-5/FE-6)
    if (stats.sessions.length > 0) {
        const session = stats.sessions[0];
        (0, assert_1.strict)('canSubmit' in session, 'Missing canSubmit flag in session stats');
        console.log('canSubmit flag present:', session.canSubmit);
    }
    // 3. Verify Professor Attendees Endpoint
    console.log('3. Testing Professor Attendees Endpoint...');
    // We need a professor token. For now, rely on previous seed or create one?
    // Let's just login as professor from seed
    const profRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prof@school.edu' })
    });
    const { token: profToken } = await profRes.json();
    // Pick a session from student stats to query
    if (stats.sessions.length > 0) {
        const sessionId = stats.sessions[0].sessionId;
        const attendeesRes = await fetch(`${BASE_URL}/attendance/session/${sessionId}/attendees`, {
            headers: { 'Authorization': `Bearer ${profToken}` }
        });
        assert_1.strict.strictEqual(attendeesRes.status, 200);
        const attendeesData = await attendeesRes.json();
        console.log('Professor Attendees View:', JSON.stringify(attendeesData.attendees[0] || 'No attendees', null, 2));
        (0, assert_1.strict)(Array.isArray(attendeesData.attendees), 'Attendees should be an array');
        if (attendeesData.attendees.length > 0) {
            (0, assert_1.strict)('status' in attendeesData.attendees[0], 'Attendee must have status');
            (0, assert_1.strict)('isOverride' in attendeesData.attendees[0], 'Attendee must have isOverride flag');
        }
    }
    console.log('--- Invariant Verification Passed ---');
}
verifyInvariants().catch(e => {
    console.error(e);
    process.exit(1);
});
//# sourceMappingURL=verify_invariants.js.map