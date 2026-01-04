# FEV Attendance System - Local Deployment Guide

This guide explains how to set up, configure, and run the FEV Attendance System locally on your machine.

## 1. Prerequisites

Ensure you have the following installed:
- **Node.js** (v18 or higher)
- **PostgreSQL** (Running locally or accessible via URL)
- **Git**

## 2. Setup & Installation

### Clone and Install Dependencies
```bash
# 1. Install Backend Dependencies
npm install

# 2. Install Frontend Dependencies
cd frontend
npm install
cd ..
```

### Environment Configuration
1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in your details:
   - `DATABASE_URL`: Connection string for your local PostgreSQL database.
     - Example: `postgresql://user:password@localhost:5432/fev_attendance`
   - `JWT_SECRET`: Any long random string for security.
   - `SMTP_EMAIL`: Your email for sending OTPs (or a dummy if testing).
   - `SMTP_APP_PASSWORD`: Your email app password.

## 3. Database Setup

Once your `.env` is configured with a valid PostgreSQL connection:

```bash
# 1. Run Migrations (Create Tables)
npx prisma migrate dev --name init

# 2. Seed Database (Optional - Create Initial Data)
# Note: You can use ts-node directly for development seeding
npx ts-node prisma/seed.ts
```

## 4. Running the Application

### Option A: Development Mode (Recommended)
Use this for active development with hot-reloading.

**Backend (Terminal 1):**
```bash
npx ts-node src/server.ts
```
*Server runs on http://localhost:3000*

**Frontend (Terminal 2):**
```bash
cd frontend
npm run dev
```
*Frontend runs on http://localhost:5173*

### Option B: Production Simulation (Build & Run)
Use this to test the final build artifacts locally (closer to Render deployment).

**Backend:**
```bash
# Build TypeScript to JavaScript
npm run build 

# Start the built server
npm start 
```

**Frontend:**
```bash
cd frontend
npm run build
npm run preview
```

## Troubleshooting

- **Database Errors**: Ensure your Postgres service is running and the `DATABASE_URL` is correct.
- **Port Conflicts**: Ensure ports 3000 (Backend) and 5173 (Frontend) are free.
- **Email Errors**: If SMTP fails, check your `SMTP_APP_PASSWORD`. For local testing without valid credentials, the backend will log errors but should not crash.
