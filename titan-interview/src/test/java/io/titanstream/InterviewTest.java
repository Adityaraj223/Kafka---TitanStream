package io.titanstream;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;

import java.net.*;
import java.net.http.*;
import java.nio.*;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class InterviewTest {
  @TempDir Path temp;

  private HttpResponse<byte[]> post(
      HttpClient client, String url, String origin, String cookie, byte[] body) throws Exception {
    return client.send(
        HttpRequest.newBuilder(URI.create(url))
            .header("Origin", origin)
            .header("Cookie", cookie)
            .header("X-Titan-Lab", "1")
            .POST(HttpRequest.BodyPublishers.ofByteArray(body))
            .build(),
        HttpResponse.BodyHandlers.ofByteArray());
  }

  @Test
  void sameOriginSessionAndDurableRoundTrip() throws Exception {
    Path assets = Files.createDirectory(temp.resolve("assets")), dir = temp.resolve("data");
    Files.writeString(assets.resolve("index.html"), "playground");
    byte[] payload = "hello ✓".getBytes(UTF_8);
    try (var client = HttpClient.newHttpClient();
        var server = new InterviewServer(assets, dir, 0)) {
      String origin = server.origin(), url = origin + "/api/produce/2";
      var response =
          client.send(
              HttpRequest.newBuilder(URI.create(origin + "/")).build(),
              HttpResponse.BodyHandlers.ofString());
      assertEquals("playground", response.body());
      String cookie = response.headers().firstValue("Set-Cookie").orElseThrow().split(";")[0];
      byte[] request =
          ByteBuffer.allocate(2 + payload.length).putShort((short) 0).put(payload).array();
      assertEquals(403, post(client, url, origin, "invalid=1", request).statusCode());
      assertEquals(403, post(client, url, "http://other.invalid", cookie, request).statusCode());
      assertEquals(
          404, post(client, origin + "/api/produce/3", origin, cookie, request).statusCode());
      assertEquals(400, post(client, url, origin, cookie, new byte[2051]).statusCode());
      var produced = post(client, url, origin, cookie, request);
      assertEquals(200, produced.statusCode());
      ByteBuffer pair = ByteBuffer.wrap(produced.body());
      var q = frame(pair);
      var r = frame(pair);
      assertEquals(Protocol.PRODUCE, q.operation());
      assertEquals(q.correlation(), r.correlation());
      assertEquals(0, r.payload().getShort());
      assertEquals(0, r.payload().getLong());
      assertFalse(pair.hasRemaining());
    }
    try (var lab = new InterviewLab(dir)) {
      var bytes = ByteBuffer.wrap(lab.fetch(2));
      assertEquals(Protocol.FETCH, frame(bytes).operation());
      var reply = frame(bytes).payload();
      assertEquals(0, reply.getShort());
      assertEquals(1, reply.getLong());
      assertEquals(1, reply.getInt());
      assertEquals(0, reply.getLong());
      assertTrue(reply.getLong() > 0);
      assertNull(Protocol.bytes(reply));
      assertArrayEquals(payload, Protocol.bytes(reply));
      assertFalse(reply.hasRemaining());
    }
  }

  private Protocol.Frame frame(ByteBuffer bytes) {
    int n = bytes.getInt();
    var part = bytes.slice(bytes.position(), n);
    bytes.position(bytes.position() + n);
    return Protocol.decode(part);
  }
}
