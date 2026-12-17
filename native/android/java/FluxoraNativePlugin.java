package pl.karlbyte.fluxora;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.MimeTypeMap;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Zapis nagrań we wspólnej pamięci telefonu, udostępnianie, blokada wygaszania i dane o torze audio.
 *
 * Android 10+ : MediaStore (Muzyka, Filmy, Pobrane) bez żadnych uprawnień.
 * Android 8-9 : systemowe okno wyboru miejsca zapisu, też bez uprawnień.
 */
@CapacitorPlugin(name = "FluxoraNative")
public class FluxoraNativePlugin extends Plugin {

    private static final String FOLDER = "FLUXORA";

    private static class Job {

        final Uri uri;
        final OutputStream out;
        final String place;
        final boolean pending;

        Job(Uri uri, OutputStream out, String place, boolean pending) {
            this.uri = uri;
            this.out = out;
            this.place = place;
            this.pending = pending;
        }
    }

    private final Map<String, Job> jobs = new ConcurrentHashMap<>();

    @PluginMethod
    public void begin(PluginCall call) {
        String name = call.getString("name", "fluxora.bin");
        String mime = mimeFor(name, call.getString("mime", "application/octet-stream"));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(call, intent, "documentChosen");
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        Uri uri = null;
        try {
            String dir;
            String place;
            Uri collection;
            if (mime.startsWith("audio/")) {
                dir = Environment.DIRECTORY_MUSIC;
                place = "Muzyka";
                collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            } else if (mime.startsWith("video/")) {
                dir = Environment.DIRECTORY_MOVIES;
                place = "Filmy";
                collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            } else {
                dir = Environment.DIRECTORY_DOWNLOADS;
                place = "Pobrane";
                collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            }
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, dir + "/" + FOLDER);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = resolver.insert(collection, values);
            if (uri == null) throw new IOException("MediaStore");
            open(call, uri, place + "/" + FOLDER, true);
        } catch (Exception e) {
            if (uri != null) resolver.delete(uri, null, null);
            call.reject("Nie można utworzyć pliku", e);
        }
    }

    @ActivityCallback
    private void documentChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.reject("cancelled");
            return;
        }
        try {
            open(call, data.getData(), "wybrany folder", false);
        } catch (Exception e) {
            call.reject("Nie można utworzyć pliku", e);
        }
    }

    private void open(PluginCall call, Uri uri, String place, boolean pending) throws IOException {
        OutputStream out = getContext().getContentResolver().openOutputStream(uri);
        if (out == null) throw new IOException("openOutputStream");
        String id = UUID.randomUUID().toString();
        jobs.put(id, new Job(uri, out, place, pending));
        JSObject result = new JSObject();
        result.put("id", id);
        call.resolve(result);
    }

    @PluginMethod
    public void write(PluginCall call) {
        Job job = job(call);
        if (job == null) return;
        try {
            job.out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("Nie można zapisać danych", e);
        }
    }

    @PluginMethod
    public void finish(PluginCall call) {
        Job job = job(call);
        if (job == null) return;
        try {
            job.out.close();
            if (job.pending) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(job.uri, values, null, null);
            }
            jobs.remove(call.getString("id", ""));
            JSObject result = new JSObject();
            result.put("uri", job.uri.toString());
            result.put("place", job.place);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Nie można zakończyć zapisu", e);
        }
    }

    @PluginMethod
    public void abort(PluginCall call) {
        Job job = jobs.remove(call.getString("id", ""));
        if (job != null) {
            try {
                job.out.close();
            } catch (IOException ignored) {
                // plik i tak jest usuwany
            }
            if (job.pending) getContext().getContentResolver().delete(job.uri, null, null);
        }
        call.resolve();
    }

    @PluginMethod
    public void share(PluginCall call) {
        String address = call.getString("uri");
        if (address == null) {
            call.reject("Brak pliku");
            return;
        }
        String title = call.getString("title", "FLUXORA");
        Uri uri = Uri.parse(address);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType(call.getString("mime", "*/*"));
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.setClipData(ClipData.newRawUri(title, uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            getActivity().startActivity(Intent.createChooser(send, title));
            call.resolve();
        } catch (Exception e) {
            call.reject("Nie można udostępnić pliku", e);
        }
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    /** Najwyższe odświeżanie tylko dla mocnych telefonów; pozostałe dostają 60 Hz i zapas mocy na dźwięk. */
    @PluginMethod
    public void refreshRate(PluginCall call) {
        boolean high = Boolean.TRUE.equals(call.getBoolean("high", false));
        getActivity().runOnUiThread(() -> {
            MainActivity.setRefresh(getActivity(), high);
            call.resolve();
        });
    }

    /** Dlaczego aplikacja zamknęła się ostatnim razem: awaria silnika strony albo powód zapisany przez system. */
    @PluginMethod
    public void exitInfo(PluginCall call) {
        SharedPreferences store = getContext().getSharedPreferences(MainActivity.STORE, Context.MODE_PRIVATE);
        String renderer = store.getString(MainActivity.RENDERER, "");
        store.edit().remove(MainActivity.RENDERER).apply();
        StringBuilder text = new StringBuilder(renderer);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            ActivityManager manager = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            List<ApplicationExitInfo> exits = manager.getHistoricalProcessExitReasons(null, 0, 1);
            if (!exits.isEmpty()) {
                ApplicationExitInfo last = exits.get(0);
                if (text.length() > 0) text.append("; ");
                text.append("powód ").append(last.getReason()).append(", stan ").append(last.getStatus());
                if (last.getDescription() != null) text.append(", ").append(last.getDescription());
                text.append(", pamięć ").append(last.getRss() / 1024).append(" MB");
            }
        }
        JSObject result = new JSObject();
        result.put("text", text.toString());
        result.put("renderer", !renderer.isEmpty());
        call.resolve(result);
    }

    private AudioFocusRequest welcomeFocus;

    /** Motyw powitalny: milczy przy wyciszonym telefonie i gdy gra inna aplikacja, a po sobie oddaje dźwięk. */
    @PluginMethod
    public void audioFocus(PluginCall call) {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        JSObject result = new JSObject();
        boolean granted = false;
        if (Boolean.TRUE.equals(call.getBoolean("on", false))) {
            boolean known = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O;
            if (known && audio.getRingerMode() != AudioManager.RINGER_MODE_SILENT && !audio.isMusicActive()) {
                AudioAttributes attributes = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                welcomeFocus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attributes)
                    .build();
                granted = audio.requestAudioFocus(welcomeFocus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
        } else if (welcomeFocus != null) {
            audio.abandonAudioFocusRequest(welcomeFocus);
            welcomeFocus = null;
        }
        result.put("granted", granted);
        call.resolve(result);
    }

    @PluginMethod
    public void screen(PluginCall call) {
        JSObject result = new JSObject();
        result.put("tv", MainActivity.isTv(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void deviceAudio(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        PackageInfo web = WebView.getCurrentWebViewPackage();
        JSObject result = new JSObject();
        result.put("lowLatency", pm.hasSystemFeature(PackageManager.FEATURE_AUDIO_LOW_LATENCY));
        result.put("proAudio", pm.hasSystemFeature(PackageManager.FEATURE_AUDIO_PRO));
        result.put("sampleRate", number(audio.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)));
        result.put("framesPerBuffer", number(audio.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER)));
        result.put("model", Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        result.put("webView", web == null ? "brak danych" : web.versionName);
        call.resolve(result);
    }

    private Job job(PluginCall call) {
        Job job = jobs.get(call.getString("id", ""));
        if (job == null) call.reject("Nieznany plik");
        return job;
    }

    private static int number(String value) {
        try {
            return value == null ? 0 : Integer.parseInt(value);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** MediaStore dopisuje rozszerzenie, gdy typ do niego nie pasuje, więc typ bierzemy z nazwy pliku. */
    private static String mimeFor(String name, String fallback) {
        String ext = name.substring(name.lastIndexOf('.') + 1);
        if (ext.equals("webm")) return fallback; // może być dźwiękiem albo filmem
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return mime == null ? fallback : mime;
    }
}
