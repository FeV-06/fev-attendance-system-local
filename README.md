# Attendance System

A full-stack attendance management system with role-based access control, QR code, and location-based validation.

## Tech Stack
- **Backend**: Node.js, Fastify, Prisma (Postgres)
- **Frontend**: React, Vite, Framer Motion
- **Database**: PostgreSQL

## Quick Start (Local)

1. **Install Dependencies**
   ```bash
   npm install
   cd frontend && npm install
   ```

2. **Environment Setup**
   Copy `.env.example` to `.env` and fill in credentials.
   ```bash
   cp .env.example .env
   ```

3. **Database Setup**
   Ensure Postgres is running, then:
   ```bash
   npx prisma migrate dev --name init
   npx prisma db seed
   ```

4. **Run Development Servers**
   - **Backend**: `npm run dev` (Port 3000)
   - **Frontend**: `cd frontend && npm run dev` (Port 5173)

## Deployment Guide

### Render.com

#### Option A: Web Service (Backend)
1. create a new **Web Service**.
2. Connect your repo.
3. **Build Command**: `npm install && npx prisma generate && npm run build`
4. **Start Command**: `npm start`
5. **Environment Variables**:
   - `DATABASE_URL`: Connection string from your Postgres provider (or Render Postgres).
   - `JWT_SECRET`: Secure string.
   - `SMTP_EMAIL` / `SMTP_APP_PASSWORD`: For emails.

#### Option B: Static Site (Frontend)
1. Create a new **Static Site**.
2. **Build Command**: `cd frontend && npm install && npm run build`
3. **Publish Directory**: `frontend/dist`
4. **Environment Variables**:
   - `VITE_API_URL`: The URL of your backend Web Service (e.g., `https://my-api.onrender.com`).
5. **Rewrite Rules**:
   - Source: `/*` -> Destination: `/index.html` (for SPA routing).

### Railway.app

1. Import repository.
2. Railway should auto-detect `Dockerfile` or `package.json`.
3. Add a PostgreSQL database service and link it (`DATABASE_URL` will be auto-injected).
4. For frontend, you can deploy as a separate static service or serve via Nginx in Docker (requires custom Dockerfile modification).

## Environment Variables

See `.env.example` for the full list of required variables.

## Project Structure
- `/src`: Backend source code.
- `/frontend`: React frontend application.
- `/prisma`: Database schema and seeds.
