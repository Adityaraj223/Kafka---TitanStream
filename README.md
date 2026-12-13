# TitanStream

A Java 21 event broker built directly on Java NIO and FileChannel. This repository currently implements the **single-node foundation** requested in [the project brief](docs/PROJECT-BRIEF.md). It is an early engineering implementation, not the completed distributed platform or a production-ready service.

## Interview playground

The interviewer replay is ready for static hosting on Vercel. [Dashboard deployment instructions](dashboard/README.md).

Open `dashboard/share/TitanStream-Interview.html` in a browser for an offline interview. The guided tour follows a captured order through a producer, a single Java broker and a consumer. Choose a partition, replay a publish, inspect the wire bytes, then open Architecture to compare the replies before and after restart. The recording contains the example order from the project brief.

For a live demo with editable messages, run these commands from the project root with Java 21 and Node.js installed.

```bash
./mvnw -pl titan-interview -am package
(cd dashboard && npm ci && npm run build && npm run standalone)
bash scripts/interview
```

Open the loopback URL printed by the server. The interview module uses a separate broker data directory at `data/interview`. Each of the three partitions can hold 256 interview messages. To regenerate the bundled example from a fresh temporary broker, run `bash scripts/interview --capture dashboard/public` before building the frontend.

## Run on Ubuntu / WSL2

Install Java 21 and Maven with `bash scripts/bootstrap.sh`, then:

```bash
./mvnw clean verify
bash scripts/titanstream server data 9092
```

In another terminal:

```bash
bash scripts/titanstream create orders 2
bash scripts/titanstream produce orders '{"amount":4999}'
bash scripts/titanstream consume orders 0
bash scripts/titanstream list
```

The broker listens only on loopback. The client CLI uses port 9092, partition 0, and UTF-8 values. The Java client supports explicit partitions and arbitrary binary keys and nullable values. A null value is a tombstone; no compaction is performed yet.

## Implemented

- Seven Maven modules cover protocol, storage, networking, the broker, the client, the interview playground and acceptance tests.
- Selector reactor, partial frame reads/writes, correlation IDs, reused client connections, maximum frame size, connection limits, 30-second idle timeout, bounded worker queue.
- Version discovery, create/list topics, produce and fetch operations with structured errors.
- Per-partition ordered, segmented FileChannel logs with CRC32C and force-before-acknowledgement.
- Exclusive broker data-directory lock and partition fencing after append I/O failure.
- Recovery of incomplete final records; checksum corruption fails startup rather than silently dropping data.
- Integration tests for restart persistence, partition isolation, concurrent producers, fragmented frames, malformed sizes, segment rotation, torn tails and corruption.

## Current boundaries

Each connection has one request in flight. Disk operations run on a bounded pool, but broker operations currently serialize under a broker lock. Fetch scans segments; sparse indexes, retention, compaction, compression, record headers, producer identities, request multiplexing, and long polling are not implemented. Metadata creation is recorded using an atomic file rename; directory fsync and power-loss guarantees across filesystem types have not been validated. Use one broker per data directory. Java 21 and Maven were installed and the build was verified inside the installed Ubuntu WSL distribution; native Windows scripts require Java on the Windows PATH.

There is no replication, Raft, consumer group coordinator, transactions, authentication, TLS, cluster management API, administrative dashboard, schema registry, stream processor, or connector framework yet. Do not expose the listener through a proxy or port forward. Produce acknowledgements mean a local `FileChannel.force(true)` completed, with no replica guarantee. Fetch exposes every locally completed record. Retrying after a lost response can duplicate a record.

The remaining phases and their acceptance gates are in [the roadmap](docs/ROADMAP.md). No benchmark results or performance claims are provided.

## Architecture

```mermaid
flowchart LR
  Client[Java client / CLI] -->|Titan Protocol TCP| Reactor[Selector reactor]
  Reactor -->|bounded queue| Workers[Disk workers]
  Workers --> Broker[Topic / partition broker]
  Broker --> Log[Segmented FileChannel logs]
```

See [protocol](docs/PROTOCOL.md) and [storage decisions](docs/ARCHITECTURE.md).

# Kafka---TitanStream
