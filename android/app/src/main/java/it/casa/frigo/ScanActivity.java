package it.casa.frigo;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.ComponentActivity;
import androidx.annotation.OptIn;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ExperimentalGetImage;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import android.util.Size;

/** Inquadra un codice a barre o il QR di collegamento (automatici) o la data stampata (con il pulsante Leggi). */
public class ScanActivity extends ComponentActivity {
    static final String MODE = "mode", DATE = "date", QR = "qr", VALUE = "value";
    private boolean date, qr, front, readNow, done, torch;
    private String last = "";
    private PreviewView preview;
    private TextView hint;
    private Button light, flip;
    private ProcessCameraProvider provider;
    private Camera camera;
    private SharedPreferences prefs;
    private BarcodeScanner barcodes;
    private TextRecognizer texts;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        date = DATE.equals(getIntent().getStringExtra(MODE));
        qr = QR.equals(getIntent().getStringExtra(MODE));
        prefs = getSharedPreferences("frigo", MODE_PRIVATE);
        front = prefs.getBoolean("front", false);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        preview = new PreviewView(this);
        preview.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        root.addView(preview);
        hint = new TextView(this);
        hint.setTextColor(Color.WHITE);
        hint.setTextSize(22);
        hint.setGravity(Gravity.CENTER);
        hint.setBackgroundColor(0xCC12323F);
        int p = dp(16);
        hint.setPadding(p, p, p, p);
        hint.setText(date ? "Inquadra da vicino la data stampata, poi tocca Leggi" : qr ? "Inquadra il QR sull'altro dispositivo" : "Inquadra il codice a barre");
        root.addView(hint, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER);
        bar.setPadding(p, p, p, p);
        if (date) bar.addView(button("Leggi", v -> { readNow = true; hint.setText("Leggo la data…"); }));
        flip = button("Cambia fotocamera", v -> { front = !front; prefs.edit().putBoolean("front", front).apply(); bind(); });
        light = button("Luce", v -> { if (camera != null) { torch = !torch; camera.getCameraControl().enableTorch(torch); } });
        bar.addView(flip);
        bar.addView(light);
        bar.addView(button("Annulla", v -> finish()));
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        setContentView(root);

        if (date) texts = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        else if (qr) barcodes = BarcodeScanning.getClient(new BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build());
        else barcodes = BarcodeScanning.getClient(new BarcodeScannerOptions.Builder().setBarcodeFormats(
                Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A).build());
        if (checkSelf()) start();
        else if (android.os.Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{Manifest.permission.CAMERA}, 0);
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private Button button(String label, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(18);
        b.setMinHeight(dp(56));
        b.setOnClickListener(l);
        return b;
    }

    private boolean checkSelf() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (checkSelf()) start();
        else hint.setText("Serve il permesso della fotocamera: attivalo in Impostazioni, App, Il mio frigo, Autorizzazioni.");
    }

    private void start() {
        ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(this);
        f.addListener(() -> {
            try { provider = f.get(); bind(); }
            catch (Exception e) { hint.setText("La fotocamera non si avvia. Chiudi le altre app che la usano e riprova."); }
        }, ContextCompat.getMainExecutor(this));
    }

    private void bind() {
        if (provider == null || isFinishing()) return;
        try {
            boolean hasBack = provider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA), hasFront = provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA);
            flip.setVisibility(hasBack && hasFront ? View.VISIBLE : View.GONE);
            boolean useFront = hasFront && (front || !hasBack);
            Preview pv = new Preview.Builder().build();
            pv.setSurfaceProvider(preview.getSurfaceProvider());
            ImageAnalysis an = new ImageAnalysis.Builder().setTargetResolution(new Size(1280, 960))
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build();
            an.setAnalyzer(ContextCompat.getMainExecutor(this), this::analyze);
            provider.unbindAll();
            torch = false;
            camera = provider.bindToLifecycle(this, useFront ? CameraSelector.DEFAULT_FRONT_CAMERA : CameraSelector.DEFAULT_BACK_CAMERA, pv, an);
            light.setVisibility(camera.getCameraInfo().hasFlashUnit() ? View.VISIBLE : View.GONE);
        } catch (Exception e) {
            hint.setText("La fotocamera non si avvia. Chiudi le altre app che la usano e riprova.");
        }
    }

    @OptIn(markerClass = ExperimentalGetImage.class)
    private void analyze(ImageProxy frame) {
        if (done || frame.getImage() == null || (date && !readNow)) { frame.close(); return; }
        InputImage img = InputImage.fromMediaImage(frame.getImage(), frame.getImageInfo().getRotationDegrees());
        if (date) {
            readNow = false;
            texts.process(img).addOnSuccessListener(t -> {
                if (t.getText().trim().isEmpty()) hint.setText("Non leggo niente. Avvicinati, tieni fermo e tocca Leggi.");
                else finishWith(t.getText());
            }).addOnFailureListener(e -> hint.setText("Lettura non riuscita. Riprova.")).addOnCompleteListener(t -> frame.close());
        } else {
            barcodes.process(img).addOnSuccessListener(list -> {
                for (Barcode b : list) {
                    String v = b.getRawValue();
                    if (v == null) continue;
                    // Due letture uguali di fila, per scartare quelle sbagliate.
                    if (v.equals(last)) { finishWith(v); return; }
                    last = v;
                }
            }).addOnCompleteListener(t -> frame.close());
        }
    }

    private void finishWith(String value) {
        if (done) return;
        done = true;
        setResult(RESULT_OK, new Intent().putExtra(MODE, getIntent().getStringExtra(MODE)).putExtra(VALUE, value));
        finish();
    }

    @Override
    protected void onDestroy() {
        if (barcodes != null) barcodes.close();
        if (texts != null) texts.close();
        super.onDestroy();
    }
}
