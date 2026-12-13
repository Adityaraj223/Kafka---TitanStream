# TitanStream — Build Your Own Apache Kafka From Scratch

## 1. Project Objective

Act as a principal software engineer specializing in Java, distributed systems, high-performance computing, networking, storage engines and event-driven architecture.

Build a fully functional, distributed event-streaming platform called **TitanStream**, inspired by Apache Kafka.

Implement the fundamental infrastructure yourself, including message brokers, binary communication protocols, persistent distributed logs, partitions, replication, consumer groups, consensus, leader election and fault recovery.

The project must demonstrate advanced engineering expertise suitable for senior backend, distributed systems and infrastructure engineering roles.

Do not use Apache Kafka, RabbitMQ, Redis Streams or another message broker as the underlying engine.

## 2. Technology Stack

| Technology | Purpose |
|---|---|
| Java 21+ | Core distributed streaming engine |
| Java NIO | Non-blocking network communication |
| Java NIO FileChannel | Persistent log storage |
| Java Concurrency API | Multithreading and synchronization |
| Java Virtual Threads | Suitable concurrent background workloads |
| Spring Boot | Management API |
| gRPC + Protocol Buffers | Internal control-plane communication |
| Next.js + TypeScript | Management dashboard |
| Tailwind CSS + shadcn/ui | UI design system |
| SQLite | Local administrative metadata |
| WebSocket | Real-time monitoring |
| Prometheus | Metrics collection |
| OpenTelemetry | Distributed tracing |
| Maven | Build and dependency management |
| JUnit 5 | Automated testing |
| JMH | Performance benchmarking |
| Docker Compose | Multi-node development environment |
| Linux / WSL2 | Development and testing |

Use Java standard libraries wherever practical for the core networking, storage and concurrency mechanisms.

## 3. System Architecture

Design TitanStream around the following components:

- Producer clients.
- Consumer clients.
- Distributed message brokers.
- Cluster controllers.
- Topic management.
- Partition management.
- Persistent log storage.
- Replication engine.
- Consensus engine.
- Consumer group coordinator.
- Offset manager.
- Authentication and authorization.
- Monitoring and observability.
- Administrative dashboard.
- Command-line interface.

Separate the data plane from the control plane.

The core broker must operate independently of Spring Boot, the dashboard and external databases.

## 4. High-Performance Networking Engine

Build a custom TCP networking server using Java NIO.

Implement:

- ServerSocketChannel.
- SocketChannel.
- Selector.
- SelectionKey.
- ByteBuffer.
- Non-blocking I/O.
- Reactor architecture.
- Connection lifecycle management.
- Connection pooling.
- Request multiplexing.
- Partial read and write handling.
- Direct buffer management.
- Backpressure.
- Idle connection timeouts.
- Graceful connection termination.
- Request deadlines.
- Bounded request queues.
- Adaptive batching.
- Scatter-gather I/O.
- Zero-copy file transfers where supported.

Avoid creating an unbounded number of threads or allocating unnecessary objects for each network request.

Separate network event loops from disk-intensive operations.

## 5. Custom Binary Protocol

Design a versioned binary communication protocol called Titan Protocol.

Define a request structure containing:

- Frame length.
- Protocol version.
- Request type.
- Correlation ID.
- Client ID.
- Request payload.
- Checksum where applicable.

Implement request encoding and decoding manually using ByteBuffer.

Support operations such as:

- PRODUCE
- FETCH
- CREATE_TOPIC
- DELETE_TOPIC
- DESCRIBE_TOPIC
- LIST_TOPICS
- JOIN_GROUP
- LEAVE_GROUP
- HEARTBEAT
- SYNC_GROUP
- COMMIT_OFFSET
- FETCH_OFFSET
- METADATA
- REPLICATE
- AUTHENTICATE
- API_VERSIONS

Implement protocol version negotiation, structured error codes, malformed packet detection and maximum request size enforcement.

Document the binary layout of every request and response.

Do not claim Kafka wire-protocol compatibility unless independently implemented and tested.

## 6. Persistent Distributed Log Engine

Implement an append-only, disk-based storage engine.

Each topic must contain one or more partitions, with each partition maintaining its own ordered log.

Example:

