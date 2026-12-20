package pl.karlbyte.fluxora;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Aktualizacja z poziomu aplikacji: pobiera APK z wydania na GitHubie, sprawdza sumę, nazwę pakietu
 * i numer wersji, a potem otwiera systemowe okno instalacji. Android sam sprawdza podpis.
 */
@CapacitorPlugin(name = "FluxoraUpdate")
public class FluxoraUpdatePlugin extends Plugin {
    private static final String HOST = "https://github.com/";
    private volatile boolean busy = false;

    private File target() {
        File dir = new File(getContext().getCacheDir(), "updates");
        dir.mkdirs();
        return new File(dir, "FLUXORA.apk");
    }

    @PluginMethod
    public void current(PluginCall call) {
        JSObject r = new JSObject();
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            r.put("code", Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode);
            r.put("name", p.versionName);
        } catch (Exception e) {
            r.put("code", 0);
        }
        r.put("allowed", canInstall());
        call.resolve(r);
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void allow(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "");
        final long code = call.getLong("code", 0L);
        if (!url.startsWith(HOST + "Qener/fluxora/releases/download/") && !url.startsWith(HOST + "karlbyte/fluxora/releases/download/")) {
            call.reject("Nieznany adres pliku");
            return;
        }
        if (busy) {
            call.reject("Pobieranie już trwa");
            return;
        }
        busy = true;
        new Thread(() -> {
            File out = target();
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                long size = c.getContentLengthLong();
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                try (InputStream in = c.getInputStream(); OutputStream o = new FileOutputStream(out)) {
                    byte[] buf = new byte[65536];
                    long done = 0;
                    int n;
                    int last = -1;
                    while ((n = in.read(buf)) > 0) {
                        o.write(buf, 0, n);
                        md.update(buf, 0, n);
                        done += n;
                        int p = size > 0 ? (int) (done * 100 / size) : -1;
                        if (p != last) {
                            last = p;
                            JSObject e = new JSObject();
                            e.put("p", p);
                            notifyListeners("progress", e);
                        }
                    }
                }
                StringBuilder hex = new StringBuilder();
                for (byte b : md.digest()) hex.append(String.format("%02x", b));
                if (!sha.isEmpty() && !sha.equalsIgnoreCase(hex.toString())) throw new Exception("Plik jest uszkodzony. Spróbuj jeszcze raz");
                PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(out.getPath(), 0);
                if (p == null || !getContext().getPackageName().equals(p.packageName)) throw new Exception("To nie jest plik FLUXORA");
                long got = Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
                if (code > 0 && got != code) throw new Exception("Wersja pliku się nie zgadza");
                JSObject r = new JSObject();
                r.put("sha256", hex.toString());
                call.resolve(r);
            } catch (Exception e) {
                out.delete();
                call.reject(e.getMessage() == null ? "Nie udało się pobrać" : e.getMessage());
            } finally {
                busy = false;
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        File f = target();
        if (!f.exists()) {
            call.reject("Najpierw pobierz aktualizację");
            return;
        }
        if (!canInstall()) {
            call.reject("permission");
            return;
        }
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".updates", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Nie udało się otworzyć instalatora");
        }
    }

    /** Usuwa pobrany plik, gdy jest już zbędny. */
    @PluginMethod
    public void clean(PluginCall call) {
        target().delete();
        call.resolve();
    }
}
