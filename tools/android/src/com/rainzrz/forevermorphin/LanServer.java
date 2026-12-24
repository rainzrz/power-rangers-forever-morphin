package com.rainzrz.forevermorphin;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.LinkedBlockingQueue;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** LAN play, the phone side: the same room server as tools/lan.js (the protocol is described there; keep them equal).
 *  It also gives the game itself to browsers of the network, and /lan?to=ip:port joins this phone's page to the room of
 *  another device. */
class LanServer {
    interface Files { InputStream open(String path) throws IOException; String type(String path); }

    private static final String ASK = "forever-morphin?", CRLF = "\r\n";
    private static final int UDP = 8081, MAX = 6, ROOM_MS = 90000, PLAY_MS = 25000;
    private final Files files;
    private final String name;
    private ServerSocket server;
    private DatagramSocket udp;
    private volatile boolean closed;
    private Room room; // guarded by this

    private static class Room { String ver; boolean running; final List<Peer> peers = new ArrayList<>(); } // peers[0] made it

    /** A player: what is sent to it waits in a queue, so a slow phone does not hold the others. */
    private static class Peer {
        final Socket sock; final LinkedBlockingQueue<byte[]> out = new LinkedBlockingQueue<>(4000);
        int id = -1; String name = ""; volatile long seen = System.currentTimeMillis();
        Peer(Socket s) { sock = s; }
        void send(int op, byte[] b) {
            byte[] f; int o = 2;
            if (b.length < 126) { f = new byte[2 + b.length]; f[1] = (byte) b.length; }
            else { f = new byte[4 + b.length]; f[1] = 126; f[2] = (byte) (b.length >> 8); f[3] = (byte) b.length; o = 4; }
            f[0] = (byte) (0x80 | op);
            System.arraycopy(b, 0, f, o, b.length);
            if (!out.offer(f)) shut(sock);
        }
        void send(String s) { send(1, s.getBytes(StandardCharsets.UTF_8)); }
    }

    LanServer(Files files, String name) { this.files = files; this.name = name; }

    /** The port it listens on, 0 if it could not start. */
    synchronized int start() {
        if (server != null) return server.getLocalPort();
        for (int p = 8080; p < 8090 && server == null; p++) {
            if (p == UDP) continue;
            try { server = new ServerSocket(p); } catch (IOException e) { /* taken: the next one */ }
        }
        if (server == null) return 0;
        final ServerSocket s = server;
        run(() -> { while (!closed) { Socket c = s.accept(); run(() -> client(c)); } });
        run(this::answer);
        run(() -> { while (!closed) { Thread.sleep(1000); expire(); } });
        return s.getLocalPort();
    }
    synchronized void stop() {
        closed = true;
        try { if (server != null) server.close(); } catch (IOException e) { /* closing */ }
        if (udp != null) udp.close();
        if (room != null) for (Peer p : room.peers) shut(p.sock);
    }

    private interface Job { void run() throws Exception; }
    private static void run(Job j) {
        Thread t = new Thread(() -> { try { j.run(); } catch (Exception e) { /* the other side is gone */ } });
        t.setDaemon(true); t.start();
    }
    private static void shut(Socket s) { try { s.close(); } catch (IOException e) { /* closed */ } }

    // ---------- a connection: a page of the game, a player, or this phone going to another device ----------
    private void client(Socket s) throws Exception {
        try {
            s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            ByteArrayOutputStream head = new ByteArrayOutputStream();
            for (int c, end = 0; end < 4 && (c = in.read()) >= 0; ) {
                head.write(c);
                end = c == (end % 2 == 0 ? '\r' : '\n') ? end + 1 : c == '\r' ? 1 : 0;
                if (head.size() > 16384) return;
            }
            String text = head.toString("UTF-8");
            String[] lines = text.split(CRLF), first = lines[0].split(" ");
            if (first.length < 2) return;
            Map<String, String> h = new LinkedHashMap<>();
            for (int i = 1; i < lines.length; i++) { int k = lines[i].indexOf(':'); if (k > 0) h.put(lines[i].substring(0, k).trim().toLowerCase(), lines[i].substring(k + 1).trim()); }
            boolean here = s.getInetAddress().isLoopbackAddress();
            if (first[1].startsWith("/lan?to=")) { if (here) tunnel(s, in, first[1].substring(8), text); return; }
            String key = h.get("sec-websocket-key");
            if (first[1].equals("/lan") && key != null) { player(s, in, key); return; }
            page(s, first[1].split("\\?")[0], h.get("range"));
        } finally { shut(s); }
    }

