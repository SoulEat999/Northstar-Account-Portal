# Northstar — Load Testing Plan

> **Important disclaimer:** No 10,000-user load test has been executed against this local academic setup. Achieving 10,000 concurrent users cannot be assumed purely from adopting cloud services — it requires staged, empirical load testing in a production-like staging environment.

## 1. Concurrent Users vs. Simultaneous Requests

- **10,000 concurrent users** means 10,000 people have active sessions over the same time window (for example, browsing the dashboard with natural 5–15 second think times between clicks). If average think time is 10 seconds, aggregate traffic is roughly **1,000 requests/second (RPS)** — not 10,000 simultaneous requests in the same millisecond.
- **10,000 simultaneous requests (RPS)** means 10,000 HTTP requests arriving at the exact same instant/second, requiring substantially more Gunicorn workers, ECS Fargate tasks, database connections (via PgBouncer), Redis throughput, and load-balancer warm-up.

Our staging plan measures **both** realistic concurrent-user sessions (with think time) and burst throughput.

## 2. Test Tooling

An optional k6 script is included at [`tests/load/k6_auth_load_test.js`](../tests/load/k6_auth_load_test.js).

- Default local smoke profile: ramps to **10 virtual users (VUs)** for 1 minute to confirm script correctness without overloading a laptop.
- Staging ramp profile (`-e PROFILE=staging`): ramps gradually across 250 → 1,000 → 2,500 → 5,000 → 10,000 VUs with a 3-minute cooldown.

## 3. Staged Ramp-Up Strategy (Staging Only)

| Stage | Target VUs | Duration | Objective |
|---|---|---|---|
| Baseline | 50 | 2 min | Verify healthy latency and zero errors |
| Stage 1 | 250 | 2 min | Validate cache hits and session storage |
| Stage 2 | 1,000 | 3 min | Check Gunicorn worker saturation & DB pool |
| Stage 3 | 2,500 | 5 min | Confirm ECS auto-scaling triggers cleanly |
| Stage 4 | 5,000 | 5 min | Inspect RDS CPU, IOPS, Redis memory, SQS lag |
| Stage 5 | 10,000 | 5 min | Measure target SLA under sustained load |
| Cooldown | 0 | 3 min | Confirm graceful scale-in & recovery |

*Safety rule:* Never run the `staging` profile against a developer laptop, shared university network, or external production target without explicit written authorisation. Use isolated test accounts and a mail sink (e.g. SES mailbox simulator or Mailpit) so real addresses are never emailed.

## 4. Target Metrics & Thresholds

| Metric | Target Threshold |
|---|---|
| Error rate (`http_req_failed`) | `< 1.0%` |
| Average response time (reads: `/me/`, `/profile/`) | `< 150 ms` |
| p95 latency (all auth & profile requests) | `< 500 ms` |
| p99 latency | `< 1,000 ms` |
| Request throughput | Tracked RPS across each ramp stage |
| Database CPU & active connections | `< 75%` CPU; connections pooled via PgBouncer |
| Redis CPU & memory | `< 70%` utilization; no unexpected evictions |
| ECS Fargate CPU / Memory | Auto-scale target `60%` CPU / `70%` memory |
| Async email queue backlog (Celery / SQS) | Near zero steady-state; drains within 60s of burst |

## 5. Bottleneck Checklist

1. **Password hashing CPU:** Django's PBKDF2-SHA256 hashing is intentionally CPU-bound (~50–150 ms per login). Heavy simultaneous login bursts require more backend CPU tasks than dashboard reads.
2. **PostgreSQL connection exhaustion:** Unpooled containers multiply connections as ECS tasks scale out. Place **PgBouncer** (transaction pooling) in front of RDS PostgreSQL or use **RDS Proxy**.
3. **Redis single-shard limits:** Enable cluster mode / larger instance class if rate-limit writes or session reads saturate a single node.
4. **Rate limits during synthetic tests:** Because test traffic often originates from few NAT IPs, configure staging rate-limit allowlists only inside the isolated test environment (never in production).

## 6. Execution Example

```bash
# Gentle local smoke test (10 VUs)
k6 run tests/load/k6_auth_load_test.js

# Staging test (requires explicit approval & isolated staging env)
k6 run -e PROFILE=staging \
       -e BASE_URL=https://staging.northstar.example \
       -e DEMO_EMAIL=loadtest@northstar.test \
       -e DEMO_PASSWORD=REPLACE_WITH_STAGING_TEST_PASSWORD \
       tests/load/k6_auth_load_test.js
```
