package io.titanstream;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.util.*;

/**
 * Uses an isolated broker directory and the native client, with no administrative operations over
 * HTTP.
 */
final class InterviewLab implements AutoCloseable {
  static final String TOPIC = "orders";
  static final int PARTITIONS = 3;
  static final int MAX_RECORDS = 256;
  static final int MAX_VALUE = 2048;
  static final int MAX_KEY = 128;
  private final Broker broker;
  private final String host = InetAddress.getLoopbackAddress().getHostAddress();

  InterviewLab(Path dir) throws IOException {
    broker = new Broker(dir, 0);
    try (var client = new TitanClient(host, broker.port())) {
      Integer count = client.topics().get(TOPIC);
      if (count == null) client.createTopic(TOPIC, PARTITIONS);
      else if (count != PARTITIONS)
        throw new IOException("Expected a three-partition interview topic");
    } catch (IOException e) {
      broker.close();
      throw e;
    }
  }

  private TitanClient traced(ByteArrayOutputStream target) throws IOException {
    return new TitanClient(
        host,
        broker.port(),
        (request, response) -> {
          target.writeBytes(request);
          target.writeBytes(response);
        });
  }

  synchronized byte[] produce(int partition, byte[] key, byte[] value) throws IOException {
    if (partition < 0
        || partition >= PARTITIONS
        || key.length > MAX_KEY
        || value.length == 0
        || value.length > MAX_VALUE)
      throw new IllegalArgumentException("Check the partition and message size.");
    var pair = new ByteArrayOutputStream();
    try (var client = traced(pair)) {
      if (!client.fetch(TOPIC, partition, MAX_RECORDS - 1, 1).isEmpty())
        throw new IllegalArgumentException("This lab partition is full. Select another partition.");
      pair.reset();
      client.send(TOPIC, partition, key.length == 0 ? null : key, value);
    }
    return pair.toByteArray();
  }

  byte[] fetch(int partition) throws IOException {
    if (partition < 0 || partition >= PARTITIONS)
      throw new IllegalArgumentException("Invalid partition.");
    var pair = new ByteArrayOutputStream();
    try (var client = traced(pair)) {
      client.fetch(TOPIC, partition, 0, MAX_RECORDS);
    }
    return pair.toByteArray();
  }

  @Override
  public void close() throws IOException {
    broker.close();
  }

  // Capture only the user-supplied order example in a new temporary directory.
  // The recording is independent of local interview data, and includes the exact TCP frames.
  static void capture(Path output) throws IOException {
    Path temp = Files.createTempDirectory("titan-capture-");
    var frames = new ByteArrayOutputStream();
    try {
      try (var lab = new InterviewLab(temp)) {
        for (int p = 0; p < PARTITIONS; p++) {
          frames.writeBytes(lab.fetch(p));
          for (int i = 0; i < 3; i++) {
            frames.writeBytes(
                lab.produce(p, "order-101".getBytes(UTF_8), "{\"amount\":4999}".getBytes(UTF_8)));
            frames.writeBytes(lab.fetch(p));
          }
        }
      }
      try (var restarted = new InterviewLab(temp)) {
        for (int p = 0; p < PARTITIONS; p++) frames.writeBytes(restarted.fetch(p));
      }
      Files.createDirectories(output);
      Files.write(output.resolve("orders.bin"), frames.toByteArray());
    } finally {
      try (var paths = Files.walk(temp)) {
        for (var p : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
      }
    }
  }
}
