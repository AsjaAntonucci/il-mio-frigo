package it.casa.frigo;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/** Ogni mattina verso le 9 avvisa di ciò che scade entro 3 giorni, anche con l'app chiusa. */
public class AlertReceiver extends BroadcastReceiver {
    static void store(Context c, String json) {
        c.getSharedPreferences("frigo", Context.MODE_PRIVATE).edit().putString("alerts", json).apply();
    }

    static void schedule(Context c) {
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, 9);
        t.set(Calendar.MINUTE, 0);
        t.set(Calendar.SECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.DAY_OF_MONTH, 1);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, AlertReceiver.class), flags());
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).setInexactRepeating(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), AlarmManager.INTERVAL_DAY, p);
    }

    private static int flags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
    }

    private static String day(int offset) {
        Calendar d = Calendar.getInstance();
        d.add(Calendar.DAY_OF_MONTH, offset);
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(d.getTime());
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) { schedule(c); return; }
        List<String> expired = new ArrayList<>(), soon = new ArrayList<>();
        String today = day(0), limit = day(3);
        try {
            JSONArray a = new JSONArray(c.getSharedPreferences("frigo", Context.MODE_PRIVATE).getString("alerts", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                String exp = o.getString("exp");
                if (exp.compareTo(today) < 0) expired.add(o.getString("name"));
                else if (exp.compareTo(limit) <= 0) soon.add(o.getString("name"));
            }
        } catch (JSONException e) { return; }
        if (expired.isEmpty() && soon.isEmpty()) return;
        String text = (soon.isEmpty() ? "" : "Da usare presto: " + join(soon) + ". ") + (expired.isEmpty() ? "" : "Scaduti: " + join(expired) + ".");
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26)
            nm.createNotificationChannel(new NotificationChannel("scadenze", "Scadenze", NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), flags());
        nm.notify(1, new NotificationCompat.Builder(c, "scadenze").setSmallIcon(R.drawable.ic_notifica).setColor(0xFF14526B)
                .setContentTitle("Controlla il frigo").setContentText(text.trim()).setStyle(new NotificationCompat.BigTextStyle().bigText(text.trim()))
                .setPriority(NotificationCompat.PRIORITY_HIGH).setDefaults(NotificationCompat.DEFAULT_ALL).setAutoCancel(true).setContentIntent(open).build());
    }

    private static String join(List<String> l) { return android.text.TextUtils.join(", ", l); }
}
