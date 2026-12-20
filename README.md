# Flash Sale Engine

A backend system designed to handle high-concurrency product purchases during flash sales while maintaining accurate inventory and preventing overselling.

## Tech Stack

- **Backend:** Node.js, Express.js, TypeScript
- **Database:** PostgreSQL, Prisma ORM
- **Caching & Locking:** Redis
- **Queue Processing:** BullMQ
- **Containerization:** Docker, Docker Compose
- **Load Testing:** Artillery

## Key Features

- **Concurrency Control:** Redis distributed locks help coordinate simultaneous purchase requests.
- **Inventory Management:** Prevents overselling when multiple users attempt to purchase limited stock.
- **Asynchronous Processing:** BullMQ handles background purchase and fraud-checking jobs.
- **Database Persistence:** PostgreSQL stores products, users, and orders.
- **Dead Letter Queue:** Supports handling failed background jobs.
- **Load Testing:** Artillery simulates concurrent traffic to evaluate system performance.

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd flash-sale-engine
```

### 2. Configure environment variables

Create a `.env` file using the variables required by your project configuration.

### 3. Start the services

```bash
docker compose up --build -d
```

### 4. Apply database migrations

```bash
docker compose exec api npx prisma migrate deploy
```

### 5. Check API health

```bash
curl http://localhost:3000/health
```

## Main API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/products` | Create a product |
| GET | `/api/products` | Retrieve products |
| POST | `/api/purchases/buy` | Purchase a product |
| GET | `/api/queue/stats` | View queue statistics |

## Load Testing

Run the configured Artillery test:

```bash
npm run load:test
```

Use controlled test scenarios to verify purchase success, inventory consistency, and system behavior under concurrent requests.

## Project Goal

To understand and implement real-world backend engineering concepts such as distributed locking, concurrency control, asynchronous job processing, database consistency, and containerization.
