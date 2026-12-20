package pl.karlbyte.fluxora;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/** Pełny ekran, odświeżanie dobrane do telefonu, powrót po awarii, dźwięk bez blokady autoodtwarzania i obsługa „wstecz". */
public class MainActivity extends BridgeActivity {

    static final String STORE = "fluxora";
    static final String RENDERER = "renderer";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FluxoraNativePlugin.class);
        registerPlugin(FluxoraMotionPlugin.class);
        registerPlugin(FluxoraUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        WindowManager.LayoutParams attrs = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            attrs.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        getWindow().setAttributes(attrs);

        if (bridge != null) {
            bridge.addWebViewListener(
                new WebViewListener() {
                    @Override
                    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                        return restart(detail);
                    }
                }
            );
            WebView web = bridge.getWebView();
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.getSettings().setMediaPlaybackRequiresUserGesture(false);
            // systemowa wielkość czcionki powiększa w WebView sam tekst i rozrywa układ; rozmiar zmienia się w aplikacji
            web.getSettings().setTextZoom(100);
            if (isTv(this)) {
                // pilot wysyła klawisze do widoku, który ma fokus
                web.setFocusable(true);
                web.requestFocus();
            }
        }

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (bridge == null) {
                        finish();
                        return;
                    }
                    bridge
                        .getWebView()
                        .evaluateJavascript("window.fluxoraBack ? window.fluxoraBack() : false", (handled) -> {
                            if (!"true".equals(handled)) moveTaskToBack(true);
                        });
                }
            }
        );
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Telewizor albo przystawka z Androidem TV lub Google TV. */
    static boolean isTv(Context context) {
        UiModeManager mode = (UiModeManager) context.getSystemService(Context.UI_MODE_SERVICE);
        return (
            (mode != null && mode.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) ||
            context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)
        );
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    /**
     * Silnik strony padł (brak pamięci albo błąd sterownika grafiki). Bez tej obsługi Android zamyka całą aplikację.
     * Uruchamiamy ekran od nowa, a JavaScript startuje z lżejszymi ustawieniami. Trzecia awaria w ciągu minuty
     * kończy próby, żeby telefon nie wpadł w pętlę.
     */
    private boolean restart(RenderProcessGoneDetail detail) {
        SharedPreferences store = getSharedPreferences(STORE, MODE_PRIVATE);
        long now = System.currentTimeMillis();
        boolean fresh = now - store.getLong("firstCrash", 0) > 60_000;
        int count = fresh ? 1 : store.getInt("crashes", 0) + 1;
        SharedPreferences.Editor edit = store.edit().putInt("crashes", count);
        if (fresh) edit.putLong("firstCrash", now);
        edit.putString(RENDERER, detail.didCrash() ? "awaria silnika strony" : "system zabrał pamięć").commit();
        if (count > 2) return false;
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(intent);
        finish();
        return true;
    }

    /** Odświeżanie przy bieżącej rozdzielczości: najwyższe albo najbliższe 60 Hz. */
    static void setRefresh(Activity activity, boolean high) {
        Display display = activity.getWindowManager().getDefaultDisplay();
        Display.Mode now = display.getMode();
        Display.Mode best = now;
        for (Display.Mode mode : display.getSupportedModes()) {
            boolean sameSize =
                mode.getPhysicalWidth() == now.getPhysicalWidth() && mode.getPhysicalHeight() == now.getPhysicalHeight();
            if (!sameSize) continue;
            boolean better = high
                ? mode.getRefreshRate() > best.getRefreshRate()
                : Math.abs(mode.getRefreshRate() - 60f) < Math.abs(best.getRefreshRate() - 60f);
            if (better) best = mode;
        }
        WindowManager.LayoutParams attrs = activity.getWindow().getAttributes();
        if (attrs.preferredDisplayModeId == best.getModeId()) return;
        attrs.preferredDisplayModeId = best.getModeId();
        activity.getWindow().setAttributes(attrs);
    }
}
