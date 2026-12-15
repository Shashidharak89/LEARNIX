# User Activities

Signed-in web navigation and explicit material and paper opens produce a separate POST to the Next.js activity endpoint. The existing aggregate page counter remains independent. The browser sends a recognized route or resource identifier. The server verifies the bearer session and resolves the account and role. A visit reported by a client is an analytics signal, not evidence of access to protected content.

## Deploy

Use Node 22, the existing MongoDB and Redis connections, and the same AWS region as the application. Redis must support Lua and TIME. Enable persistence and configure enough memory with a no-eviction policy to keep pending jobs and deduplication state across restarts.

| Setting | Purpose |
|---|---|
| ACTIVITY_TRACKING_ENABLED | Set to true on web and worker to start intake and processing. Defaults to disabled. |
| DYNAMODB_USER_ACTIVITIES_TABLE | Defaults to LearnixUserActivities. Set this explicitly on deployments that have provisioned the table, including when collection is paused. |
| ACTIVITY_RETENTION_DAYS | Worker retention from event capture, default 90. Changing this setting affects newly written rows. |
| ACTIVITY_WORKER_CONCURRENCY | Independent worker lanes, 1–16, default 4. |
| REDIS_URL | Existing Redis endpoint. |
| MONGO_URI or MONGODB_URI | Existing user and resource database. |
| AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY | Existing DynamoDB client configuration. |

Run the following from the Learnix repository on the deployment host with the appropriate environment configured.

```sh
node scripts/setup-user-activities.mjs
pm2 start scripts/user-activity-worker.mjs --name learnix-activities --interpreter node --kill-timeout 30000
pm2 save
```

Restart the web application with its normal PM2 command and updated environment. Run one PM2 worker instance. Adjust concurrency within that process. Use a separate provisioning principal for CreateTable, DescribeTable, DescribeTimeToLive and UpdateTimeToLive. Scope web permissions to Query on the table and its recent index and PutItem/DeleteItem on the table for account erasure. The worker requires PutItem and ConditionCheckItem for its transaction on this table.

## Queue and storage

A Redis Lua script chooses acceptance and appends to a bounded FIFO atomically. Each account maps to a stable shard. Redis assigns the UTC intake time and sequence before worker processing. Identical routes share a 60-second key from the last accepted visit. Changing routes replaces the key immediately. A full shard rejects the incoming event without changing the key. There are 16 shards with 2,048 pending events each.

The worker enriches events from MongoDB or the material catalog, then writes with a stable user and timestamp/sequence/UUID key. It conditionally inserts the row and checks the account deletion marker in one transaction. A crash after the write leaves the head on the queue and retrying the write is idempotent. Acknowledgement checks the exact head before removing it. SIGTERM and SIGINT allow in-flight operations to settle. Failed work retries six times with exponential backoff. Exhausted jobs leave a bounded list of the last 256 failed activity IDs per shard. Monitor worker errors, queue lengths, intake 503s and queue lag over 60 seconds. Permanent failures and intake overload can result in missing activities.

The table partitions by account. The recent GSI provides a reverse chronological feed. Date bounds constrain each query. Other filters apply server-side. Each timeline request evaluates up to 50 records, so a selective filter can produce a short or empty page with a continuation. Overview totals rank retained matching records by reading query pages server-side. Broad overview requests cost proportionally to the retained history. Expired items are excluded before DynamoDB's asynchronous TTL removal. Account deletion fences queued events and erases the account partition's activity rows. The deletion marker protects against late retries.

## Verify

Run `node --test scripts/tests/user-activities.test.mjs` with redis-server on PATH. The Redis integration test starts a disposable instance on a private Unix socket. On a staging deployment, open the admin dashboard and visit two different supported resources with a test account. Check the user's timeline, local dates, repeated visits, profile view and role restrictions before enabling collection in production.

The backend permission tests use the real route handlers and admin role check with a fixture session resolver. Run `node --test scripts/tests/activity-api.test.mjs`. After a production build, `node scripts/tests/activity-browser.mjs` exercises filtering, pagination and profile selection at mobile and desktop widths using local build artifacts and fixture data. It requires Playwright and Chromium. Set PLAYWRIGHT_MODULE and CHROME_PATH to use existing installations.

For a database integration run, set DYNAMODB_LOCAL_JAR to the Amazon DynamoDB Local jar and run `node scripts/tests/activity-dynamodb.mjs`. The test starts an in-memory database, provisions the schema and TTL, exercises both query paths and verifies late retries after account deletion.

A local Node 22 microbenchmark compared the existing app-info handler at HEAD with the working tree. Across 6,000 calls per version, median handler-plus-JSON time was 0.0072 ms before and 0.0076 ms after. This measures an unchanged handler in isolation. Production network latency and contention from authenticated traffic require staging load measurements.
