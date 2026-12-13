# Acceptance-gated roadmap

The full specification is preserved in PROJECT-BRIEF.md. The current implementation covers an initial slice of phases 1–3, not their entire feature lists.

1. Complete single-node correctness: exclusive directory ownership, I/O failure fencing, metadata recovery, versioned record format, sparse offset/time indexes, retention and detailed protocol fuzzing.
2. Separate producer and consumer SDKs: bounded asynchronous batching, deadlines, partitioners, long polling, seek, explicit delivery semantics and offsets.
3. Consumer groups: durable generations, session expiry, assignment exclusivity and stale-commit fencing. Test concurrent joins, crashes and restart.
4. Metadata consensus: deterministic Raft simulation, durable term/vote/log, election and quorum safety, snapshots and safe membership changes. Introduce network RPCs only after state-machine tests pass.
5. Data replication: leader epochs, ISR, high watermark, divergence truncation, minimum ISR acknowledgements. Verify partition/crash scenarios preserve acknowledged records.
6. Transactions: idempotence, fencing, durable coordinator decisions and atomic offsets/output. Validate read-committed visibility and abort recovery.
7. Security and observability: TLS, authenticated administration, ACLs, quotas, measured metrics, tracing and audit logs.
8. Dashboard connected to real management APIs, with unavailable states for missing measurements.
9. TitanFlow, TitanSchema and TitanConnect after broker stability.
10. Reproducible JMH, chaos, linearizability and security suites. Publish only measured results with hardware and durability configuration.