```text
data/
├── orders/
│   ├── partition-0/
│   │   ├── 00000000000000000000.log
│   │   ├── 00000000000000000000.index
│   │   ├── 00000000000000000000.timeindex
│   │   └── checkpoint
│   └── partition-1/
└── payments/
    ├── partition-0/
    └── partition-1/
```

Implement:

- Sequential disk writes.
- Append-only message logs.
- Log segmentation.
- Sparse offset indexes.
- Timestamp indexes.
- Binary search.
- FileChannel-based storage.
- Memory-mapped index files.
- Configurable fsync policies.
- Log flushing.
- Atomic checkpoint updates.
- Record checksums.
- Crash recovery.
- Partial-write detection.
- Corrupted record detection.
- Log truncation.
- Segment rotation.
- Time-based retention.
- Size-based retention.
- Background log cleanup.
- Log compaction.
- Tombstone records.

Never use SQLite or PostgreSQL to store the primary event stream.

SQLite may only be used for non-authoritative administrative information.

## 7. Message Format

Create an efficient binary record format supporting:

- Offset.
- Timestamp.
- Message key.
- Message value.
- Headers.
- Checksum.
- Record attributes.
- Producer ID.
- Producer epoch.
- Sequence number.
- Transactional flags.

Support binary, text and JSON payloads without forcing the storage engine to understand application-level schemas.

Implement record batching and configurable maximum message sizes.

Support compression using:

- GZIP.
- LZ4.
- Snappy.
- Zstandard.

Use established compression libraries rather than inventing insecure or incompatible compression algorithms.

## 8. Topic and Partition Management

Implement:

- Dynamic topic creation.
- Topic deletion.
- Configurable partition counts.
- Partition expansion.
- Partition assignment.
- Partition metadata.
- Partition leader selection.
- Replication factor configuration.
- Topic-level retention policies.
- Topic-level message limits.
- Topic-level compression configuration.
- Internal system topics.
- Partition reassignment.
- Replica distribution.

Support producer partitioning strategies:

- Round-robin.
- Key-based hashing.
- Sticky partitioning.
- Explicit partition selection.
- Custom partitioners.

Guarantee ordering within a partition, not globally across all partitions.

## 9. Producer Client

Build a native Java producer SDK.

Implement:

- Synchronous publishing.
- Asynchronous publishing.
- CompletableFuture-based responses.
- Producer-side batching.
- Message compression.
- Automatic retries.
- Exponential backoff.
- Configurable acknowledgement levels.
- Request timeout management.
- Metadata caching.
- Automatic leader discovery.
- Connection reuse.
- Delivery callbacks.
- Idempotent publishing.
- Producer sequence tracking.
- Producer fencing.
- Buffer memory limits.
- Backpressure and flow control.

Support acknowledgement modes:

- ACK_NONE
- ACK_LEADER
- ACK_ALL

ACK_ALL must depend on replicated records and the configured minimum number of in-sync replicas.

Example:

```java
TitanProducer producer = new TitanProducer(config);

producer.send(
    new ProducerRecord<>(
        "orders",
        "order-101",
        "{\"amount\":4999}"
    )
).thenAccept(metadata -> {
    System.out.println(metadata.offset());
});

producer.flush();
producer.close();
```

## 10. Consumer Client

Build a native Java consumer SDK.

Implement:

- Poll-based consumption.
- Configurable fetch size.
- Long polling.
- Batch consumption.
- Automatic offset commits.
- Manual offset commits.
- Synchronous commits.
- Asynchronous commits.
- Offset seeking.
- Earliest offset reset.
- Latest offset reset.
- Partition subscription.
- Manual partition assignment.
- Consumer pause and resume.
- Consumer lag tracking.
- Retry policies.
- Deserialization support.
- Graceful shutdown.

Example:

```java
TitanConsumer consumer = new TitanConsumer(config);

consumer.subscribe(List.of("orders"));

while (true) {
    var records = consumer.poll(Duration.ofMillis(500));

    for (var record : records) {
        System.out.println(record.value());
    }

    consumer.commitSync();
}
```

## 11. Consumer Group Coordinator

Implement a complete distributed consumer group management system.

Support:

- Group registration.
- Consumer membership.
- Member IDs.
- Group generations.
- Consumer heartbeats.
- Session timeouts.
- Consumer failure detection.
- Group leader selection.
- Partition assignment.
- Consumer rebalancing.
- Static membership.
- Cooperative rebalancing.
- Consumer fencing.
- Group state management.
- Offset persistence.
- Coordinator failover.

