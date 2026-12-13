# Validation record

Executed on 2026-12-13 in Ubuntu under WSL, OpenJDK 21, Maven Wrapper 3.9.9.

`./mvnw -B clean verify`: all six modules built successfully; six JUnit tests passed, zero failures/errors/skips.

Acceptance coverage:

- Create two partitions, produce/fetch, restart broker, preserve offsets and tombstones.
- Reject a second broker opening the same data directory and release ownership on close.
- Rotate small log segments, append incomplete trailing bytes, recover and continue offset sequence.
- Reject a checksum-corrupted record on startup.
- Eight concurrent client connections publish 160 records with contiguous offsets.
- Handle byte-at-a-time protocol input; reject an oversized frame by closing its connection.

These tests establish a small single-node baseline. They do not validate power loss, disk failure fencing under injected faults, distributed safety, security, load capacity, or performance targets. No throughput benchmark has been run.
