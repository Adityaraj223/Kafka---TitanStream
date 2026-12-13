package io.titanstream;

import java.io.*;
import java.nio.*;
import java.nio.channels.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.CRC32C;

public final class PartitionLog implements AutoCloseable {
  public record Record(long offset, long timestamp, byte[] key, byte[] value) {}

  private final Path dir;
  private final long segmentBytes;
  private final NavigableMap<Long, Path> segments = new TreeMap<>();
  private FileChannel active;
  private long next;
  private boolean failed;

  public PartitionLog(Path dir, long segmentBytes) throws IOException {
    this.dir = dir;
    this.segmentBytes = segmentBytes;
    Files.createDirectories(dir);
    try (var paths = Files.list(dir)) {
      for (Path p : paths.filter(p -> p.toString().endsWith(".log")).sorted().toList())
        segments.put(Long.parseLong(p.getFileName().toString().replace(".log", "")), p);
    }
    for (var e : segments.entrySet()) recover(e.getValue(), e.getKey().equals(segments.lastKey()));
    if (segments.isEmpty()) rotate();
    else
      active =
          FileChannel.open(
              segments.lastEntry().getValue(), StandardOpenOption.READ, StandardOpenOption.WRITE);
    active.position(active.size());
  }

  private static void read(FileChannel f, ByteBuffer b, long p) throws IOException {
    while (b.hasRemaining()) {
      int n = f.read(b, p);
      if (n <= 0) throw new EOFException();
      p += n;
    }
    b.flip();
  }

  private void recover(Path path, boolean tail) throws IOException {
    try (var f = FileChannel.open(path, StandardOpenOption.READ, StandardOpenOption.WRITE)) {
      long pos = 0;
      while (pos < f.size()) {
        if (f.size() - pos < 4) {
          if (tail) {
            f.truncate(pos);
            f.force(true);
            break;
          }
          throw new IOException("incomplete sealed segment");
        }
        ByteBuffer h = ByteBuffer.allocate(4);
        read(f, h, pos);
        int n = h.getInt();
        if (n < 28 || n > 1048576)
          throw new IOException("invalid record length at " + path + ":" + pos);
        if (f.size() - pos - 4 < n) {
          if (tail) {
            f.truncate(pos);
            f.force(true);
            break;
          }
          throw new IOException("incomplete sealed record");
        }
        ByteBuffer b = ByteBuffer.allocate(n);
        read(f, b, pos + 4);
        Record r = decode(b);
        if (r.offset() != next) throw new IOException("noncontiguous offset");
        next++;
        pos += 4 + n;
      }
    }
  }

  private static Record decode(ByteBuffer b) throws IOException {
    int crc = b.getInt();
    CRC32C c = new CRC32C();
    c.update(b.slice());
    if ((int) c.getValue() != crc) throw new IOException("record checksum mismatch");
    long o = b.getLong(), t = b.getLong();
    byte[] k = blob(b), v = blob(b);
    if (b.hasRemaining()) throw new IOException("record trailing bytes");
    return new Record(o, t, k, v);
  }

  private static byte[] blob(ByteBuffer b) throws IOException {
    if (b.remaining() < 4) throw new IOException("short record");
    int n = b.getInt();
    if (n == -1) return null;
    if (n < 0 || n > b.remaining()) throw new IOException("bad record field");
    byte[] v = new byte[n];
    b.get(v);
    return v;
  }

  private static void blob(ByteBuffer b, byte[] v) {
    b.putInt(v == null ? -1 : v.length);
    if (v != null) b.put(v);
  }

  private void rotate() throws IOException {
    if (active != null) {
      active.force(true);
      active.close();
    }
    Path p = dir.resolve("%020d.log".formatted(next));
    active =
        FileChannel.open(
            p, StandardOpenOption.CREATE_NEW, StandardOpenOption.READ, StandardOpenOption.WRITE);
    segments.put(next, p);
  }

  public synchronized long append(byte[] key, byte[] value) throws IOException {
    if (failed) throw new IOException("partition fenced after storage failure; restart required");
    int n = 28 + (key == null ? 0 : key.length) + (value == null ? 0 : value.length);
    if (n > 1048576) throw new IllegalArgumentException("record too large");
    if (active.size() > 0 && active.size() + n + 4 > segmentBytes) rotate();
    ByteBuffer b =
        ByteBuffer.allocate(n + 4)
            .putInt(n)
            .putInt(0)
            .putLong(next)
            .putLong(System.currentTimeMillis());
    blob(b, key);
    blob(b, value);
    b.flip();
    CRC32C c = new CRC32C();
    c.update(b.slice(8, n - 4));
    b.putInt(4, (int) c.getValue());
    try {
      while (b.hasRemaining()) active.write(b);
      active.force(true);
    } catch (IOException e) {
      failed = true;
      throw e;
    }
    return next++;
  }

  public synchronized List<Record> fetch(long offset, int limit, int maxBytes) throws IOException {
    if (failed) throw new IOException("partition fenced after storage failure; restart required");
    if (offset < 0 || limit < 1 || limit > 10000)
      throw new IllegalArgumentException("invalid fetch bounds");
    List<Record> out = new ArrayList<>();
    int size = 0;
    for (Path p : segments.values())
      try (var f = FileChannel.open(p, StandardOpenOption.READ)) {
        long pos = 0;
        while (pos < f.size()) {
          ByteBuffer h = ByteBuffer.allocate(4);
          read(f, h, pos);
          int n = h.getInt();
          ByteBuffer b = ByteBuffer.allocate(n);
          read(f, b, pos + 4);
          Record r = decode(b);
          pos += 4 + n;
          if (r.offset() >= offset) {
            if (size + n > maxBytes) return out;
            out.add(r);
            size += n;
            if (out.size() == limit) return out;
          }
        }
      }
    return out;
  }

  public synchronized long endOffset() {
    return next;
  }

  public synchronized void close() throws IOException {
    if (active != null) active.close();
  }
}
