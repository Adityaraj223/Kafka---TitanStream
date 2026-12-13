package io.titanstream;

import java.io.*;
import java.net.*;
import java.nio.*;
import java.util.*;
import java.util.function.BiConsumer;

public final class TitanClient implements AutoCloseable {
  private final Socket socket;
  private final DataInputStream in;
  private final OutputStream out;
  private int correlation;
  private final BiConsumer<byte[], byte[]> trace;

  public record Message(long offset, long timestamp, byte[] key, byte[] value) {}

  public TitanClient(String host, int port) throws IOException {
    this(host, port, null);
  }

  /**
   * Optional, opt-in wire capture. Both arrays include a length prefix and may contain user data.
   */
  public TitanClient(String host, int port, BiConsumer<byte[], byte[]> trace) throws IOException {
    this.trace = trace;
    socket = new Socket();
    socket.connect(new InetSocketAddress(host, port), 5000);
    socket.setSoTimeout(10000);
    in = new DataInputStream(socket.getInputStream());
    out = socket.getOutputStream();
  }

  private synchronized ByteBuffer request(byte op, ByteBuffer p) throws IOException {
    int id = ++correlation;
    ByteBuffer frame = Protocol.frame(op, id, p.flip());
    out.write(frame.array());
    out.flush();
    int n = in.readInt();
    if (n < 7 || n > Protocol.MAX) throw new IOException("invalid response length");
    byte[] bytes = in.readNBytes(n);
    if (bytes.length != n) throw new EOFException();
    var f = Protocol.decode(ByteBuffer.wrap(bytes));
    if (f.correlation() != id || f.operation() != op) throw new IOException("response mismatch");
    ByteBuffer b = f.payload();
    int status = Short.toUnsignedInt(b.getShort());
    if (status != 0) throw new IOException("broker error " + status + ": " + Protocol.string(b));
    if (trace != null)
      trace.accept(frame.array().clone(), ByteBuffer.allocate(n + 4).putInt(n).put(bytes).array());
    return b;
  }

  private ByteBuffer payload(String topic, int partition) {
    ByteBuffer b = ByteBuffer.allocate(Protocol.MAX - 7);
    Protocol.string(b, topic);
    return b.putInt(partition);
  }

  public short version() throws IOException {
    return request(Protocol.VERSIONS, ByteBuffer.allocate(0)).getShort();
  }

  public void createTopic(String name, int partitions) throws IOException {
    ByteBuffer b = ByteBuffer.allocate(256);
    Protocol.string(b, name);
    request(Protocol.CREATE, b.putInt(partitions));
  }

  public Map<String, Integer> topics() throws IOException {
    ByteBuffer b = request(Protocol.LIST, ByteBuffer.allocate(0));
    Map<String, Integer> result = new TreeMap<>();
    int n = b.getInt();
    for (int i = 0; i < n; i++) result.put(Protocol.string(b), b.getInt());
    return result;
  }

  public long send(String topic, int partition, byte[] key, byte[] value) throws IOException {
    ByteBuffer b = payload(topic, partition);
    Protocol.bytes(b, key);
    Protocol.bytes(b, value);
    return request(Protocol.PRODUCE, b).getLong();
  }

  public List<Message> fetch(String topic, int partition, long offset, int limit)
      throws IOException {
    ByteBuffer b = request(Protocol.FETCH, payload(topic, partition).putLong(offset).putInt(limit));
    b.getLong();
    int n = b.getInt();
    List<Message> result = new ArrayList<>();
    for (int i = 0; i < n; i++)
      result.add(new Message(b.getLong(), b.getLong(), Protocol.bytes(b), Protocol.bytes(b)));
    return result;
  }

  public void close() throws IOException {
    socket.close();
  }

  public static void main(String[] args) throws Exception {
    try (var c = new TitanClient("127.0.0.1", 9092)) {
      switch (args[0]) {
        case "create" -> c.createTopic(args[1], Integer.parseInt(args[2]));
        case "list" -> System.out.println(c.topics());
        case "produce" ->
            System.out.println(
                c.send(
                    args[1], 0, null, args[2].getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        case "consume" -> {
          for (var r : c.fetch(args[1], 0, Long.parseLong(args[2]), 100))
            System.out.println(
                r.offset()
                    + " "
                    + (r.value() == null
                        ? "<tombstone>"
                        : new String(r.value(), java.nio.charset.StandardCharsets.UTF_8)));
        }
        default -> throw new IllegalArgumentException("create|list|produce|consume");
      }
    }
  }
}