Implement multiple partition assignment strategies:

- Range assignor.
- Round-robin assignor.
- Sticky assignor.
- Cooperative sticky assignor.

Within a consumer group, assign each partition to at most one active consumer for a given generation.

Prevent stale consumers from committing offsets after losing their assignments.

## 12. Distributed Replication Engine

Implement leader-follower partition replication.

Each partition should have:

- One active leader.
- Configurable follower replicas.
- A leader epoch.
- Log end offset.
- High watermark.
- In-sync replica membership.

Implement:

- Follower fetch requests.
- Incremental replication.
- Replica synchronization.
- Replica lag measurement.
- In-sync replica tracking.
- Minimum in-sync replica enforcement.
- High watermark calculation.
- Leader epoch validation.
- Replica recovery.
- Log divergence detection.
- Conflicting log truncation.
- Automatic replica catch-up.
- Leader failover.
- Replica reassignment.

Prevent consumers from reading uncommitted replicated records beyond the high watermark.

Disable unsafe leader election by default.

Do not acknowledge a durably committed message until the selected durability and replication requirements have been satisfied.

## 13. Custom Raft Consensus Engine

Build a distributed consensus engine inspired by Raft.

Use Raft to manage authoritative cluster metadata and controller leadership.

Implement:

- Follower state.
- Candidate state.
- Leader state.
- Current term.
- Persistent voting.
- Randomized election timeouts.
- RequestVote RPC.
- AppendEntries RPC.
- Leader heartbeats.
- Majority quorum.
- Replicated metadata log.
- Commit index.
- Applied index.
- Log consistency checks.
- Conflict resolution.
- Snapshot creation.
- Snapshot installation.
- Durable recovery.
- Leadership transfer.
- Stale leader fencing.
- Safe cluster membership changes.

Persist consensus state before responding to RPCs when required by the algorithm.

Do not use an external consensus engine as a substitute for the custom implementation.

Test split-brain prevention, delayed messages, network partitions, simultaneous elections and controller crashes.

Keep metadata consensus separate from partition data replication.

## 14. Delivery Guarantees

Implement and document the following delivery semantics.

### At-most-once

Messages may be lost under failure conditions, but processing retries are minimized.

### At-least-once

Messages are retried and offsets are committed after processing, allowing possible duplicate processing.

### Exactly-once stream processing

Implement:

- Idempotent producers.
- Producer IDs.
- Producer epochs.
- Sequence numbers.
- Duplicate detection.
- Transaction coordinator.
- Transactional message publishing.
- Atomic offset and output commits.
- Transaction markers.
- Transaction abort and timeout handling.
- Read-committed isolation.

Clearly define the boundaries of exactly-once guarantees.

Do not claim exactly-once behavior for arbitrary external databases or HTTP side effects.

## 15. Stream Processing Engine

Build an advanced stream-processing library called **TitanFlow**.

Support:

- Map.
- Filter.
- FlatMap.
- Reduce.
- GroupBy.
- Aggregation.
- Stream joins.
- Stream-table joins.
- Stateful processing.
- Event-time processing.
- Processing-time operations.
- Tumbling windows.
- Sliding windows.
- Session windows.
- Watermarks.
- Late event handling.
- State recovery.
- Changelog topics.

Example:

```java
TitanStreamBuilder builder = new TitanStreamBuilder();

builder.stream("orders")
    .filter(order -> order.amount() > 1000)
    .map(order -> order.customerId())
    .groupByKey()
    .count()
    .to("customer-order-count");
```

Implement a local state store and durable recovery mechanisms.

Introduce this subsystem only after the distributed broker is stable.

## 16. Schema Registry

Create a schema registry called **TitanSchema**.

Support:

- JSON Schema.
- Apache Avro.
- Protocol Buffers.
- Schema registration.
- Schema versioning.
- Schema IDs.
- Schema validation.
- Backward compatibility.
- Forward compatibility.
- Full compatibility.
- Schema evolution.
- Subject management.

Integrate schema serialization and validation with producer and consumer SDKs.

## 17. Connector Framework

Build a pluggable integration framework called **TitanConnect**.

