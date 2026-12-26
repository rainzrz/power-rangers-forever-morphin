package com.rainzrz.forevermorphin;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/** The game updates itself: the site has a list of its files (atualizacao.txt, made by tools/make_update.py), the APK
 *  has the list of its own. Only the files that differ are downloaded, each one checked, and the new list takes the place of the
 *  old one when everything is here: an update is whole or it does not exist. A running game keeps the files it started with.
 *  List: "v <number that only grows> <how many files>", then "<git blob id> <size> <path>" per line. */
class Updater {
    interface Base { InputStream open(String path) throws IOException; } // the files inside the APK

    static final String LIST = "atualizacao.txt";
    private static class Item { String id; long size; }
    private static class Pack { long version; final Map<String, Item> files = new HashMap<>(); }

    private final Base base;
    private final File dir;
    private final String site;
    private Pack apk = new Pack();
    private volatile Pack now = apk;
    private volatile String status = "";

    Updater(Base base, File dir, String site) { this.base = base; this.dir = dir; this.site = site; load(); }

    /** The newest whole version on this device: the APK's or the downloaded one (an APK installed later wins). */
    final void load() {
        try (InputStream in = base.open(LIST)) { apk = read(in); } catch (IOException e) { apk = new Pack(); }
        Pack p = apk;
        try (InputStream in = new FileInputStream(new File(dir, LIST))) {
            Pack d = read(in);
            if (d.version > apk.version && missing(d).isEmpty()) p = d;
        } catch (IOException e) { /* never updated */ }
        now = p; status = "";
    }

    InputStream open(String path) throws IOException {
        Item i = now.files.get(path);
        return i == null || inApk(path, i) ? base.open(path) : new FileInputStream(new File(dir, i.id));
    }

    /** "" nothing to say, "0".."99" downloading, "ok" a new version waits for the game to start again. */
    String status() { return status; }

    /** Looks for a new version and downloads it. limit: the most bytes it may download (on mobile data). */
    synchronized void check(long limit) {
        if (apk.version == 0 || status.equals("ok")) return;
        try {
            if (!dir.isDirectory() && !dir.mkdirs()) return;
            File list = new File(dir, "lista.part");
            try (InputStream in = get(LIST, "t=" + System.currentTimeMillis()); OutputStream out = new FileOutputStream(list)) { copy(in, out, 8 << 20, null); }
            Pack p;
            try (InputStream in = new FileInputStream(list)) { p = read(in); }
            if (p.version <= now.version || !p.files.containsKey("index.html")) return;
            Map<String, String> need = missing(p); // id -> path
            long total = 0, got = 0;
            for (String path : need.values()) total += p.files.get(path).size;
            if (total > limit) return;
            for (Map.Entry<String, String> e : need.entrySet()) {
                status = String.valueOf(Math.min(99, got * 100 / Math.max(1, total)));
                Item i = p.files.get(e.getValue());
                download(e.getValue(), i);
                got += i.size;
            }
            Files.move(list.toPath(), new File(dir, LIST).toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            clean(p);
            status = "ok";
        } catch (IOException e) { /* no internet, or the site is changing: the next time (what was downloaded stays) */
        } finally { if (!status.equals("ok")) status = ""; }
    }

    private boolean inApk(String path, Item i) { Item a = apk.files.get(path); return a != null && a.id.equals(i.id); }

    private Map<String, String> missing(Pack p) {
        Map<String, String> m = new HashMap<>();
        for (Map.Entry<String, Item> e : p.files.entrySet())
            if (!inApk(e.getKey(), e.getValue()) && new File(dir, e.getValue().id).length() != e.getValue().size) m.put(e.getValue().id, e.getKey());
        return m;
    }

    private void download(String path, Item i) throws IOException {
        File part = new File(dir, i.id + ".part");
        MessageDigest sha;
        try { sha = MessageDigest.getInstance("SHA-1"); } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
        sha.update(("blob " + i.size + "\0").getBytes(StandardCharsets.US_ASCII)); // the id git gives to a file
        try (InputStream in = get(path, "v=" + i.id); OutputStream out = new FileOutputStream(part)) { copy(in, out, i.size, sha); }
        StringBuilder hex = new StringBuilder();
        for (byte b : sha.digest()) hex.append(String.format("%02x", b));
        if (!hex.toString().equals(i.id)) { part.delete(); throw new IOException("not the file of the list: " + path); }
        Files.move(part.toPath(), new File(dir, i.id).toPath(), StandardCopyOption.REPLACE_EXISTING);
    }

    /** Files of versions gone. The ones of the running game stay until the next update. */
    private void clean(Pack next) {
        Set<String> keep = new HashSet<>();
        keep.add(LIST);
        for (Item i : next.files.values()) keep.add(i.id);
        for (Item i : now.files.values()) keep.add(i.id);
        String[] names = dir.list();
        if (names != null) for (String n : names) if (!keep.contains(n)) new File(dir, n).delete();
    }

    private InputStream get(String path, String query) throws IOException {
        URL u;
        try { u = new URL(site + new URI(null, null, "/" + path, null).toASCIIString().substring(1) + "?" + query); }
        catch (java.net.URISyntaxException e) { throw new IOException(e); }
        HttpURLConnection c = (HttpURLConnection) u.openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setUseCaches(false);
        if (c.getResponseCode() != 200) { c.disconnect(); throw new IOException(c.getResponseCode() + " " + path); }
        return c.getInputStream();
    }

    private static void copy(InputStream in, OutputStream out, long max, MessageDigest sha) throws IOException {
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) >= 0; ) {
            if ((max -= n) < 0) throw new IOException("too big");
            out.write(b, 0, n);
            if (sha != null) sha.update(b, 0, n);
        }
    }

    private static Pack read(InputStream in) throws IOException {
        Pack p = new Pack();
        BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
        String l = r.readLine();
        if (l == null || !l.matches("v \\d{1,15} \\d{1,6}")) throw new IOException("not a list");
        p.version = Long.parseLong(l.split(" ")[1]);
        int count = Integer.parseInt(l.split(" ")[2]);
        while ((l = r.readLine()) != null) {
            String[] a = l.split(" ", 3);
            if (a.length < 3 || !a[0].matches("[0-9a-f]{40}") || !a[1].matches("\\d{1,12}")) throw new IOException("not a list");
            Item i = new Item(); i.id = a[0]; i.size = Long.parseLong(a[1]);
            p.files.put(a[2], i);
        }
        if (p.files.size() != count) throw new IOException("cut list");
        return p;
    }
}
