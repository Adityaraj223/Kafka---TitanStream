package io.titanstream;

import static java.nio.charset.StandardCharsets.UTF_8;

import com.sun.net.httpserver.*;
import java.io.*;
import java.net.*;
import java.nio.ByteBuffer;
import java.nio.file.*;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.*;

public final class InterviewServer implements AutoCloseable {
  private final InterviewLab lab;
  private final HttpServer http;
  private final ExecutorService pool =
      new ThreadPoolExecutor(
          2,
          4,
          30,
          TimeUnit.SECONDS,
          new ArrayBlockingQueue<>(32),
          new ThreadPoolExecutor.AbortPolicy());
  private final Path root;
  private final String cookie;
  private final String host;

  InterviewServer(Path assets, Path storage, int port) throws IOException {
    root = assets.toRealPath();
    if (!Files.isRegularFile(root.resolve("index.html")))
      throw new IOException("Build the dashboard first.");
    byte[] nonce = new byte[32];
    new SecureRandom().nextBytes(nonce);
    cookie = "titan_lab_" + port + "=" + HexFormat.of().formatHex(nonce);
    lab = new InterviewLab(storage);
    try {
      http = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 32);
      host = "127.0.0.1:" + http.getAddress().getPort();
      http.createContext("/", this::handle);
      http.setExecutor(pool);
      http.start();
    } catch (IOException | RuntimeException e) {
      lab.close();
      throw e;
    }
  }

  String origin() {
    return "http://" + host;
  }

  private static void send(HttpExchange x, int status, String mime, byte[] data)
      throws IOException {
    x.getResponseHeaders().set("Content-Type", mime);
    x.sendResponseHeaders(status, data.length);
    x.getResponseBody().write(data);
  }

  private static void error(HttpExchange x, int status, String message) throws IOException {
    send(x, status, "text/plain; charset=utf-8", message.getBytes(UTF_8));
  }

  private void handle(HttpExchange x) throws IOException {
    try (x) {
      var headers = x.getResponseHeaders();
      headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "no-referrer");
      headers.set(
          "Content-Security-Policy",
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';"
              + " img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri"
              + " 'none'");
      if (!host.equals(x.getRequestHeaders().getFirst("Host"))) {
        error(x, 403, "Open the URL printed by the interview server.");
        return;
      }
      String path = x.getRequestURI().getPath();
      if (path.startsWith("/api/")) {
        api(x, path);
        return;
      }
      if (!x.getRequestMethod().equals("GET")) {
        error(x, 405, "GET only.");
        return;
      }
      if (path.equals("/")) path = "/index.html";
      Path file = root.resolve(path.substring(1)).normalize();
      if (!file.startsWith(root)
          || !Files.isRegularFile(file)
          || !file.toRealPath().startsWith(root)) {
        error(x, 404, "Not found.");
        return;
      }
      if (path.equals("/index.html"))
        headers.set("Set-Cookie", cookie + "; Path=/api; HttpOnly; SameSite=Strict");
      String mime =
          switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html" -> "text/html; charset=utf-8";
            case "js" -> "text/javascript; charset=utf-8";
            case "css" -> "text/css; charset=utf-8";
            case "woff2" -> "font/woff2";
            case "svg" -> "image/svg+xml";
            case "png" -> "image/png";
            case "ico" -> "image/x-icon";
            default -> "application/octet-stream";
          };
      send(x, 200, mime, Files.readAllBytes(file));
    }
  }

  private void api(HttpExchange x, String path) throws IOException {
    var h = x.getRequestHeaders();
    if (!"POST".equals(x.getRequestMethod())
        || !origin().equals(h.getFirst("Origin"))
        || !"1".equals(h.getFirst("X-Titan-Lab"))
        || !Arrays.asList(Objects.toString(h.getFirst("Cookie"), "").split("; *"))
            .contains(cookie)) {
      error(x, 403, "Reload the playground to restore your local session.");
      return;
    }
    if (!path.matches("/api/(fetch|produce)/[012]")) {
      error(x, 404, "Unknown operation.");
      return;
    }
    int partition = path.charAt(path.length() - 1) - '0';
    byte[] result;
    try {
      if (path.startsWith("/api/produce/")) {
        var body =
            ByteBuffer.wrap(
                x.getRequestBody().readNBytes(InterviewLab.MAX_KEY + InterviewLab.MAX_VALUE + 3));
        if (body.remaining() < 2) throw new IllegalArgumentException("Missing message.");
        int n = Short.toUnsignedInt(body.getShort());
        if (n > InterviewLab.MAX_KEY || n > body.remaining())
          throw new IllegalArgumentException("Invalid key.");
        byte[] key = new byte[n];
        body.get(key);
        byte[] value = new byte[body.remaining()];
        body.get(value);
        result = lab.produce(partition, key, value);
      } else result = lab.fetch(partition);
    } catch (IllegalArgumentException e) {
      error(x, 400, e.getMessage());
      return;
    } catch (IOException e) {
      System.err.println("Interview broker operation failed: " + e);
      error(x, 503, "The broker did not confirm this request. Refresh the log before retrying.");
      return;
    }
    send(x, 200, "application/octet-stream", result);
  }

  @Override
  public void close() throws IOException {
    http.stop(1);
    pool.shutdown();
    try {
      pool.awaitTermination(12, TimeUnit.SECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
    lab.close();
  }

  public static void main(String[] args) throws Exception {
    if (args.length == 2 && args[0].equals("--capture")) {
      InterviewLab.capture(Path.of(args[1]));
      return;
    }
    var server =
        new InterviewServer(
            Path.of("dashboard/out"),
            Path.of("data/interview"),
            args.length == 0 ? 4173 : Integer.parseInt(args[0]));
    Runtime.getRuntime()
        .addShutdownHook(
            new Thread(
                () -> {
                  try {
                    server.close();
                  } catch (IOException e) {
                    e.printStackTrace();
                  }
                }));
    System.out.println("TitanStream playground at " + server.origin() + "/");
  }
}