Support source and sink connectors for:

- PostgreSQL.
- MySQL.
- SQLite.
- CSV files.
- JSON files.
- HTTP APIs.
- Webhooks.
- Object storage.

Implement:

- Connector lifecycle management.
- Task scheduling.
- Checkpointing.
- Retry handling.
- Connector health.
- Configuration validation.
- Dead-letter topics.
- Failed message inspection.
- Error reporting.

Use official database drivers and supported integration mechanisms.

## 18. Security Architecture

Implement:

- TLS encryption.
- Mutual TLS.
- SASL-compatible authentication mechanisms where supported.
- API key authentication.
- Role-based access control.
- Topic-level ACLs.
- Consumer group permissions.
- Producer permissions.
- Administrative permissions.
- Request rate limiting.
- Connection limits.
- Secret management.
- Audit logs.
- Credential rotation.
- Resource quotas.
- Tenant isolation.

Use established cryptographic libraries.

Do not invent custom cryptographic algorithms or expose administrative endpoints without authentication.

## 19. Command-Line Interface

Create a CLI named `titanstream`.

Support commands such as:

```bash
titanstream server start --config broker-1.yml

titanstream cluster status
titanstream cluster nodes
titanstream cluster rebalance

titanstream topics create orders \
  --partitions 6 \
  --replication-factor 3

titanstream topics list
titanstream topics describe orders
titanstream topics delete orders

titanstream produce \
  --topic orders \
  --key order-101 \
  --value '{"amount":4999}'

titanstream consume \
  --topic orders \
  --group analytics \
  --from-beginning

titanstream groups list
titanstream groups describe analytics
titanstream groups offsets analytics

titanstream brokers list
titanstream partitions describe orders
titanstream metrics
titanstream health
```

Include shell autocompletion, structured JSON output, interactive producer mode and comprehensive command documentation.

## 20. Management Dashboard

Build a premium Next.js management dashboard inspired by enterprise event-streaming and cloud infrastructure platforms.

### Dashboard pages

- Cluster overview.
- Brokers.
- Topics.
- Topic details.
- Partitions.
- Message explorer.
- Producers.
- Consumers.
- Consumer groups.
- Consumer lag.
- Replication status.
- Stream processing.
- Schema registry.
- Connectors.
- Security and ACLs.
- Cluster topology.
- Performance benchmarks.
- Audit logs.
- Configuration.
- Settings.

### Dashboard functionality

- Create and delete topics.
- Publish messages.
- Browse real stored messages.
- Search and filter events.
- Inspect message keys and headers.
- View partition assignments.
- Monitor consumer offsets.
- Monitor consumer lag.
- Inspect replication status.
- Visualize broker failures.
- Inspect leader elections.
- Configure retention policies.
- Manage permissions.
- Configure connectors.
- View real-time performance metrics.

Every dashboard operation must connect to the real Java backend.

Never use fabricated metrics or simulated cluster activity.

## 21. Premium UI/UX

Design a sophisticated dark infrastructure dashboard.

Color palette:

- Background: #09090B
- Surface: #111113
- Border: #27272A
- Primary accent: #22C55E
- Secondary accent: #8B5CF6
- Primary text: #FAFAFA
- Secondary text: #A1A1AA

Include:

- Collapsible sidebar.
- Command palette.
- Interactive distributed cluster topology.
- Live event-stream visualization.
- Partition replication visualization.
- Animated message flow.
- Consumer lag charts.
- Real-time terminal.
- Searchable message explorer.
- Expandable JSON viewer.
- Responsive layouts.
- Keyboard shortcuts.
- Loading, empty and error states.
- Accessible interface components.

Use React Flow or equivalent tools for interactive cluster visualization.

Use Three.js or GSAP only where they improve the visualization of actual system behavior.

## 22. Real-Time Observability

Collect and display real metrics for:

- Messages per second.
- Bytes per second.
- Producer throughput.
- Consumer throughput.
- Consumer lag.
- Broker CPU usage.
- JVM heap usage.
- Garbage collection pauses.
- Direct memory usage.
- Disk utilization.
- Disk write latency.
- Network throughput.
- Replication latency.
- Under-replicated partitions.
- Offline partitions.
- Active connections.
- Request queue depth.
- Leader election frequency.
- P50, P95, P99 and P99.9 latency.
- Error rates.

