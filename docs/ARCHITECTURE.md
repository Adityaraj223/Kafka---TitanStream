# Foundation decisions

## ADR 001: data plane independent of frameworks

The broker uses only the Java standard library. Management frameworks will be separate consumers of explicit broker interfaces. No relational database stores events.

## ADR 002: local durability first

Partition append is synchronized and assigns the next offset only after the full record is written and `force(true)` returns. Segment files are named by their first offset. Rotation forces and closes the previous file. No distributed durability is claimed.

Disk record: `length:i32 | crc32c:i32 | offset:i64 | timestampMillis:i64 | keyLength:i32 | key | valueLength:i32 | value`. Length excludes itself and includes CRC. CRC covers everything after CRC. Nullable fields use length -1. Recovery scans every record and requires contiguous offsets from zero. An incomplete tail in the active segment is truncated and forced; incomplete sealed segments and checksum mismatches fail startup. This favors diagnosis over automatic repair of corruption.

## ADR 003: bounded concurrency

A single selector owns connection reads and writes. Two to four disk workers use a queue capped at 128 tasks. One outstanding request per connection prevents unbounded response accumulation. Overload closes rejected connections; clients must treat disconnected writes as having an unknown outcome. Idle/blocked connections expire after 30 seconds. No exactly-once retry semantics exist.

## Known risks to resolve before distribution

- Extend storage failure injection coverage. The current implementation fences a partition after an append write/force failure and locks the broker data directory exclusively.
- Force parent directories when creating segments and committing topic metadata; validate filesystem guarantees on Linux.
- Replace global broker serialization with partition-scoped coordination.
- Add sparse indexes and bounded fetch scanning.
- Add authentication before any remotely accessible management interface.
