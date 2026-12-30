package it.casa.frigo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

import javax.net.ssl.HttpsURLConnection;

/** Guscio: mostra le schermate web incluse e offre fotocamera e notifiche. */
public class MainActivity extends ComponentActivity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    /** Gli stessi servizi elencati in app/js/foto.js e nella CSP di app/index.html. */
    private static final String PHOTOS = "images\\.open(food|beauty|products|petfood)facts\\.org|(upload|thumb)\\.wikimedia\\.org";
    private static final String LOOKUP = "https://(world\\.open(food|beauty|products|petfood)facts\\.org/(api|cgi)/|search\\.openfoodfacts\\.org/search\\?).*";
    private static final int SCAN = 1;
    private WebView web;
    private boolean ready;
    private String pending;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        setContentView(web);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                // Foto dei prodotti: sui vecchi Android passano dalla nostra connessione (vedi Net).
                if (Build.VERSION.SDK_INT < 26 && r.getUrl().getHost() != null && r.getUrl().getHost().matches(PHOTOS)) {
                    try { return new WebResourceResponse("image/jpeg", null, Net.open(MainActivity.this, r.getUrl().toString()).getInputStream()); }
                    catch (IOException e) { return new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(new byte[0])); }
                }
                return loader.shouldInterceptRequest(r.getUrl());
            }

            // Nessuna pagina esterna: il ponte Android resta solo per le nostre schermate.
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return !url.startsWith("https://" + HOST + "/");
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                ready = true;
                if (pending != null) { v.evaluateJavascript(pending, null); pending = null; }
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("https://" + HOST + "/index.html");

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript("!!(window.onBack && window.onBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
            }
        });
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 0);
        AlertReceiver.schedule(this);
    }

    private void js(String code) {
        if (ready) web.evaluateJavascript(code, null); else pending = code;
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != SCAN || result != RESULT_OK || data == null) return;
        String mode = data.getStringExtra(ScanActivity.MODE);
        js("window." + (ScanActivity.DATE.equals(mode) ? "onDateText" : ScanActivity.QR.equals(mode) ? "onLink" : "onBarcode") + "(" + JSONObject.quote(data.getStringExtra(ScanActivity.VALUE)) + ")");
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private void scan(String mode) {
        runOnUiThread(() -> startActivityForResult(new Intent(this, ScanActivity.class).putExtra(ScanActivity.MODE, mode), SCAN));
    }

    private class Bridge {
        @JavascriptInterface public void scanBarcode() { scan(""); }
        @JavascriptInterface public void scanDate() { scan(ScanActivity.DATE); }
        @JavascriptInterface public void scanLink() { scan(ScanActivity.QR); }
        @JavascriptInterface public void share(String url) {
            runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url), "Manda il link")));
        }
        /** Sincronizzazione: risponde con window.onRpc(id, stato, testo). I dati arrivano già cifrati dalle schermate. */
        @JavascriptInterface public void rpc(int id, String url, String key, String body) {
            if (!url.startsWith("https://voegoxlicsodsnzipdsz.supabase.co/rest/v1/rpc/")) return;
            new Thread(() -> {
                int status = 0;
                String text = "";
                try {
                    HttpsURLConnection h = Net.open(MainActivity.this, url);
                    h.setRequestMethod("POST");
                    h.setRequestProperty("apikey", key);
                    h.setRequestProperty("Content-Type", "application/json");
                    h.setDoOutput(true);
                    try (OutputStream out = h.getOutputStream()) { out.write(body.getBytes("UTF-8")); }
                    text = Net.text(h);
                    status = h.getResponseCode();
                } catch (IOException e) { android.util.Log.w("Frigo", "sincronizzazione fallita", e); }
                final String call = "window.onRpc(" + id + "," + status + "," + JSONObject.quote(text) + ")";
                runOnUiThread(() -> { if (!isDestroyed()) js(call); });
            }).start();
        }
        /** Risponde con window.onLookup(url, stato, testo); stato 0 = rete assente. */
        @JavascriptInterface public void lookup(String url) {
            if (!url.matches(LOOKUP)) return;
            new Thread(() -> {
                int status = 0;
                String body = "";
                try {
                    HttpsURLConnection h = Net.open(MainActivity.this, url);
                    body = Net.text(h);
                    status = h.getResponseCode();
                } catch (IOException e) { android.util.Log.w("Frigo", "ricerca fallita", e); }
                final String call = "window.onLookup(" + JSONObject.quote(url) + "," + status + "," + JSONObject.quote(body) + ")";
                runOnUiThread(() -> { if (!isDestroyed()) js(call); });
            }).start();
        }
        /** Dati dell'app: scritti subito su disco, perché la WebView salva in ritardo e un tablet può spegnersi. */
        @JavascriptInterface public synchronized boolean save(String json) {
            AtomicFile f = data();
            FileOutputStream out = null;
            try {
                out = f.startWrite();
                out.write(json.getBytes("UTF-8"));
                f.finishWrite(out);
                return true;
            } catch (IOException e) {
                if (out != null) f.failWrite(out);
                return false;
            }
        }
        @JavascriptInterface public synchronized String load() {
            try { return new String(data().readFully(), "UTF-8"); } catch (IOException e) { return ""; }
        }
        private AtomicFile data() { return new AtomicFile(new File(getFilesDir(), "frigo.json")); }
        @JavascriptInterface public void setAlerts(String json) { AlertReceiver.store(MainActivity.this, json); }
    }
}