Integrate Prometheus, OpenTelemetry and structured logging.

Use WebSocket connections to stream monitoring data to the dashboard.

## 23. Advanced Performance Engineering

Optimize the core engine using:

- Sequential disk access.
- Zero-copy transfers.
- Direct ByteBuffers.
- Memory-mapped indexes.
- Request batching.
- Compression.
- Asynchronous replication.
- Efficient object allocation.
- Bounded queues.
- Lock-free structures where justified.
- Atomic operations.
- Cache-friendly data structures.
- Reduced lock contention.
- JVM garbage collector tuning.
- Adaptive network backpressure.
- Disk flush batching.

Use Java Flight Recorder, Java Mission Control, async-profiler and JMH to identify real bottlenecks.

Do not apply complex optimizations without measuring their impact.

## 24. Fault Tolerance and Chaos Engineering

Implement a controlled fault-injection framework for testing.

Test:

- Broker crashes.
- Controller crashes.
- Producer disconnections.
- Consumer disconnections.
- Network partitions.
- Delayed network packets.
- Duplicate requests.
- Disk failures.
- Disk-full conditions.
- Corrupted log segments.
- Slow replicas.
- JVM memory pressure.
- Abrupt process termination.
- Leader election failures.
- Consumer rebalancing failures.
- Cluster restart and recovery.

Verify that acknowledged messages are preserved according to the configured durability guarantees.

Test that stale leaders cannot continue accepting authoritative writes.

Document which failures the system can tolerate and which failures may cause data loss or unavailability.

## 25. Project Structure

```text
TitanStream/
├── pom.xml
├── titan-common/
├── titan-protocol/
├── titan-network/
├── titan-storage/
├── titan-broker/
├── titan-controller/
├── titan-consensus/
├── titan-replication/
├── titan-producer/
├── titan-consumer/
├── titan-coordinator/
├── titan-transactions/
├── titan-security/
├── titan-flow/
├── titan-schema/
├── titan-connect/
├── titan-admin-api/
├── titan-cli/
├── titan-observability/
├── titan-benchmarks/
├── titan-integration-tests/
├── titan-chaos-tests/
├── dashboard/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── services/
│   ├── stores/
│   └── types/
├── configs/
│   ├── broker-1.yml
│   ├── broker-2.yml
│   └── broker-3.yml
├── scripts/
├── examples/
├── docs/
│   ├── architecture/
│   ├── protocol/
│   ├── storage/
│   ├── consensus/
│   ├── benchmarks/
│   └── security/
├── docker-compose.yml
├── Makefile
├── LICENSE
└── README.md
```

Use a Maven multi-module architecture with clear dependency boundaries.

## 26. Performance Benchmarking

Create reproducible benchmark suites.

Measure:

- Single-producer throughput.
- Multiple-producer throughput.
- Single-consumer throughput.
- Multiple-consumer throughput.
- End-to-end latency.
- Replication overhead.
- Disk write performance.
- Memory consumption.
- CPU consumption.
- Connection scalability.
- Broker recovery time.
- Leader failover time.
- Consumer rebalance duration.

Use the following as experimental workload targets, not guaranteed performance claims:

- 100,000+ messages per second.
- 1 million messages per second as a stretch goal.
- 10,000 concurrent client connections.
- 1,000 partitions.
- Large multi-gigabyte persistent logs.
- Three-node replication.

Record hardware, message size, batching configuration, durability settings, replication factor and JVM configuration for every benchmark.

Compare TitanStream with Apache Kafka under equivalent test conditions.

Never fabricate benchmark results.

## 27. Automated Testing

Implement:

- Unit testing.
- Integration testing.
- End-to-end testing.
- Binary protocol fuzz testing.
- Concurrent producer testing.
- Concurrent consumer testing.
- Storage correctness testing.
- Replication testing.
- Consensus safety testing.
- Transaction testing.
- Consumer group testing.
- Offset recovery testing.
- Security testing.
- Stress testing.
- Property-based testing.
- Linearizability testing for applicable metadata operations.
- Deterministic distributed system simulation.
- Crash recovery testing.
- Chaos engineering testing.

Add GitHub Actions workflows for compilation, automated testing, static analysis and security scanning.

## 28. Local Development and Deployment

