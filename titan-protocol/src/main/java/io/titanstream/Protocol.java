package io.titanstream;

import java.nio.*;
import java.nio.charset.StandardCharsets;

public final class Protocol {
  public static final int MAX = 1048576;
  public static final short VERSION = 1;
  public static final byte VERSIONS = 0, CREATE = 1, PRODUCE = 2, FETCH = 3, LIST = 4;

  public record Frame(byte operation, int correlation, ByteBuffer payload) {}

  public static ByteBuffer frame(byte op, int id, ByteBuffer payload) {
    if (payload.remaining() > MAX - 7) throw new IllegalArgumentException("frame too large");
    return ByteBuffer.allocate(11 + payload.remaining())
        .putInt(7 + payload.remaining())
        .putShort(VERSION)
        .put(op)
        .putInt(id)
        .put(payload)
        .flip();
  }

  public static Frame decode(ByteBuffer b) {
    if (b.remaining() < 7 || b.getShort() != VERSION)
      throw new IllegalArgumentException("unsupported version or short frame");
    return new Frame(b.get(), b.getInt(), b.slice());
  }

  public static void string(ByteBuffer b, String s) {
    byte[] v = s.getBytes(StandardCharsets.UTF_8);
    if (v.length > 32767) throw new IllegalArgumentException("string too long");
    b.putShort((short) v.length).put(v);
  }

  public static String string(ByteBuffer b) {
    int n = Short.toUnsignedInt(b.getShort());
    if (n > b.remaining()) throw new IllegalArgumentException("invalid string");
    byte[] v = new byte[n];
    b.get(v);
    return new String(v, StandardCharsets.UTF_8);
  }

  public static void bytes(ByteBuffer b, byte[] v) {
    b.putInt(v == null ? -1 : v.length);
    if (v != null) b.put(v);
  }

  public static byte[] bytes(ByteBuffer b) {
    int n = b.getInt();
    if (n == -1) return null;
    if (n < 0 || n > b.remaining()) throw new IllegalArgumentException("invalid bytes");
    byte[] v = new byte[n];
    b.get(v);
    return v;
  }

  public static void end(ByteBuffer b) {
    if (b.hasRemaining()) throw new IllegalArgumentException("trailing bytes");
  }

  private Protocol() {}
}
