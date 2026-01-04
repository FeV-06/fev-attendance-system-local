"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRoutes = adminRoutes;
const prisma_1 = require("../lib/prisma");
async function adminRoutes(fastify) {
    // Middleware to protect admin routes
    const authenticate = async (request, reply) => {
        try {
            await request.jwtVerify();
            const user = request.user;
            if (!user || user.role !== 'ADMIN') {
                return reply.code(403).send({ error: 'Access denied: Admins only' });
            }
        }
        catch (err) {
            return reply.code(401).send({ error: 'Unauthorized' });
        }
    };
    // Apply authentication to all routes in this context
    fastify.addHook('onRequest', authenticate);
    // 1. Audit Logs (Read-Only, Filterable)
    fastify.get('/audit-logs', async (request, reply) => {
        const { role, action, dateFrom, dateTo, limit, page } = request.query;
        const where = {};
        if (role)
            where.actorRole = role; // Direct DB filter
        if (action)
            where.action = action;
        if (dateFrom || dateTo) {
            where.timestamp = {};
            if (dateFrom)
                where.timestamp.gte = new Date(dateFrom);
            if (dateTo)
                where.timestamp.lte = new Date(dateTo);
        }
        const take = parseInt(limit) || 50;
        const skip = ((parseInt(page) || 1) - 1) * take;
        const logs = await prisma_1.prisma.auditLog.findMany({
            where,
            orderBy: { timestamp: 'desc' },
            take,
            skip
        });
        // Enrich with email (Requirement: "include... actorId")
        // But user wants readable names? We will enrich with email best effort.
        // We do this via separate query to avoid N+1 if we did findUnique in map.
        const actorIds = [...new Set(logs.map(l => l.actorId))];
        const users = await prisma_1.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, email: true }
        });
        const userMap = new Map(users.map(u => [u.id, u.email]));
        const enriched = logs.map(l => ({
            ...l,
            actorEmail: userMap.get(l.actorId) || 'Unknown'
        }));
        return enriched;
    });
    // 2. User Governance
    fastify.get('/users', async (request, reply) => {
        return prisma_1.prisma.user.findMany({
            orderBy: { email: 'asc' },
            select: { id: true, email: true, name: true, role: true, isSuspended: true }
        });
    });
    // NEW: List Courses for Dropdown
    fastify.get('/courses', async (request, reply) => {
        return prisma_1.prisma.course.findMany({
            orderBy: { code: 'asc' },
            select: { id: true, code: true, name: true }
        });
    });
    fastify.post('/users/:id/disable', async (request, reply) => {
        const { id } = request.params;
        const admin = request.user; // Role from JWT
        try {
            const target = await prisma_1.prisma.user.update({
                where: { id },
                data: { isSuspended: true }
            });
            await prisma_1.prisma.auditLog.create({
                data: {
                    actorId: admin.id,
                    actorRole: admin.role, // Log role snapshot
                    action: 'USER_DISABLE',
                    targetId: id,
                    details: `Disabled user ${target.email}`
                }
            });
            return target;
        }
        catch (e) {
            console.error('User suspend/enable failed:', e);
            if (e.code === 'P2025') {
                return reply.code(404).send({ error: 'User not found' });
            }
            return reply.code(500).send({ error: 'Operation failed' });
        }
    });
    fastify.post('/users/:id/enable', async (request, reply) => {
        const { id } = request.params;
        const admin = request.user;
        try {
            const target = await prisma_1.prisma.user.update({
                where: { id },
                data: { isSuspended: false }
            });
            await prisma_1.prisma.auditLog.create({
                data: {
                    actorId: admin.id,
                    actorRole: admin.role,
                    action: 'USER_ENABLE',
                    targetId: id,
                    details: `Enabled user ${target.email}`
                }
            });
            return target;
        }
        catch (e) {
            console.error('User suspend/enable failed:', e);
            if (e.code === 'P2025') {
                return reply.code(404).send({ error: 'User not found' });
            }
            return reply.code(500).send({ error: 'Operation failed' });
        }
    });
    // 3. System Config
    fastify.get('/config', async (request, reply) => {
        return prisma_1.prisma.systemConfig.findUnique({ where: { id: 1 } });
    });
    fastify.patch('/config', async (request, reply) => {
        const admin = request.user;
        const body = request.body;
        // Validation
        if (body.defaultSessionDurationSeconds && body.defaultSessionDurationSeconds < 30) {
            return reply.code(400).send({ error: 'Duration too short' });
        }
        const config = await prisma_1.prisma.systemConfig.update({
            where: { id: 1 },
            data: {
                defaultSessionDurationSeconds: body.defaultSessionDurationSeconds,
                maxSessionDurationSeconds: body.maxSessionDurationSeconds,
                attendanceThresholdPercentage: body.attendanceThresholdPercentage
            }
        });
        await prisma_1.prisma.auditLog.create({
            data: {
                actorId: admin.id,
                action: 'CONFIG_UPDATE',
                details: JSON.stringify(body)
            }
        });
        return config;
    });
    // Explicit User Creation (Preserved)
    fastify.post('/users', async (request, reply) => {
        const { email, name, role } = request.body;
        if (!email || !name || !role) {
            return reply.code(400).send({ error: 'Missing required fields: email, name, role' });
        }
        const validRoles = ['STUDENT', 'PROFESSOR', 'ADMIN'];
        if (!validRoles.includes(role)) {
            return reply.code(400).send({ error: 'Invalid role' });
        }
        try {
            const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
            if (existing) {
                return reply.code(409).send({ error: 'User already exists' });
            }
            const newUser = await prisma_1.prisma.user.create({
                data: {
                    email,
                    name,
                    role,
                }
            });
            // Audit Log
            const admin = request.user;
            await prisma_1.prisma.auditLog.create({
                data: {
                    actorId: admin.id,
                    action: 'USER_CREATE',
                    targetId: newUser.id,
                    details: `Created user ${email} as ${role}`
                }
            });
            return reply.code(201).send(newUser);
        }
        catch (e) {
            console.error('Create user failed:', e);
            return reply.code(500).send({ error: 'Failed to create user' });
        }
    });
    // --- ANALYTICS ROUTES (Read-Only, Derived) ---
    // Helper to validate courseId
    const validateCourse = async (courseId) => {
        if (!courseId)
            return true;
        const exists = await prisma_1.prisma.course.findUnique({ where: { id: courseId } });
        return !!exists;
    };
    // 1. Overview Stats
    fastify.get('/analytics/overview', async (request, reply) => {
        const { courseId } = request.query;
        if (courseId && !(await validateCourse(courseId))) {
            return reply.code(404).send({ error: 'Course not found' });
        }
        const totalCourses = courseId ? 1 : await prisma_1.prisma.course.count();
        const sessionWhere = {};
        if (courseId)
            sessionWhere.courseId = courseId;
        const totalSessions = await prisma_1.prisma.session.count({ where: sessionWhere });
        const recordsWhere = {};
        if (courseId) {
            const courseSessions = await prisma_1.prisma.session.findMany({ where: { courseId }, select: { id: true } });
            recordsWhere.sessionId = { in: courseSessions.map(s => s.id) };
        }
        const totalRecords = await prisma_1.prisma.attendanceRecord.count({ where: recordsWhere });
        // Users by Role (Keep global context as per MVP decision, filtering users by course enrollments is complex here)
        const usersByRole = await prisma_1.prisma.user.groupBy({
            by: ['role'],
            _count: { _all: true }
        });
        // Compute Average Attendance Rate (Global or Scoped)
        const closedSessionsWhere = {
            OR: [
                { status: 'CLOSED' },
                { endTime: { lt: new Date() } }
            ]
        };
        if (courseId)
            closedSessionsWhere.courseId = courseId;
        const closedSessions = await prisma_1.prisma.session.findMany({
            where: closedSessionsWhere,
            include: {
                course: { include: { enrollments: true } }
            }
        });
        let totalPercentageSum = 0;
        let validSessionCount = 0;
        const sessionIds = closedSessions.map(s => s.id);
        const records = await prisma_1.prisma.attendanceRecord.findMany({
            where: { sessionId: { in: sessionIds } }
        });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({
            where: { sessionId: { in: sessionIds } }
        });
        const recordMap = new Map(records.map(r => [`${r.sessionId}:${r.studentId}`, r.status]));
        const overrideMap = new Map(overrides.map(o => [`${o.sessionId}:${o.studentId}`, o.status]));
        for (const session of closedSessions) {
            const enrolledCount = session.course.enrollments.length;
            if (enrolledCount === 0)
                continue;
            let presentCount = 0;
            for (const enrollment of session.course.enrollments) {
                const key = `${session.id}:${enrollment.studentId}`;
                const status = overrideMap.get(key) || recordMap.get(key) || 'ABSENT';
                if (status === 'PRESENT' || status === 'EXCUSED') {
                    presentCount++;
                }
            }
            const sessionRate = (presentCount / enrolledCount) * 100;
            totalPercentageSum += sessionRate;
            validSessionCount++;
        }
        const averageAttendanceRate = validSessionCount > 0 ? (totalPercentageSum / validSessionCount) : 0;
        return {
            users: usersByRole.reduce((acc, curr) => ({ ...acc, [curr.role]: curr._count._all }), { ADMIN: 0, PROFESSOR: 0, STUDENT: 0 }),
            totalCourses,
            totalSessions,
            totalRecords,
            averageAttendanceRate: parseFloat(averageAttendanceRate.toFixed(2))
        };
    });
    // 2. Attendance Trends (Time Series)
    fastify.get('/analytics/attendance-trends', async (request, reply) => {
        const { courseId } = request.query;
        if (courseId && !(await validateCourse(courseId))) {
            return reply.code(404).send({ error: 'Course not found' });
        }
        const where = {
            OR: [
                { status: 'CLOSED' },
                { endTime: { lt: new Date() } }
            ]
        };
        if (courseId)
            where.courseId = courseId;
        const sessions = await prisma_1.prisma.session.findMany({
            where,
            orderBy: { startTime: 'asc' },
            include: {
                course: { include: { enrollments: true } }
            }
        });
        const sessionIds = sessions.map(s => s.id);
        const records = await prisma_1.prisma.attendanceRecord.findMany({ where: { sessionId: { in: sessionIds } } });
        const overrides = await prisma_1.prisma.attendanceOverride.findMany({ where: { sessionId: { in: sessionIds } } });
        const recordMap = new Map(records.map(r => [`${r.sessionId}:${r.studentId}`, r.status]));
        const overrideMap = new Map(overrides.map(o => [`${o.sessionId}:${o.studentId}`, o.status]));
        const trends = new Map();
        for (const session of sessions) {
            const dateKey = session.startTime.toISOString().split('T')[0] || 'Unknown';
            if (!trends.has(dateKey)) {
                trends.set(dateKey, { present: 0, flagged: 0, override: 0, total: 0, sessionCount: 0 });
            }
            const bucket = trends.get(dateKey);
            bucket.sessionCount++;
            for (const enrollment of session.course.enrollments) {
                const key = `${session.id}:${enrollment.studentId}`;
                const overrideStatus = overrideMap.get(key);
                const recordStatus = recordMap.get(key);
                const finalStatus = overrideStatus || recordStatus || 'ABSENT';
                bucket.total++;
                if (finalStatus === 'PRESENT' || finalStatus === 'EXCUSED')
                    bucket.present++;
                if (recordStatus && recordStatus === 'FLAGGED')
                    bucket.flagged++;
                if (overrideStatus)
                    bucket.override++;
            }
        }
        const result = Array.from(trends.entries()).map(([date, stats]) => ({
            date,
            attendancePct: parseFloat(((stats.present / stats.total) * 100).toFixed(1)),
            flaggedPct: parseFloat(((stats.flagged / stats.total) * 100).toFixed(1)),
            overridePct: parseFloat(((stats.override / stats.total) * 100).toFixed(1)),
            sessionCount: stats.sessionCount
        }));
        return result;
    });
    // 3. Risk Signals
    fastify.get('/analytics/risk-signals', async (request, reply) => {
        const { courseId } = request.query;
        if (courseId && !(await validateCourse(courseId))) {
            return reply.code(404).send({ error: 'Course not found' });
        }
        // A. Professors with High Override Rates
        const professors = await prisma_1.prisma.user.findMany({
            where: { role: 'PROFESSOR' },
            include: {
                coursesTaught: {
                    where: courseId ? { id: courseId } : {},
                    include: { sessions: true }
                }
            }
        });
        // Filter overrides
        let overrideWhere = {};
        if (courseId) {
            const linkedSessions = await prisma_1.prisma.session.findMany({ where: { courseId }, select: { id: true } });
            overrideWhere.sessionId = { in: linkedSessions.map(s => s.id) };
        }
        const allOverrides = await prisma_1.prisma.attendanceOverride.findMany({ where: overrideWhere });
        const overridesByProf = new Map();
        allOverrides.forEach(o => {
            overridesByProf.set(o.professorId, (overridesByProf.get(o.professorId) || 0) + 1);
        });
        const highOverrideProfs = [];
        for (const prof of professors) {
            if (prof.coursesTaught.length === 0)
                continue; // Skip if no relevant courses
            const overrideCount = overridesByProf.get(prof.id) || 0;
            const sessionIds = prof.coursesTaught.flatMap(c => c.sessions.map(s => s.id));
            if (sessionIds.length === 0)
                continue;
            const totalRecs = await prisma_1.prisma.attendanceRecord.count({ where: { sessionId: { in: sessionIds } } });
            if (totalRecs > 10) {
                const rate = (overrideCount / totalRecs);
                if (rate > 0.1) {
                    highOverrideProfs.push({
                        id: prof.id,
                        name: prof.name,
                        metric: 'Override Rate',
                        value: `${(rate * 100).toFixed(1)}%`,
                        details: `${overrideCount} overrides / ${totalRecs} submissions`
                    });
                }
            }
        }
        // B. Students with High Flagged Rate
        const flaggedWhere = { status: 'FLAGGED' };
        if (courseId) {
            const courseSessions = await prisma_1.prisma.session.findMany({ where: { courseId }, select: { id: true } });
            flaggedWhere.sessionId = { in: courseSessions.map(s => s.id) };
        }
        const flaggedStudents = await prisma_1.prisma.attendanceRecord.groupBy({
            by: ['studentId'],
            where: flaggedWhere,
            _count: true
        });
        const riskyStudents = [];
        for (const f of flaggedStudents) {
            const totalWhere = { studentId: f.studentId };
            if (courseId) {
                const courseSessions = await prisma_1.prisma.session.findMany({ where: { courseId }, select: { id: true } });
                totalWhere.sessionId = { in: courseSessions.map(s => s.id) };
            }
            const total = await prisma_1.prisma.attendanceRecord.count({ where: totalWhere });
            if (total > 5) {
                const rate = f._count / total;
                if (rate > 0.3) {
                    const student = await prisma_1.prisma.user.findUnique({ where: { id: f.studentId } });
                    riskyStudents.push({
                        id: student?.id,
                        name: student?.name,
                        metric: 'Flagged Rate',
                        value: `${(rate * 100).toFixed(1)}%`,
                        details: `${f._count} flagged / ${total} attempts`
                    });
                }
            }
        }
        // C. Sessions with High Absence Rate
        const recentSessionWhere = { status: 'CLOSED' };
        if (courseId)
            recentSessionWhere.courseId = courseId;
        const recentSessions = await prisma_1.prisma.session.findMany({
            where: recentSessionWhere,
            orderBy: { startTime: 'desc' },
            take: 50,
            include: { course: { include: { enrollments: true } } }
        });
        const riskySessions = [];
        for (const s of recentSessions) {
            const enrolled = s.course.enrollments.length;
            if (enrolled === 0)
                continue;
            const attendees = await prisma_1.prisma.attendanceRecord.findMany({
                where: { sessionId: s.id },
                select: { studentId: true, status: true }
            });
            const sessOverrides = await prisma_1.prisma.attendanceOverride.findMany({
                where: { sessionId: s.id },
                select: { studentId: true, status: true }
            });
            const attendedSet = new Set();
            attendees.forEach(a => { if (a.status === 'PRESENT')
                attendedSet.add(a.studentId); });
            sessOverrides.forEach(o => {
                if (o.status === 'PRESENT')
                    attendedSet.add(o.studentId);
                else if (o.status === 'ABSENT')
                    attendedSet.delete(o.studentId);
            });
            const presentCount = attendedSet.size;
            const absenceRate = 1 - (presentCount / enrolled);
            if (absenceRate > 0.5) {
                riskySessions.push({
                    id: s.id,
                    name: `${s.course.code} - ${new Date(s.startTime).toLocaleDateString()}`,
                    metric: 'High Absence',
                    value: `${(absenceRate * 100).toFixed(1)}%`,
                    details: `${enrolled - presentCount} absent / ${enrolled} enrolled`
                });
            }
        }
        return {
            professors: highOverrideProfs,
            students: riskyStudents,
            sessions: riskySessions
        };
    });
}
//# sourceMappingURL=admin.js.map