The project must run on Windows using WSL2/Ubuntu or directly on Linux.

Support:

- Java installation instructions.
- Maven Wrapper.
- Local broker startup.
- Three-node cluster configuration.
- Docker Compose configuration.
- Automatic development environment setup.
- Dashboard startup scripts.
- Health-check scripts.
- Benchmark execution scripts.
- Environment variable documentation.

Provide commands such as:

```bash
./mvnw clean verify

make build
make test
make cluster-start
make cluster-stop
make benchmark
make dashboard
make dev
```

Also provide PowerShell scripts for Windows users who do not have Make installed.

Make the Next.js dashboard Vercel-ready.

Run persistent Java brokers on a Linux machine, local computer or suitable server. Do not attempt to host the streaming engine inside Vercel serverless functions.

Support complete local operation without paid APIs or mandatory cloud subscriptions.

## 29. Implementation Roadmap

### Phase 1 — Networking

Build a single-node Java NIO TCP server and custom binary protocol.

### Phase 2 — Storage Engine

Implement persistent append-only logs, segments, indexes and crash recovery.

### Phase 3 — Basic Messaging

Implement topics, partitions, producers and consumers.

### Phase 4 — Consumer Groups

Implement offset management, heartbeats, group coordination and rebalancing.

### Phase 5 — Distributed Cluster

Implement broker discovery, metadata management and inter-broker communication.

### Phase 6 — Raft Consensus

Implement controller election, replicated metadata and quorum-based commits.

### Phase 7 — Replication

Implement leader-follower replication, high watermarks and automatic failover.

### Phase 8 — Advanced Delivery Guarantees

Implement idempotent producers, transactions and read-committed isolation.

### Phase 9 — Security

Implement authentication, authorization, TLS and resource quotas.

### Phase 10 — Dashboard

Build Spring Boot management APIs, WebSocket monitoring and the Next.js dashboard.

### Phase 11 — Ecosystem

Implement TitanFlow, TitanSchema and TitanConnect.

### Phase 12 — Engineering Validation

Complete performance benchmarks, chaos tests, security testing, documentation and profiling.

Every phase must compile, execute and pass its acceptance tests before proceeding.

## 30. GitHub Documentation

Create comprehensive engineering documentation containing:

- Project overview.
- System architecture diagrams.
- Distributed communication diagrams.
- Binary protocol specification.
- Storage engine internals.
- Partition architecture.
- Raft consensus explanation.
- Replication guarantees.
- Consumer group lifecycle.
- Transaction architecture.
- Failure scenarios.
- Threat model.
- Engineering trade-offs.
- Benchmark methodology and results.
- Installation instructions.
- API documentation.
- SDK usage examples.
- Dashboard screenshots.
- Known limitations.
- Future improvements.

Create Architecture Decision Records explaining important implementation decisions.

## 31. Final Deliverables

Deliver:

- Complete Java source code.
- Custom networking engine.
- Persistent distributed log engine.
- Native Java producer SDK.
- Native Java consumer SDK.
- Distributed message brokers.
- Topic and partition management.
- Consumer group coordinator.
- Offset management.
- Custom Raft consensus implementation.
- Replication engine.
- Transaction coordinator.
- Stream processing library.
- Schema registry.
- Connector framework.
- CLI.
- Professional management dashboard.
- Monitoring system.
- Automated tests.
- Benchmark reports.
- Deployment scripts.
- Complete engineering documentation.

## 32. Non-Negotiable Requirements

- Do not use Apache Kafka internally.
- Do not use existing message brokers as the core engine.
- Do not replace persistent event logs with a relational database.
- Do not deliver only a frontend prototype.
- Do not generate fake messages, metrics or benchmark results.
- Do not leave essential features as TODO comments.
- Do not hardcode credentials.
- Do not expose insecure administrative endpoints.
- Do not claim production readiness without evidence.
- Do not silently ignore distributed system failures.
- Prioritize correctness before performance.
- Explain the algorithms, data structures, concurrency models and engineering trade-offs.
- Maintain clean, modular, testable Java code.

Build TitanStream as a serious distributed systems engineering project.

Begin with a working Java NIO server, custom binary protocol, persistent partition log, and functioning producer and consumer. Establish a correct single-node implementation before introducing distributed replication and consensus.