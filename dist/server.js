"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const auth_1 = require("./routes/auth");
const attendance_1 = require("./routes/attendance");
const admin_1 = require("./routes/admin");
const fastify = (0, fastify_1.default)({ logger: true });
// Register plugins
fastify.register(cors_1.default);
fastify.register(jwt_1.default, {
    secret: process.env.JWT_SECRET || 'supersecret' // In prod, use env var
});
// Register routes
fastify.register(auth_1.authRoutes, { prefix: '/auth' });
fastify.register(attendance_1.attendanceRoutes, { prefix: '/attendance' });
fastify.register(admin_1.adminRoutes, { prefix: '/admin' });
fastify.get('/', async () => {
    return { hello: 'world' };
});
const start = async () => {
    // Strict Startup Check
    if (!process.env.SMTP_EMAIL || !process.env.SMTP_APP_PASSWORD) {
        console.error('FATAL: SMTP_EMAIL and SMTP_APP_PASSWORD required.');
        process.exit(1);
    }
    try {
        await fastify.listen({ port: 3000, host: '0.0.0.0' });
    }
    catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};
start();
//# sourceMappingURL=server.js.map