"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.attendanceRoutes = attendanceRoutes;
const prisma_1 = require("../lib/prisma");
const crypto = __importStar(require("crypto"));
async function attendanceRoutes(fastify) {
    // Middleware to check auth
    const authenticate = async (request, reply) => {
        try {
            await request.jwtVerify();
        }
        catch (err) {
            reply.send(err);
        }
    };
    // --- PROFESSOR ROUTES ---
    // Open/Create Session
    fastify.post('/session', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { courseId, endTime } = request.body;
        // Validate course ownership
        const course = await prisma_1.prisma.course.findUnique({ where: { id: courseId } });
        if (!course || course.professorId !== user.id) {
            return reply.code(403).send({ error: 'Course not found or unauthorized' });
        }
        // Fetch System Config
        const config = await prisma_1.prisma.systemConfig.findUnique({ where: { id: 1 } });
        const defaultDuration = config?.defaultSessionDurationSeconds || 600;
        const session = await prisma_1.prisma.session.create({
            data: {
                courseId,
                status: 'OPEN',
                qrSecret: Math.random().toString(36).substring(7), // Simple secret
                endTime: endTime ? new Date(endTime) : new Date(Date.now() + defaultDuration * 1000),
            },
        });
        // Audit Log
        await prisma_1.prisma.auditLog.create({
            data: {
                actorId: user.id,
                actorRole: user.role,
                action: 'SESSION_CREATED',
                targetId: session.id,
                details: 'Created attendance session',
            }
        });
        return session;
    });
    // Get QR Token (Dynamic)
    fastify.get('/session/:id/qr', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { id } = request.params;
        const session = await prisma_1.prisma.session.findUnique({
            where: { id },
            include: { course: true }
        });
        if (!session || session.course.professorId !== user.id)
            return reply.code(404).send({ error: 'Session not found' });
        // STRICT BACKEND AUTHORITY: Check Timer
        const isExpired = session.endTime && new Date() > new Date(session.endTime);
        if (session.status !== 'OPEN' || isExpired) {
            return reply.code(400).send({ error: 'Session closed' });
        }
        // Generate time-limited token
        const timestamp = Date.now();
        const qrToken = Buffer.from(JSON.stringify({ sessionId: id, ts: timestamp })).toString('base64');
        return { qrToken, secondsRemaining: 30 };
    });
    // --- STUDENT ROUTES ---
    // Submit Attendance
    fastify.post('/submit', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'STUDENT')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { qrToken, lat, lon } = request.body;
        // 1. Decode Token
        try {
            const decoded = JSON.parse(Buffer.from(qrToken, 'base64').toString());
            const { sessionId, ts } = decoded;
            // 2. Validate QR Lifetime (e.g. 10 seconds validity window for rotation)
            if (Date.now() - ts > 10000) {
                return reply.code(400).send({ error: 'QR Code Expired. Scan again.' });
            }
            // 3. Find Session
            const session = await prisma_1.prisma.session.findUnique({
                where: { id: sessionId },
                include: { course: true }
            });
            if (!session)
                return reply.code(404).send({ error: 'Session not found' });
            // 4. Validate Enrollment (Backend Authority)
            const enrollment = await prisma_1.prisma.enrollment.findUnique({
                where: {
                    studentId_courseId: {
                        studentId: user.id,
                        courseId: session.courseId
                    }
                }
            });
            if (!enrollment) {
                return reply.code(403).send({ error: 'Unauthorized: You are not enrolled in this course.' });
            }
            // 5. Validate Session State (Strict Backend Authority)
            const isSessionExpired = session.endTime && new Date() > new Date(session.endTime);
            if (session.status !== 'OPEN' || isSessionExpired) {
                return reply.code(400).send({ error: 'Session is CLOSED' });
            }
            // 6. Check Duplicate
            const existing = await prisma_1.prisma.attendanceRecord.findUnique({
                where: { sessionId_studentId: { sessionId, studentId: user.id } }
            });
            if (existing) {
                return { status: existing.status }; // Idempotent success
            }
            // 6. Record Attendance
            // Logic: If verification passed, mark PRESENT. No geolocation check for now.
            const status = 'PRESENT';
            const record = await prisma_1.prisma.attendanceRecord.create({
                data: {
                    sessionId,
                    studentId: user.id,
                    status,
                    timestamp: new Date()
                }
            });
            // Audit Log for Submission
            await prisma_1.prisma.auditLog.create({
                data: {
                    actorId: user.id,
                    actorRole: user.role,
                    action: status === 'FLAGGED' ? 'ATTENDANCE_FLAGGED' : 'ATTENDANCE_SUBMITTED',
                    targetId: record.id,
                    details: `Submitted attendance for session ${sessionId} as ${status}`
                }
            });
            return { status: record.status };
        }
        catch (e) {
            console.error(e);
            return reply.code(400).send({ error: 'Invalid QR Token' });
        }
    });
    // Explicit Professor-Scoped Session Access
    fastify.get('/professor/session/:id', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { id } = request.params;
        const session = await prisma_1.prisma.session.findUnique({
            where: { id },
            include: {
                course: {
                    include: { enrollments: { include: { student: true } } } // Use enrollments relation
                }
            }
        });
        if (!session || session.course.professorId !== user.id) {
            return reply.code(404).send({ error: 'Session not found' });
        }
        // Get Records & Overrides
        const records = await prisma_1.prisma.attendanceRecord.findMany({ where: { sessionId: id } });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({ where: { sessionId: id } });
        const recordMap = new Map(records.map(r => [r.studentId, r]));
        const overrideMap = new Map(overrides.map(o => [o.studentId, o]));
        // Compute Effective Status for ALL enrolled students
        const attendees = session.course.enrollments.map(enrollment => {
            const student = enrollment.student;
            const override = overrideMap.get(student.id);
            const record = recordMap.get(student.id);
            let status = 'ABSENT';
            // ES-1 Precedence
            if (override)
                status = override.status;
            else if (record)
                status = record.status;
            else
                status = session.status === 'OPEN' ? 'PENDING' : 'ABSENT';
            return {
                studentId: student.id,
                name: student.name,
                email: student.email,
                status,
                timestamp: override?.timestamp || record?.timestamp || null,
                isOverride: !!override
            };
        });
        return {
            session: {
                id: session.id,
                status: session.status,
                courseId: session.courseId,
                startTime: session.startTime,
                endTime: session.endTime
            },
            attendees
        };
    });
    // Session Summary & Export (Immutable, Closed Sessions Only)
    fastify.get('/session/:id/summary', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { id } = request.params;
        const { format } = request.query;
        // 1. Fetch Session & Course Context
        const session = await prisma_1.prisma.session.findUnique({
            where: { id },
            include: {
                course: {
                    include: { enrollments: { include: { student: true } } }
                }
            }
        });
        if (!session || session.course.professorId !== user.id) {
            return reply.code(404).send({ error: 'Session not found' });
        }
        // 2. Strict Invariant: Session MUST be Closed
        const isExpired = session.endTime && new Date() > new Date(session.endTime);
        if (session.status !== 'CLOSED' && !isExpired) {
            return reply.code(400).send({ error: 'Summary is only available for closed sessions' });
        }
        // 3. access Records & Overrides
        const records = await prisma_1.prisma.attendanceRecord.findMany({ where: { sessionId: id } });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({ where: { sessionId: id } });
        const recordMap = new Map(records.map(r => [r.studentId, r]));
        const overrideMap = new Map(overrides.map(o => [o.studentId, o]));
        // 4. Compute Effective Stats
        let stats = {
            totalEnrolled: 0,
            present: 0,
            absent: 0,
            excused: 0,
            flagged: 0
        };
        const studentRows = session.course.enrollments.map(enrollment => {
            const student = enrollment.student;
            const override = overrideMap.get(student.id);
            const record = recordMap.get(student.id);
            let status = 'ABSENT';
            let notes = '';
            if (override) {
                status = override.status;
                notes = `Override by Professor: ${override.status}`;
            }
            else if (record) {
                status = record.status;
                notes = `Submitted at ${record.timestamp.toISOString()}`;
            }
            // Aggregation
            stats.totalEnrolled++;
            if (status === 'PRESENT')
                stats.present++;
            else if (status === 'ABSENT')
                stats.absent++;
            else if (status === 'EXCUSED')
                stats.excused++;
            else if (status === 'FLAGGED')
                stats.flagged++;
            return {
                studentId: student.id,
                name: student.name,
                email: student.email,
                status,
                notes
            };
        });
        // 5. Export CSV if requested
        if (format === 'csv') {
            const header = 'Student ID, Name, Email, Status, Notes\n';
            const rows = studentRows.map(s => `"${s.studentId}","${s.name}","${s.email}","${s.status}","${s.notes}"`).join('\n');
            const csvContent = header + rows;
            reply.header('Content-Type', 'text/csv');
            reply.header('Content-Disposition', `attachment; filename="attendance_summary_${session.course.code}_${session.startTime.toISOString().split('T')[0]}.csv"`);
            return reply.send(csvContent);
        }
        // 6. Return JSON Summary
        return {
            session: {
                id: session.id,
                courseName: session.course.name,
                date: session.startTime,
                status: session.status
            },
            stats,
            overrides: overrides.map(o => ({
                studentId: o.studentId,
                status: o.status,
                timestamp: o.timestamp
            }))
        };
    });
    // Get Stats (Derived)
    fastify.get('/my-stats', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        // 1. Get Enrolled Courses via Enrollment
        const enrollments = await prisma_1.prisma.enrollment.findMany({
            where: { studentId: user.id },
            include: { course: { include: { sessions: true } } }
        });
        if (!enrollments.length)
            return { stats: [], overallPercentage: 0 };
        const allSessions = enrollments.flatMap(e => e.course.sessions);
        // 2. Get All Records & Overrides Map
        const records = await prisma_1.prisma.attendanceRecord.findMany({ where: { studentId: user.id } });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({ where: { studentId: user.id } });
        const recordMap = new Map(records.map(r => [r.sessionId, r]));
        const overrideMap = new Map(overrides.map(o => [o.sessionId, o]));
        // 3. Compute Effective Status per Session
        let presentCount = 0;
        let denominator = 0;
        const sessionStats = allSessions.map(session => {
            const override = overrideMap.get(session.id);
            const record = recordMap.get(session.id);
            // ES-1: Precedence
            let effectiveStatus = 'ABSENT';
            if (override) {
                effectiveStatus = override.status;
            }
            else if (record) {
                effectiveStatus = record.status;
            }
            else {
                effectiveStatus = session.status === 'OPEN' ? 'PENDING' : 'ABSENT';
            }
            // P-2: Denominator logic
            const isCompleted = session.status === 'CLOSED' || (session.endTime && new Date(session.endTime) < new Date());
            if (isCompleted) {
                denominator++;
                if (effectiveStatus === 'PRESENT' || effectiveStatus === 'EXCUSED') {
                    presentCount++;
                }
            }
            return {
                sessionId: session.id,
                courseId: session.courseId,
                date: session.startTime,
                status: effectiveStatus,
                isCompleted,
                // FE-5 & FE-6: canSubmit Logic
                canSubmit: session.status === 'OPEN' && !record && !override
            };
        });
        const percentage = denominator > 0 ? (presentCount / denominator) * 100 : 0;
        return {
            sessions: sessionStats,
            summary: {
                present: presentCount,
                totalCompleted: denominator,
                percentage: parseFloat(percentage.toFixed(2))
            }
        };
    });
    // Override Attendance (Professor)
    fastify.post('/session/:id/override', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const { id } = request.params;
        const { studentId, status } = request.body;
        // 1. Validate Session & Ownership
        const session = await prisma_1.prisma.session.findUnique({
            where: { id },
            include: { course: true }
        });
        if (!session || session.course.professorId !== user.id) {
            return reply.code(404).send({ error: 'Session not found or unauthorized' });
        }
        // 2. Upsert Override
        const override = await prisma_1.prisma.attendanceOverride.upsert({
            where: {
                sessionId_studentId: {
                    sessionId: id,
                    studentId
                }
            },
            update: {
                status,
                professorId: user.id,
                timestamp: new Date()
            },
            create: {
                sessionId: id,
                studentId,
                status,
                professorId: user.id,
                timestamp: new Date()
            }
        });
        // 3. Audit Log
        await prisma_1.prisma.auditLog.create({
            data: {
                actorId: user.id,
                actorRole: user.role, // Log role
                action: 'ATTENDANCE_OVERRIDE', // Renamed to be specific
                targetId: override.id,
                details: `Marked student ${studentId} as ${status}`,
            }
        });
        return override;
    });
    // Student Receipts (Immutable, Deterministic)
    fastify.get('/receipts', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'STUDENT')
            return reply.code(403).send({ error: 'Unauthorized' });
        // 1. Get All Enrolled Courses & Closed/Expired Sessions
        const enrollments = await prisma_1.prisma.enrollment.findMany({
            where: { studentId: user.id },
            include: {
                course: {
                    include: {
                        sessions: {
                            where: {
                                OR: [
                                    { status: 'CLOSED' },
                                    { endTime: { lt: new Date() } }
                                ]
                            },
                            orderBy: { startTime: 'desc' }
                        }
                    }
                }
            }
        });
        // Flatten sessions
        const closedSessions = enrollments.flatMap(e => e.course.sessions.map(s => ({ ...s, course: e.course })));
        if (closedSessions.length === 0)
            return { receipts: [] };
        // 2. Fetch Records & Overrides
        const records = await prisma_1.prisma.attendanceRecord.findMany({
            where: { studentId: user.id, sessionId: { in: closedSessions.map(s => s.id) } }
        });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({
            where: { studentId: user.id, sessionId: { in: closedSessions.map(s => s.id) } }
        });
        const recordMap = new Map(records.map(r => [r.sessionId, r]));
        const overrideMap = new Map(overrides.map(o => [o.sessionId, o]));
        // 3. Generate Receipts
        const receipts = closedSessions.map(session => {
            const override = overrideMap.get(session.id);
            const record = recordMap.get(session.id);
            // Effective Status Calculation (Invariant: Override > Record > Absent)
            let effectiveStatus = 'ABSENT';
            if (override)
                effectiveStatus = override.status;
            else if (record)
                effectiveStatus = record.status;
            // Deterministic Receipt ID
            const secret = process.env.RECEIPT_SECRET || 'dev-secret-do-not-use-in-prod';
            const hashInput = `${session.id}:${user.id}:${secret}:${effectiveStatus}`;
            const receiptId = crypto.createHash('sha256').update(hashInput).digest('hex');
            return {
                receiptId,
                sessionId: session.id,
                courseCode: session.course.code,
                courseName: session.course.name,
                sessionDate: session.startTime,
                effectiveStatus,
                generatedAt: new Date()
            };
        });
        return { receipts };
    });
    // List Professor Courses
    fastify.get('/professor/courses', { preHandler: [authenticate] }, async (request, reply) => {
        const user = request.user;
        if (user.role !== 'PROFESSOR')
            return reply.code(403).send({ error: 'Unauthorized' });
        const courses = await prisma_1.prisma.course.findMany({
            where: { professorId: user.id },
            include: { sessions: { orderBy: { startTime: 'desc' } } }
        });
        return { courses };
    });
}
//# sourceMappingURL=attendance.js.map