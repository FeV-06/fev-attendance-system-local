# Build Stage
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies (incorporating frontend if needed, but assuming separate here)
COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY tsconfig.json ./
COPY src ./src

# Generate Client & Build
RUN npx prisma generate
RUN npm run build

# Production Stage
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Generate Client for Prod
RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "start"]
