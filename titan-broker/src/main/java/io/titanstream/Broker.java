package io.titanstream;

import java.io.*;
import java.nio.*;
import java.nio.file.*;
import java.util.*;

public final class Broker implements AutoCloseable {
  private final Path root;
  private final Map<String, List<PartitionLog>> topics = new TreeMap<>();
  private final NioServer server;
  private final java.nio.channels.FileChannel lockChannel;
  private final java.nio.channels.FileLock lock;

  public Broker(Path root, int port) throws IOException {
    this.root = root;
    Files.createDirectories(root);
    lockChannel =
        java.nio.channels.FileChannel.open(
            root.resolve(".lock"), StandardOpenOption.CREATE, StandardOpenOption.WRITE);
    java.nio.channels.FileLock acquired;
    try {
      acquired = lockChannel.tryLock();
    } catch (java.nio.channels.OverlappingFileLockException e) {
      lockChannel.close();
      throw new IOException("data directory already in use", e);
    }
    if (acquired == null) {
      lockChannel.close();
      throw new IOException("data directory already in use");
    }
    lock = acquired;
    try {
      try (var paths = Files.list(root)) {
        for (Path p : paths.filter(Files::isDirectory).toList()) {
          if (Files.exists(p.resolve("partitions")))
            open(
                p.getFileName().toString(),
                Integer.parseInt(Files.readString(p.resolve("partitions")).trim()));
        }
      }
      server = new NioServer(port, this::handle);
    } catch (Exception e) {
      for (var logs : topics.values())
        for (var log : logs)
          try {
            log.close();
          } catch (IOException suppressed) {
            e.addSuppressed(suppressed);
          }
      lock.release();
      lockChannel.close();
      throw new IOException("broker startup failed", e);
    }
  }

  private void open(String name, int count) throws IOException {
    List<PartitionLog> logs = new ArrayList<>();
    try {
      for (int i = 0; i < count; i++)
        logs.add(new PartitionLog(root.resolve(name).resolve("partition-" + i), 16 * 1024 * 1024));
      topics.put(name, logs);
    } catch (IOException e) {
      for (var l : logs) l.close();
      throw e;
    }
  }

  public int port() throws IOException {
    return server.port();
  }

  private synchronized ByteBuffer handle(Protocol.Frame f) {
    ByteBuffer out = ByteBuffer.allocate(Protocol.MAX - 7);
    out.putShort((short) 0);
    ByteBuffer b = f.payload();
    try {
      switch (f.operation()) {
        case Protocol.VERSIONS -> {
          Protocol.end(b);
          out.putShort(Protocol.VERSION);
        }
        case Protocol.CREATE -> {
          String name = Protocol.string(b);
          int count = b.getInt();
          Protocol.end(b);
          if (!name.matches("[a-zA-Z0-9_-]{1,120}") || count < 1 || count > 128)
            throw new IllegalArgumentException("invalid topic configuration");
          if (topics.containsKey(name)) throw new IllegalArgumentException("topic exists");
          Path d = root.resolve(name);
          Files.createDirectories(d);
          open(name, count);
          Path tmp = d.resolve("partitions.tmp");
          Files.writeString(tmp, Integer.toString(count));
          try (var ch = java.nio.channels.FileChannel.open(tmp, StandardOpenOption.WRITE)) {
            ch.force(true);
          }
          Files.move(
              tmp,
              d.resolve("partitions"),
              StandardCopyOption.ATOMIC_MOVE,
              StandardCopyOption.REPLACE_EXISTING);
        }
        case Protocol.LIST -> {
          Protocol.end(b);
          out.putInt(topics.size());
          for (var e : topics.entrySet()) {
            Protocol.string(out, e.getKey());
            out.putInt(e.getValue().size());
          }
        }
        case Protocol.PRODUCE -> {
          PartitionLog log = partition(b);
          byte[] key = Protocol.bytes(b), value = Protocol.bytes(b);
          Protocol.end(b);
          out.putLong(log.append(key, value));
        }
        case Protocol.FETCH -> {
          PartitionLog log = partition(b);
          long offset = b.getLong();
          int limit = b.getInt();
          Protocol.end(b);
          var records = log.fetch(offset, limit, Protocol.MAX - 64);
          out.putLong(log.endOffset()).putInt(records.size());
          for (var r : records) {
            out.putLong(r.offset()).putLong(r.timestamp());
            Protocol.bytes(out, r.key());
            Protocol.bytes(out, r.value());
          }
        }
        default -> throw new IllegalArgumentException("unsupported operation");
      }
    } catch (Exception e) {
      out.clear();
      out.putShort((short) (e instanceof IOException ? 2 : 1));
      Protocol.string(out, e.getMessage() == null ? "invalid request" : e.getMessage());
    }
    return out.flip();
  }

  private PartitionLog partition(ByteBuffer b) {
    String topic = Protocol.string(b);
    int p = b.getInt();
    var logs = topics.get(topic);
    if (logs == null || p < 0 || p >= logs.size())
      throw new IllegalArgumentException("unknown topic or partition");
    return logs.get(p);
  }

  public void close() throws IOException {
    try {
      server.close();
      for (var logs : topics.values()) for (var log : logs) log.close();
    } finally {
      lock.release();
      lockChannel.close();
    }
  }

  public static void main(String[] args) throws Exception {
    Broker b =
        new Broker(
            Path.of(args.length > 0 ? args[0] : "data"),
            args.length > 1 ? Integer.parseInt(args[1]) : 9092);
    Runtime.getRuntime()
        .addShutdownHook(
            new Thread(
                () -> {
                  try {
                    b.close();
                  } catch (IOException e) {
                    e.printStackTrace();
                  }
                }));
    System.out.println("TitanStream listening on loopback:" + b.port());
    Thread.currentThread().join();
  }
}
