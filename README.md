# Flash Sale Engine

A high-concurrency backend system designed to handle simultaneous purchase requests during limited-stock flash sales while preventing race conditions and inventory overselling.

## Problem Statement

During flash sales, multiple users compete for limited inventory, creating challenges such as concurrent requests, duplicate purchases, and inconsistent stock updates. This project addresses these challenges through distributed locking and asynchronous processing.

## Architecture & Workflow

- **Express.js API:** Handles user registration, product management, and purchase requests.
- **Redis:** Coordinates concurrent requests using distributed locks.
- **BullMQ:** Manages asynchronous purchase and fraud-checking jobs.
- **Workers:** Process background jobs and handle failures.
- **PostgreSQL & Prisma:** Persist products, inventory, and order records.

**Purchase Flow:** Client Request → Express API → Redis Lock → BullMQ → Worker → PostgreSQL.

## Key Features

- Concurrency control and inventory protection.
- Asynchronous job processing.
- Background fraud checking.
- Failed-job handling and retry mechanisms.
- Queue monitoring and load testing.

## Tech Stack

Node.js · Express.js · TypeScript · Redis · BullMQ · PostgreSQL · Prisma · Docker · Artillery

## Getting Started

```bash
git clone https://github.com/ShantanuDudhabale/High-Concurrency-Flash-Sale-Engine
cd flash-sale-engine
docker compose up --build -d
docker compose exec api npx prisma migrate deploy
```

Verify the API:

```bash
curl http://localhost:3000/health
```

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/products` | Create product |
| GET | `/api/products` | List products |
| POST | `/api/purchases/buy` | Submit purchase |
| GET | `/api/queue/stats` | Monitor queues |

## Load Testing

Uses Artillery to simulate concurrent purchase requests and evaluate inventory consistency, request handling, and system performance.

```bash
npm run load:test
```
