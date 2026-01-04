"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const prisma_1 = require("../lib/prisma");
const crypto_1 = __importDefault(require("crypto"));
const mailer_1 = require("../lib/mailer");
async function authRoutes(fastify) {
    // 1. Initiate Login (Generate Token)
    fastify.post('/login', async (request, reply) => {
        const { email } = request.body;
        const GENERIC_SUCCESS = { message: 'Verification code sent if account exists' };
        if (!email) {
            return reply.code(400).send({ error: 'Email is required' });
        }
        try {
            const user = await prisma_1.prisma.user.findUnique({ where: { email } });
            // 1.1 Silent Failure for non-existent users
            if (!user) {
                // Log attempt but don't leak existence
                await prisma_1.prisma.authLog.create({
                    data: { email, success: false, timestamp: new Date() }
                });
                // Fake delay could be added here if paranoid about timing attacks
                return reply.send(GENERIC_SUCCESS);
            }
            // 1.2 Check Suspension
            if (user.isSuspended) {
                await prisma_1.prisma.authLog.create({
                    data: { email, success: false, timestamp: new Date() }
                });
                return reply.code(403).send({ error: 'Account suspended' });
            }
            // 1.3 Token Generation Strategy
            // Check for recent active token to prevent spam
            const existingToken = await prisma_1.prisma.authToken.findUnique({
                where: { email }
            });
            const NOW = new Date();
            const COOLDOWN_MS = 60 * 1000; // 60 seconds
            if (existingToken && (NOW.getTime() - existingToken.createdAt.getTime() < COOLDOWN_MS)) {
                console.log(`[AUTH] Resend suppressed for ${email}(Cooldown active)`);
                return reply.send(GENERIC_SUCCESS);
            }
            // Generate new token
            // 6-digit number string
            const plainToken = crypto_1.default.randomInt(100000, 999999).toString();
            // Hash it
            const hashedToken = crypto_1.default.createHash('sha256').update(plainToken).digest('hex');
            // Expiry: 10 minutes
            const expiresAt = new Date(NOW.getTime() + 10 * 60 * 1000);
            // Upsert Token
            await prisma_1.prisma.authToken.upsert({
                where: { email },
                update: {
                    token: hashedToken,
                    expiresAt,
                    createdAt: NOW
                },
                create: {
                    email,
                    token: hashedToken,
                    expiresAt
                }
            });
            // REAL EMAIL SENDING
            // We do NOT await this if we want to return fast, OR we await to ensure delivery?
            // "If email sending fails: Log server-side error only. Still return generic success."
            // We await it to catch the error locally, but swallow exception.
            await (0, mailer_1.sendVerificationEmail)(email, plainToken);
            return reply.send(GENERIC_SUCCESS);
        }
        catch (error) {
            console.error('Login error:', error);
            // Don't leak internals
            return reply.code(500).send({ error: 'Internal server error' });
        }
    });
    // 2. Verify Token (Issue JWT)
    fastify.post('/verify', async (request, reply) => {
        const { email, token } = request.body;
        if (!email || !token) {
            return reply.code(400).send({ error: 'Email and token required' });
        }
        try {
            // Find stored token
            const storedRecord = await prisma_1.prisma.authToken.findUnique({
                where: { email }
            });
            const fail = async () => {
                await prisma_1.prisma.authLog.create({
                    data: { email, success: false, timestamp: new Date() }
                });
                return reply.code(401).send({ error: 'Invalid or expired token' });
            };
            if (!storedRecord)
                return fail();
            // Check Expiry
            if (new Date() > storedRecord.expiresAt) {
                // Cleanup expired
                await prisma_1.prisma.authToken.delete({ where: { email } });
                return fail();
            }
            // Compare Hash
            const hashedInput = crypto_1.default.createHash('sha256').update(token).digest('hex');
            // Timing-safe compare (though string compare is usually fine for this length, const time is better)
            const match = crypto_1.default.timingSafeEqual(Buffer.from(hashedInput), Buffer.from(storedRecord.token));
            if (!match)
                return fail();
            // SUCCESS!
            // 1. Consume Token (Single Use)
            await prisma_1.prisma.authToken.delete({ where: { email } });
            // 2. Get User Details
            const user = await prisma_1.prisma.user.findUnique({ where: { email } });
            if (!user)
                return fail(); // Should not happen given FK constraints/logic, but safety first
            // 3. Issue JWT
            const jwt = fastify.jwt.sign({
                id: user.id,
                email: user.email,
                role: user.role,
                name: user.name,
            });
            // 4. Log Success
            await prisma_1.prisma.authLog.create({
                data: { email, success: true, timestamp: new Date() }
            });
            await prisma_1.prisma.auditLog.create({
                data: {
                    actorId: user.id,
                    actorRole: user.role,
                    action: 'LOGIN_VERIFIED',
                    details: 'User logged in via token verification'
                }
            });
            return {
                token: jwt,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    name: user.name
                }
            };
        }
        catch (error) {
            console.error('Verify error:', error);
            return reply.code(500).send({ error: 'Internal verification error' });
        }
    });
}
//# sourceMappingURL=auth.js.map