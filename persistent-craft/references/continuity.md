# Continuity and recovery

State transitions: active -> waiting / blocked / completed / cancelled; waiting or blocked -> active only after relevant change and authorization check. Terminal work requires a new objective to restart. Keep one owner per task; concurrent workers need a real lease or isolated branches and explicit merge ownership.

Before each external write, record intent, target, authorization, stable operation key and expected prior state. After a timeout, mark outcome uncertain; inspect target or use provider-supported idempotency before retrying. Never blindly repeat a payment, email, deployment or destructive action. Checkpoint storage alone is not transactional or exactly-once execution.

On resume, verify scope, revision, pending effects, acceptance tests and remaining budget. Reuse verified artifacts; recheck stale or changed evidence. Do not store credentials, private source content or personal details in public Git. Prefer atomic local replacement or runtime-managed durable storage. If neither exists, explicitly label state as non-durable.

Monitoring: record next useful check, expected event, cadence, expiry if justified and last notification fingerprint. Prefer native events. Back off transient errors within provider limits; notify only meaningful changes or genuine blockers. Never claim a scheduler is running unless creation succeeded.
