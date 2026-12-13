package io.titanstream;

import static org.junit.jupiter.api.Assertions.*;

import java.io.*;
import java.net.*;
import java.nio.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;

class AcceptanceTest {
  @TempDir Path dir;

  @Test
  void exclusiveDirectoryOwnership() throws Exception {
    try (var b = new Broker(dir, 0)) {
      assertThrows(IOException.class, () -> new Broker(dir, 0));
    }
    try (var b = new Broker(dir, 0)) {
      assertTrue(b.port() > 0);
    }
  }

  @Test
  void publishFetchRestart() throws Exception {
    try (var b = new Broker(dir, 0);
        var c = new TitanClient("127.0.0.1", b.port())) {
      assertEquals(1, c.version());
      c.createTopic("orders", 2);
      assertEquals(0, c.send("orders", 1, new byte[] {1}, new byte[] {2}));
      assertEquals(1, c.fetch("orders", 1, 0, 10).size());
      assertTrue(c.fetch("orders", 0, 0, 10).isEmpty());
      assertThrows(IOException.class, () -> c.createTopic("../escape", 1));
    }
    try (var b = new Broker(dir, 0);
        var c = new TitanClient("127.0.0.1", b.port())) {
      assertEquals(1, c.fetch("orders", 1, 0, 10).size());
      assertEquals(1, c.send("orders", 1, null, null));
      assertNull(c.fetch("orders", 1, 1, 1).getFirst().value());
    }
  }

  @Test
  void rotateRecoverTornTail() throws Exception {
    Path p = dir.resolve("log");
    try (var l = new PartitionLog(p, 80)) {
      for (int i = 0; i < 10; i++) assertEquals(i, l.append(null, new byte[20]));
    }
    Path tail;
    try (var s = Files.list(p)) {
      tail = s.sorted().toList().getLast();
    }
    Files.write(tail, new byte[] {0, 0}, StandardOpenOption.APPEND);
    try (var l = new PartitionLog(p, 80)) {
      assertEquals(10, l.endOffset());
      assertEquals(10, l.fetch(0, 100, 10000).size());
      assertEquals(10, l.append(null, new byte[] {1}));
    }
  }

  @Test
  void corruptionFailsClosed() throws Exception {
    try (var l = new PartitionLog(dir, 1000)) {
      l.append(null, new byte[] {5});
    }
    Path p = dir.resolve("00000000000000000000.log");
    byte[] b = Files.readAllBytes(p);
    b[b.length - 1] ^= 1;
    Files.write(p, b);
    assertThrows(IOException.class, () -> new PartitionLog(dir, 1000));
  }

  @Test
  void concurrentProducersHaveContiguousOffsets() throws Exception {
    try (var b = new Broker(dir, 0);
        var setup = new TitanClient("127.0.0.1", b.port());
        var pool = Executors.newFixedThreadPool(8)) {
      setup.createTopic("events", 1);
      List<Future<?>> jobs = new ArrayList<>();
      for (int i = 0; i < 8; i++)
        jobs.add(
            pool.submit(
                () -> {
                  try (var c = new TitanClient("127.0.0.1", b.port())) {
                    for (int j = 0; j < 20; j++) c.send("events", 0, null, new byte[] {1});
                  } catch (Exception e) {
                    throw new RuntimeException(e);
                  }
                }));
      for (var f : jobs) f.get(30, TimeUnit.SECONDS);
      var records = setup.fetch("events", 0, 0, 200);
      assertEquals(160, records.size());
      for (int i = 0; i < 160; i++) assertEquals(i, records.get(i).offset());
    }
  }

  @Test
  void fragmentedFramesAndMalformedSize() throws Exception {
    try (var b = new Broker(dir, 0);
        var s = new Socket("127.0.0.1", b.port())) {
      s.setSoTimeout(5000);
      ByteBuffer frame = Protocol.frame(Protocol.VERSIONS, 42, ByteBuffer.allocate(0));
      for (byte v : frame.array()) {
        s.getOutputStream().write(v);
        s.getOutputStream().flush();
      }
      DataInputStream in = new DataInputStream(s.getInputStream());
      int n = in.readInt();
      assertEquals(42, Protocol.decode(ByteBuffer.wrap(in.readNBytes(n))).correlation());
      s.getOutputStream().write(ByteBuffer.allocate(4).putInt(Integer.MAX_VALUE).array());
      assertEquals(-1, in.read());
    }
  }
}
