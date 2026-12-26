package com.rainzrz.forevermorphin;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONException;

/** The game in a full screen WebView. Its files are served from the APK (assets/www) on a made up https address, so
 *  the saves (localStorage) have a stable origin. The network is used for LAN play (LanServer), once its screen is opened, and
 *  to look for a new version of the game when the app opens (Updater). */
public class MainActivity extends Activity {
    private static final String HOST = "game.localhost", HOME = "https://" + HOST + "/index.html", SITE = "https://rainzrz.github.io/power-rangers-forever-morphin/";
    private static final long MOBILE_MAX = 20 << 20; // on mobile data only small updates; the big ones wait for Wi-Fi
    private WebView web;
    private LanServer lan;
    private Updater updater;
    private WifiManager.MulticastLock lock;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) { // draw beside the camera hole too
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        boolean debug = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(debug);
        updater = new Updater(p -> getAssets().open("www/" + p), new File(getNoBackupFilesDir(), "jogo"), SITE);
        look();
        open(debug && getIntent().getStringExtra("q") != null ? "?" + getIntent().getStringExtra("q") : ""); // test hooks of the game
    }

    /** Looks for a new version, without holding the game. */
    private void look() {
        Thread t = new Thread(() -> {
            ConnectivityManager c = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            updater.check(c == null || c.isActiveNetworkMetered() ? MOBILE_MAX : Long.MAX_VALUE);
        });
        t.setDaemon(true); t.start();
    }

    private void open(String query) {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7, 3, 14));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100); // the font size of the phone must not change the buttons
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW); // the page is "https", the LAN rooms are not
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Lan(), "AndroidLan");
        web.addJavascriptInterface(new App(), "AndroidApp");
        setContentView(web);
        web.requestFocus();
        web.loadUrl(HOME + query);
    }

    /** window.AndroidApp (js/title.js): the notice of a new version. */
    private class App {
        @JavascriptInterface public String update() { return updater.status(); }
        @JavascriptInterface public void restart() {
            runOnUiThread(() -> { if (web == null) return; WebView old = web; updater.load(); open(""); old.destroy(); });
        }
    }

    /** window.AndroidLan (js/net.js). */
    private class Lan {
        @JavascriptInterface public String start() {
            synchronized (MainActivity.this) {
                if (lan == null) {
                    lan = new LanServer(new LanServer.Files() {
                        @Override public InputStream open(String path) throws IOException { return updater.open(path.substring(1)); }
                        @Override public String type(String path) { return mime(path); }
                    }, Build.MODEL);
                    WifiManager w = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                    if (w != null) { lock = w.createMulticastLock("lan"); lock.acquire(); } // or the phone ignores who is looking for rooms
                }
            }
            try { return lan.info().toString(); } catch (JSONException e) { return "{\"port\":0}"; }
        }
        @JavascriptInterface public void find(String key) {
            if (lan == null || !key.matches("\\w+")) return;
            new Thread(() -> {
                String list = lan.find().toString();
                runOnUiThread(() -> { if (web != null) web.evaluateJavascript("lanFound('" + key + "'," + list + ")", null); });
            }).start();
        }
    }

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            try { return serve(u.getPath()); }
            catch (IOException e) { Log.w("ForeverMorphin", "missing " + u.getPath()); return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0])); }
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // out of memory: start again instead of closing
            if (v == web) { web.destroy(); open(""); }
            return true;
        }
    }

    /** One file of the game. Range headers are not answered (each WebView version treats them its own way): js/audio.js
     *  loads each song whole. */
    private WebResourceResponse serve(String path) throws IOException {
        String type = mime(path);
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache");
        return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, 200, "OK", h, updater.open(path.substring(1)));
    }

    private static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "json": return "application/json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "webp": return "image/webp";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": return "audio/mp4";
            default: return "application/octet-stream";
        }
    }

    /** The back button (or gesture) of the phone is the Esc of the game: pauses, and goes back in the menus. */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);
        boolean pad = (e.getSource() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD; // B of a controller: the game reads it already
        if (!pad && e.getAction() == KeyEvent.ACTION_UP)
            web.evaluateJavascript("(()=>{const f=t=>window.dispatchEvent(new KeyboardEvent(t,{code:'Escape',key:'Escape',bubbles:true,cancelable:true}));f('keydown');setTimeout(()=>f('keyup'),80)})()", null);
        return true;
    }

    @Override public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() {
        if (lan != null) lan.stop();
        if (lock != null && lock.isHeld()) lock.release();
        web.destroy(); web = null;
        super.onDestroy();
    }
}
