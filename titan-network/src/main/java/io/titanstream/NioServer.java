package io.titanstream;

import java.io.*;
import java.net.*;
import java.nio.*;
import java.nio.channels.*;
import java.util.*;
import java.util.concurrent.*;

public final class NioServer implements AutoCloseable {
  public interface Handler {
    ByteBuffer handle(Protocol.Frame request) throws Exception;
  }

  private final Selector selector;
  private final ServerSocketChannel server;
  private final ThreadPoolExecutor workers;
  private final Thread reactor;
  private final Handler handler;
  private volatile boolean running = true;

  private static final class Connection {
    final ByteBuffer header = ByteBuffer.allocate(4);
    ByteBuffer body, output;
    boolean busy;
    long touched = System.nanoTime();
  }

  public NioServer(int port, Handler handler) throws IOException {
    this.handler = handler;
    selector = Selector.open();
    server = ServerSocketChannel.open();
    server.bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), port));
    server.configureBlocking(false);
    server.register(selector, SelectionKey.OP_ACCEPT);
    workers =
        new ThreadPoolExecutor(
            2,
            4,
            30,
            TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(128),
            new ThreadPoolExecutor.AbortPolicy());
    reactor = Thread.ofPlatform().name("titan-reactor").start(this::loop);
  }

  public int port() throws IOException {
    return ((InetSocketAddress) server.getLocalAddress()).getPort();
  }

  private void closeKey(SelectionKey k) {
    k.cancel();
    try {
      k.channel().close();
    } catch (IOException ignored) {
    }
  }

  private void loop() {
    try {
      while (running) {
        selector.select(500);
        for (var it = selector.selectedKeys().iterator(); it.hasNext(); ) {
          SelectionKey k = it.next();
          it.remove();
          try {
            if (!k.isValid()) continue;
            if (k.isAcceptable()) {
              SocketChannel c = server.accept();
              if (c != null) {
                if (selector.keys().size() > 1024) c.close();
                else {
                  c.configureBlocking(false);
                  c.register(selector, SelectionKey.OP_READ, new Connection());
                }
              }
              continue;
            }
            SocketChannel c = (SocketChannel) k.channel();
            Connection s = (Connection) k.attachment();
            if (k.isReadable()) {
              ByteBuffer target = s.body == null ? s.header : s.body;
              int n = c.read(target);
              if (n < 0) {
                closeKey(k);
                continue;
              }
              if (n > 0) s.touched = System.nanoTime();
              if (!target.hasRemaining()) {
                if (s.body == null) {
                  s.header.flip();
                  int len = s.header.getInt();
                  if (len < 7 || len > Protocol.MAX) throw new IOException("bad frame size");
                  s.body = ByteBuffer.allocate(len);
                } else {
                  s.body.flip();
                  Protocol.Frame f = Protocol.decode(s.body);
                  s.busy = true;
                  k.interestOps(0);
                  try {
                    workers.execute(
                        () -> {
                          try {
                            s.output =
                                Protocol.frame(f.operation(), f.correlation(), handler.handle(f));
                            synchronized (k) {
                              if (k.isValid()) k.interestOps(SelectionKey.OP_WRITE);
                            }
                            selector.wakeup();
                          } catch (Exception e) {
                            closeKey(k);
                            selector.wakeup();
                          }
                        });
                  } catch (RejectedExecutionException e) {
                    closeKey(k);
                  }
                }
              }
            }
            if (k.isValid() && k.isWritable()) {
              c.write(s.output);
              if (!s.output.hasRemaining()) {
                s.output = null;
                s.body = null;
                s.header.clear();
                s.busy = false;
                s.touched = System.nanoTime();
                k.interestOps(SelectionKey.OP_READ);
              }
            }
          } catch (Exception e) {
            closeKey(k);
          }
        }
        for (SelectionKey k : selector.keys())
          if (k.attachment() instanceof Connection s
              && System.nanoTime() - s.touched > TimeUnit.SECONDS.toNanos(30)) closeKey(k);
      }
    } catch (IOException e) {
      if (running) System.err.println("reactor failed: " + e);
    } finally {
      for (SelectionKey k : selector.keys()) closeKey(k);
    }
  }

  public void close() throws IOException {
    running = false;
    selector.wakeup();
    try {
      reactor.join();
      workers.shutdown();
      if (!workers.awaitTermination(30, TimeUnit.SECONDS)) workers.shutdownNow();
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
    server.close();
    selector.close();
  }
}