    private void tunnel(Socket s, InputStream in, String to, String head) throws Exception {
        String[] a = URLDecoder.decode(to, "UTF-8").split(":");
        try (Socket far = new Socket()) {
            far.connect(new InetSocketAddress(a[0], a.length > 1 ? Integer.parseInt(a[1]) : 8080), 5000);
            far.setTcpNoDelay(true);
            far.getOutputStream().write(head.replaceFirst("/lan\\?to=\\S+", "/lan").getBytes(StandardCharsets.UTF_8));
            run(() -> { try { pipe(far.getInputStream(), s.getOutputStream()); } finally { shut(s); shut(far); } });
            pipe(in, far.getOutputStream());
        }
    }
    private static void pipe(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) >= 0; ) { out.write(b, 0, n); out.flush(); }
    }

    private void page(Socket s, String path, String range) throws Exception {
        OutputStream out = s.getOutputStream();
        path = URLDecoder.decode(path.replace("+", "%2B"), "UTF-8");
        if (path.equals("/")) path = "/index.html";
        String no = "HTTP/1.1 404 Not Found" + CRLF + "Content-Length: 0" + CRLF + "Connection: close" + CRLF + CRLF;
        if (path.equals("/lan/info") || path.equals("/lan/find")) {
            JSONArray L = path.endsWith("find") ? find() : null;
            byte[] b = (L != null ? L.toString() : new JSONObject().put("name", "CONVIDADO").put("ip", ip()).put("port", server.getLocalPort()).toString()).getBytes(StandardCharsets.UTF_8);
            out.write(("HTTP/1.1 200 OK" + CRLF + "Content-Type: application/json" + CRLF + "Cache-Control: no-store" + CRLF + "Content-Length: " + b.length + CRLF + "Connection: close" + CRLF + CRLF).getBytes());
            out.write(b); return;
        }
        if (path.contains("..")) { out.write(no.getBytes()); return; }
        long size = 0; // counted first: the compressed files do not say their size
        byte[] b = new byte[65536];
        try (InputStream f = files.open(path)) { for (int n; (n = f.read(b)) >= 0; ) size += n; } catch (IOException e) { out.write(no.getBytes()); return; }
        long from = 0, to = size - 1;
        boolean part = range != null && range.matches("bytes=\\d+-\\d*");
        if (part) {
            String[] r = range.substring(6).split("-");
            from = Long.parseLong(r[0]); if (r.length > 1) to = Math.min(to, Long.parseLong(r[1]));
            if (from > to) { out.write(("HTTP/1.1 416 Range Not Satisfiable" + CRLF + "Content-Range: bytes */" + size + CRLF + "Content-Length: 0" + CRLF + "Connection: close" + CRLF + CRLF).getBytes()); return; }
        }
        String type = files.type(path);
        out.write(("HTTP/1.1 " + (part ? "206 Partial Content" + CRLF + "Content-Range: bytes " + from + "-" + to + "/" + size : "200 OK") + CRLF + "Content-Type: " + type + (type.startsWith("text/") ? "; charset=utf-8" : "")
            + CRLF + "Accept-Ranges: bytes" + CRLF + "Cache-Control: no-cache" + CRLF + "Content-Length: " + (to - from + 1) + CRLF + "Connection: close" + CRLF + CRLF).getBytes());
        try (InputStream f = files.open(path)) {
            for (long left = from; left > 0; ) { int n = f.read(b, 0, (int) Math.min(b.length, left)); if (n < 0) return; left -= n; }
            for (long left = to - from + 1; left > 0; ) { int n = f.read(b, 0, (int) Math.min(b.length, left)); if (n < 0) return; out.write(b, 0, n); left -= n; }
        }
        out.flush();
    }

    // ---------- players ----------
    private void player(Socket s, InputStream raw, String key) throws Exception {
        byte[] sha = MessageDigest.getInstance("SHA-1").digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes());
        OutputStream out = s.getOutputStream();
        out.write(("HTTP/1.1 101 Switching Protocols" + CRLF + "Upgrade: websocket" + CRLF + "Connection: Upgrade" + CRLF + "Sec-WebSocket-Accept: "
            + android.util.Base64.encodeToString(sha, android.util.Base64.NO_WRAP) + CRLF + CRLF).getBytes());
        final Peer me = new Peer(s);
        run(() -> { try { while (!s.isClosed()) { byte[] f = me.out.take(); out.write(f); if ((f[0] & 15) == 8) shut(s); } } finally { shut(s); } });
        try {
            DataInputStream in = new DataInputStream(raw);
            byte[] mask = new byte[4];
            while (true) {
                int op = in.readUnsignedByte() & 15, n = in.readUnsignedByte();
                boolean masked = (n & 128) != 0; n &= 127;
                if (n == 126) n = in.readUnsignedShort();
                if (n == 127 || n > 16384 || !masked) return; // nothing of ours is that big
                in.readFully(mask);
                byte[] b = new byte[n]; in.readFully(b);
                for (int i = 0; i < n; i++) b[i] ^= mask[i & 3];
                if (op == 1) message(me, new String(b, StandardCharsets.UTF_8));
                else if (op == 8) { me.send(8, b); return; }
                else if (op == 9) me.send(10, b);
            }
        } finally { gone(me); shut(s); }
    }
    private void all(String s, Peer but) { for (Peer p : room.peers) if (p != but) p.send(s); }
    private void list() throws JSONException {
        JSONArray L = new JSONArray();
        for (Peer p : room.peers) L.put(new JSONArray().put(p.id).put(p.name));
        all(new JSONObject().put("k", "peers").put("list", L).toString(), null);
    }
    private synchronized void message(Peer me, String text) throws JSONException {
        boolean in = room != null && room.peers.contains(me);
        me.seen = System.currentTimeMillis();
        if (text.startsWith("P")) { me.send(text); return; }
        if (text.startsWith("F")) { if (in) all(text, me); return; }
        JSONObject m = new JSONObject(text);
        String k = m.optString("k");
        if (k.equals("hello") && !in) {
            boolean host = m.optBoolean("host");
            String why = host ? (room != null ? "busy" : "") : room == null ? "none" : room.running ? "running" : !room.ver.equals(m.optString("ver")) ? "version" : room.peers.size() >= MAX ? "full" : "";
            if (!why.isEmpty()) { me.send(new JSONObject().put("k", "err").put("why", why).toString()); return; }
            if (host) { room = new Room(); room.ver = m.optString("ver"); }
            int id = 0;
            for (boolean used = true; used; ) { used = false; for (Peer p : room.peers) if (p.id == id) { used = true; id++; break; } }
            String n = m.optString("name", "CONVIDADO");
            me.id = id; me.name = n.substring(0, Math.min(20, n.length()));
            room.peers.add(me);
            me.send(new JSONObject().put("k", "welcome").put("id", id).toString());
            list();
            return;
        }
        if (!in || me != room.peers.get(0)) return; // the rest is for who made the room
        if (k.equals("opt")) all(text, me);
        else if (k.equals("start")) {
            room.running = true;
            JSONArray ids = new JSONArray();
            for (Peer p : room.peers) { p.seen = System.currentTimeMillis(); ids.put(p.id); }
            all(new JSONObject().put("k", "go").put("ids", ids).put("d", m.getJSONObject("d")).toString(), null);
        } else if (k.equals("end")) { room.running = false; list(); }
    }
    private synchronized void gone(Peer me) throws JSONException {
        int i = room == null ? -1 : room.peers.indexOf(me);
        if (i < 0) return;
        if (i == 0) { Room r = room; room = null; for (Peer p : r.peers) shut(p.sock); return; }
        room.peers.remove(i);
        if (room.running) all(new JSONObject().put("k", "left").put("id", me.id).toString(), null);
        list();
    }
    private synchronized void expire() { // a phone that switched off or walked away never says goodbye
        if (room == null) return;
        long now = System.currentTimeMillis();
        for (Peer p : room.peers) if (now - p.seen > (room.running ? PLAY_MS : ROOM_MS)) shut(p.sock);
    }

    // ---------- finding rooms ----------
    private void answer() throws Exception {
        DatagramSocket u = new DatagramSocket(null);
        u.setReuseAddress(true); u.bind(new InetSocketAddress(UDP));
        udp = u;
        byte[] b = new byte[256];
        while (!closed) {
            DatagramPacket p = new DatagramPacket(b, b.length);
            u.receive(p);
            if (!new String(b, 0, p.getLength(), StandardCharsets.UTF_8).equals(ASK)) continue;
            byte[] r = null;
            synchronized (this) { if (room != null && !room.running) r = new JSONObject().put("name", room.peers.get(0).name).put("port", server.getLocalPort()).put("players", room.peers.size()).toString().getBytes(StandardCharsets.UTF_8); }
            if (r != null) u.send(new DatagramPacket(r, r.length, p.getSocketAddress()));
        }
    }
    private static List<InterfaceAddress> nets() throws IOException {
        List<InterfaceAddress> L = new ArrayList<>();
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) if (n.isUp() && !n.isLoopback())
            for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getAddress() instanceof Inet4Address) L.add(a);
        return L;
    }
    JSONArray find() {
        Map<String, JSONObject> found = new LinkedHashMap<>();
        try (DatagramSocket s = new DatagramSocket()) {
            s.setBroadcast(true); s.setSoTimeout(100);
            // the broadcast address and also each address of the network one by one: some routers do not pass a broadcast on
            Set<String> to = new LinkedHashSet<>();
            to.add("255.255.255.255");
            for (InterfaceAddress a : nets()) {
                if (!a.getAddress().isSiteLocalAddress()) continue; // not the mobile network
                String ip = a.getAddress().getHostAddress(), net = ip.substring(0, ip.lastIndexOf('.') + 1);
                for (int i = 1; i < 256; i++) to.add(net + i);
            }
            byte[] ask = ASK.getBytes(), b = new byte[512];
            for (String t : to) try { s.send(new DatagramPacket(ask, ask.length, InetAddress.getByName(t), UDP)); } catch (IOException e) { /* that one cannot be reached */ }
            for (long end = System.currentTimeMillis() + 900; System.currentTimeMillis() < end; ) {
                DatagramPacket p = new DatagramPacket(b, b.length);
                try { s.receive(p); } catch (IOException e) { continue; }
                try {
                    JSONObject o = new JSONObject(new String(b, 0, p.getLength(), StandardCharsets.UTF_8));
                    o.put("ip", p.getAddress().getHostAddress());
                    found.put(o.getString("name") + o.getInt("port"), o);
                } catch (JSONException e) { /* not ours */ }
            }
        } catch (IOException e) { /* no network */ }
        return new JSONArray(found.values());
    }
    /** The address of this phone on the Wi-Fi (or on the hotspot it gives), "" without a network. */
    static String ip() {
        String other = "";
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (n.getName().matches("(wlan|ap|swlan|eth).*")) return a.getHostAddress();
                    other = a.getHostAddress();
                }
            }
        } catch (IOException e) { /* no network */ }
        return other;
    }
    JSONObject info() throws JSONException { return new JSONObject().put("name", name).put("ip", ip()).put("port", start()); }
}
