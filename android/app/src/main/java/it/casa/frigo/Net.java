package it.casa.frigo;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;

/**
 * Connessioni a Open Food Facts e all'archivio condiviso. Android fino al 7.0 non conosce la radice ISRG X1 (Let's Encrypt):
 * qui si accettano le autorità di sistema oppure quella radice, inclusa nell'app. Nome del sito e catena restano verificati.
 */
final class Net {
    private static SSLSocketFactory factory;

    private Net() { }

    private static X509TrustManager trust(KeyStore ks) throws GeneralSecurityException {
        TrustManagerFactory f = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        f.init(ks);
        for (TrustManager t : f.getTrustManagers()) if (t instanceof X509TrustManager) return (X509TrustManager) t;
        throw new GeneralSecurityException("nessun TrustManager");
    }

    private static synchronized SSLSocketFactory factory(Context c) throws GeneralSecurityException, IOException {
        if (factory != null) return factory;
        KeyStore ks = KeyStore.getInstance(KeyStore.getDefaultType());
        ks.load(null, null);
        try (InputStream in = c.getResources().openRawResource(R.raw.isrg_root_x1)) {
            ks.setCertificateEntry("isrg", CertificateFactory.getInstance("X.509").generateCertificate(in));
        }
        final X509TrustManager system = trust(null), extra = trust(ks);
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(null, new TrustManager[]{new X509TrustManager() {
            @Override public void checkClientTrusted(X509Certificate[] a, String b) throws CertificateException { system.checkClientTrusted(a, b); }
            @Override public void checkServerTrusted(X509Certificate[] a, String b) throws CertificateException {
                try { system.checkServerTrusted(a, b); } catch (CertificateException e) { extra.checkServerTrusted(a, b); }
            }
            @Override public X509Certificate[] getAcceptedIssuers() { return system.getAcceptedIssuers(); }
        }}, null);
        return factory = ctx.getSocketFactory();
    }

    static HttpsURLConnection open(Context c, String url) throws IOException {
        HttpsURLConnection h = (HttpsURLConnection) new URL(url).openConnection();
        try { h.setSSLSocketFactory(factory(c)); } catch (GeneralSecurityException e) { throw new IOException(e); }
        h.setConnectTimeout(8000);
        h.setReadTimeout(8000);
        h.setRequestProperty("User-Agent", "FrigoSmart/1.0 (Android)");
        return h;
    }

    static String text(HttpsURLConnection h) throws IOException {
        try (InputStream in = h.getResponseCode() >= 400 ? h.getErrorStream() : h.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; in != null && (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        }
    }
}
