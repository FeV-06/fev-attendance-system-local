import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { authRoutes } from './routes/auth';
import { attendanceRoutes } from './routes/attendance';
import { adminRoutes } from './routes/admin';

const fastify = Fastify({ logger: true });

// Register plugins
fastify.register(cors);
fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'supersecret' // In prod, use env var
});

// Register routes
fastify.register(authRoutes, { prefix: '/auth' });
fastify.register(attendanceRoutes, { prefix: '/attendance' });
fastify.register(adminRoutes, { prefix: '/admin' });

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
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
