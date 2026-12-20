# Flash Sale Engine

A high-concurrency backend system designed to handle flash-sale events where multiple users attempt to purchase products with limited inventory at the same time.

During flash sales, hundreds or thousands of purchase requests may arrive within a short period. Handling these requests creates challenges such as race conditions, inventory overselling, duplicate purchases, and database consistency.

The Flash Sale Engine addresses these challenges using **Redis-based coordination, asynchronous job processing, and PostgreSQL persistence** to manage purchase requests reliably.

## Problem Statement

Consider a flash sale where a product has only 10 units available, but 100 users attempt to purchase it simultaneously.

A naive implementation may allow multiple requests to read the same inventory value before updating it. This can lead to race conditions and overselling.

The system is designed to ensure that:
- Available inventory is not oversold.
- Concurrent purchase requests are coordinated.
- Purchase processing can happen asynchronously.
- Order information is persisted in PostgreSQL.
- Failed background jobs can be identified and handled.

## System Architecture

The application follows an API-driven architecture with separate background workers for asynchronous processing.

**Core components:**

- **Express.js API:** Receives client requests, validates input, and coordinates purchase operations.
- **Redis:** Provides fast in-memory operations and distributed locking to coordinate concurrent purchase attempts.
- **BullMQ:** Manages background jobs through Redis-backed queues.
- **Worker Processes:** Consume queued jobs and perform background purchase and fraud-checking operations.
- **PostgreSQL:** Stores persistent application data, including users, products, inventory, and orders.
- **Prisma ORM:** Provides type-safe database access and simplifies database operations.

## Purchase Workflow

A typical purchase request follows this workflow:

1. **Request received:** A user sends a purchase request through the REST API.
2. **Validation:** The API validates the request and checks the required user and product information.
3. **Concurrency coordination:** Redis-based locking coordinates simultaneous requests targeting the same product.
4. **Inventory handling:** The system checks available stock and prevents requests from exceeding the available inventory.
5. **Job creation:** Accepted purchase requests are submitted to BullMQ for asynchronous processing.
6. **Background processing:** Workers consume queued jobs and execute the required purchase operations.
7. **Fraud checking:** A background fraud-checking process evaluates purchase activity.
8. **Database persistence:** PostgreSQL stores the resulting order and related information.
9. **Failure handling:** Failed jobs can be inspected and retried, with dead-letter queue support for handling persistent failures.

## Key Features

- **Concurrency Control:** Uses Redis distributed locks to coordinate simultaneous purchase requests.
- **Inventory Protection:** Implements inventory checks to prevent overselling during high-demand events.
- **Asynchronous Processing:** Uses BullMQ to move background processing away from the main API request lifecycle.
- **Background Workers:** Processes purchase and fraud-checking jobs independently of the API server.
- **Fraud Detection:** Integrates a fraud-checking workflow to evaluate suspicious purchase activity.
- **Database Persistence:** Uses PostgreSQL and Prisma to maintain persistent application records.
- **Failure Handling:** Includes failed-job monitoring, retry mechanisms, and dead-letter queue support.
- **Load Testing:** Uses Artillery to simulate concurrent traffic and evaluate system behavior.

## Tech Stack

| Category | Technology |
|---|---|
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Caching & Distributed Locking | Redis |
| Job Queue | BullMQ |
| Containerization | Docker, Docker Compose |
| Load Testing | Artillery |

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd flash-sale-engine
```

### 2. Configure environment variables

Create a `.env` file and configure the environment variables required by the application, including database and Redis connection settings.

### 3. Start the services

```bash
docker compose up --build -d
```

### 4. Apply database migrations

```bash
docker compose exec api npx prisma migrate deploy
```

### 5. Verify API health

```bash
curl http://localhost:3000/health
```

## Main API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/products` | Create a product |
| GET | `/api/products` | Retrieve products |
| POST | `/api/purchases/buy` | Submit a purchase request |
| GET | `/api/queue/stats` | Monitor background queue statistics |

## Load Testing

The project uses **Artillery** to simulate concurrent purchase requests and evaluate how the system behaves under load.

Run the configured load test:

```bash
npm run load:test
```

Important test scenarios include:

- Multiple users attempting to purchase the same product simultaneously.
- Limited inventory under concurrent traffic.
- Successful and rejected purchase requests.
- Inventory consistency after processing.
- Background job completion and failure handling.

## Engineering Concepts Demonstrated

- Race conditions and concurrency control
- Distributed locking with Redis
- Asynchronous processing and message queues
- Background worker architecture
- Database consistency and inventory management
- Retry mechanisms and failure handling
- Containerization and service orchestration
- Performance and load testing

## Project Goal

The goal of this project is to understand and implement backend engineering concepts used in high-traffic systems, particularly systems that must process large numbers of concurrent requests while maintaining data consistency, protecting limited resources, and handling failures reliably.
