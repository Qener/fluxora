package pl.karlbyte.fluxora;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Bluetooth LE dla kontrolerów ruchu. Samo radio: skanowanie, połączenia, powiadomienia i zapis.
 * Protokół kontrolera, strony i ponowne łączenie są w src/motion/, więc tu nie ma nic o TRIKI.
 *
 * Wszystko działa na jednym wątku (io), dlatego stan nie wymaga blokad. Android wykonuje na połączeniu jedną operację
 * naraz, więc każde urządzenie ma własną kolejkę: zawieszony kontroler nie zatrzymuje drugiego.
 */
@SuppressLint("MissingPermission")
@SuppressWarnings("deprecation")
@CapacitorPlugin(
    name = "FluxoraMotion",
    permissions = {
        @Permission(
            alias = FluxoraMotionPlugin.BLUETOOTH,
            strings = { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT }
        ),
        @Permission(alias = FluxoraMotionPlugin.LOCATION, strings = { Manifest.permission.ACCESS_FINE_LOCATION })
    }
)
public class FluxoraMotionPlugin extends Plugin {

    static final String BLUETOOTH = "bluetooth";
    static final String LOCATION = "location";
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final long OPERATION_LIMIT = 5000;
    private static final long CONNECT_LIMIT = 30000;
    /** Powiadomienia z tego okna idą do aplikacji jednym komunikatem. Pierwsze po przerwie wychodzi od razu. */
    private static final long FLUSH_MS = 8;

    private final Map<String, Link> links = new HashMap<>();
    private final Map<String, BluetoothDevice> seen = new HashMap<>();
    private HandlerThread thread;
    private Handler io;
    private ScanCallback scan;

    @Override
    public void load() {
        thread = new HandlerThread("fluxora-ble");
        thread.start();
        io = new Handler(thread.getLooper());
        getContext().registerReceiver(power, new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED));
    }

    @Override
    protected void handleOnDestroy() {
        try {
            getContext().unregisterReceiver(power);
        } catch (IllegalArgumentException ignored) {
            // odbiornik nie był zarejestrowany
        }
        io.post(() -> {
            stopScan();
            for (Link link : new ArrayList<>(links.values())) link.drop();
            links.clear();
            thread.quitSafely();
        });
    }

    private final BroadcastReceiver power = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            int state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
            if (state != BluetoothAdapter.STATE_ON && state != BluetoothAdapter.STATE_OFF) return;
            boolean on = state == BluetoothAdapter.STATE_ON;
            io.post(() -> {
                if (!on) {
                    scan = null;
                    for (Link link : new ArrayList<>(links.values())) link.drop();
                    links.clear();
                }
                JSObject event = new JSObject();
                event.put("on", on);
                notifyListeners("adapter", event);
            });
        }
    };

    // --- zgody i stan ---

    private BluetoothAdapter adapter() {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return manager == null ? null : manager.getAdapter();
    }

    /** Od Androida 12 wystarcza zgoda „Urządzenia w pobliżu”. Starsze wersje wymagają do skanowania zgody na lokalizację. */
    private static String alias() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? BLUETOOTH : LOCATION;
    }

    private JSObject state() {
        BluetoothAdapter adapter = adapter();
        JSObject result = new JSObject();
        result.put(
            "supported",
            adapter != null && getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)
        );
        result.put("on", adapter != null && adapter.isEnabled());
        result.put("granted", getPermissionState(alias()) == PermissionState.GRANTED);
        return result;
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(state());
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(alias(), call, "permitted");
            return;
        }
        enable(call);
    }

    @PermissionCallback
    private void permitted(PluginCall call) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) enable(call);
        else call.resolve(state());
    }

    private void enable(PluginCall call) {
        BluetoothAdapter adapter = adapter();
        if (adapter == null || adapter.isEnabled()) {
            call.resolve(state());
            return;
        }
        startActivityForResult(call, new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), "enabled");
    }

    @ActivityCallback
    private void enabled(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject state = state();
        if (result.getResultCode() == Activity.RESULT_OK) state.put("on", true);
        call.resolve(state);
    }

    // --- skanowanie ---

    @PluginMethod
    public void scan(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        boolean quick = Boolean.TRUE.equals(call.getBoolean("quick", false));
        io.post(() -> {
            stopScan();
            if (!on) {
                call.resolve();
                return;
            }
            BluetoothAdapter adapter = adapter();
            BluetoothLeScanner scanner = adapter == null ? null : adapter.getBluetoothLeScanner();
            if (scanner == null) {
                call.reject("Bluetooth jest wyłączony");
                return;
            }
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S && !locationOn()) {
                call.reject("Włącz lokalizację w telefonie. Ta wersja Androida bez niej nie szuka urządzeń");
                return;
            }
            ScanCallback callback = new ScanCallback() {
                @Override
                public void onScanResult(int type, ScanResult result) {
                    io.post(() -> found(result));
                }

                @Override
                public void onScanFailed(int code) {
                    io.post(() -> {
                        if (scan == this) scan = null;
                        JSObject event = new JSObject();
                        event.put("on", true);
                        event.put("error", "Nie udało się szukać (kod " + code + "). Spróbuj za pół minuty");
                        notifyListeners("adapter", event);
                    });
                }
            };
            ScanSettings settings = new ScanSettings.Builder()
                .setScanMode(quick ? ScanSettings.SCAN_MODE_LOW_LATENCY : ScanSettings.SCAN_MODE_BALANCED)
                .build();
            try {
                scanner.startScan(null, settings, callback);
                scan = callback;
                call.resolve();
            } catch (RuntimeException e) {
                call.reject("Nie udało się szukać", e);
            }
        });
    }

    private boolean locationOn() {
        LocationManager manager = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (manager == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) return manager.isLocationEnabled();
        return (
            manager.isProviderEnabled(LocationManager.GPS_PROVIDER) ||
            manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
        );
    }

    private void stopScan() {
        ScanCallback old = scan;
        scan = null;
        BluetoothAdapter adapter = adapter();
        BluetoothLeScanner scanner = adapter == null ? null : adapter.getBluetoothLeScanner();
        if (old == null || scanner == null) return;
        try {
            scanner.stopScan(old);
        } catch (RuntimeException ignored) {
            // Bluetooth wyłączono albo cofnięto zgodę w trakcie
        }
    }

    private void found(ScanResult result) {
        if (scan == null) return;
        BluetoothDevice device = result.getDevice();
        String name = result.getScanRecord() == null ? null : result.getScanRecord().getDeviceName();
        if (name == null) name = device.getName();
        if (name == null) return;
        seen.put(device.getAddress(), device);
        JSObject event = new JSObject();
        event.put("address", device.getAddress());
        event.put("name", name);
        event.put("rssi", result.getRssi());
        notifyListeners("found", event);
    }

    // --- połączenia ---

    @PluginMethod
    public void connect(PluginCall call) {
        String address = call.getString("address", "");
        UUID service = uuid(call, "service");
        UUID stream = uuid(call, "notify");
        UUID battery = uuid(call, "battery");
        UUID led = uuid(call, "led");
        if (service == null || stream == null) {
            call.reject("Brak opisu kontrolera");
            return;
        }
        io.post(() -> {
            BluetoothAdapter adapter = adapter();
            if (adapter == null || !adapter.isEnabled()) {
                call.reject("Bluetooth jest wyłączony");
                return;
            }
            Link old = links.remove(address);
            if (old != null) old.drop();
            BluetoothDevice device = seen.get(address);
            try {
                if (device == null) device = adapter.getRemoteDevice(address);
                Link link = new Link(device, service, stream, battery, led);
                links.put(address, link);
                link.open();
                call.resolve();
            } catch (RuntimeException e) {
                links.remove(address);
                call.reject("Nie udało się połączyć", e);
            }
        });
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        String address = call.getString("address", "");
        io.post(() -> {
            Link link = links.remove(address);
            // zapis „stop” wysłany tuż przed rozłączeniem potrzebuje chwili, żeby wyjść w eter
            if (link != null) io.postDelayed(link::drop, 120);
            call.resolve();
        });
    }

    @PluginMethod
    public void write(PluginCall call) {
        String address = call.getString("address", "");
        UUID target = uuid(call, "characteristic");
        byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        io.post(() -> {
            Link link = links.get(address);
            BluetoothGattCharacteristic c = link == null || target == null ? null : link.find(target);
            if (c == null) {
                call.reject("Kontroler nie jest połączony");
                return;
            }
            link.run(() -> {
                boolean quiet = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0;
                c.setWriteType(
                    quiet ? BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE : BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
                );
                c.setValue(data);
                return link.gatt.writeCharacteristic(c);
            });
            call.resolve();
        });
    }

    @PluginMethod
    public void rssi(PluginCall call) {
        String address = call.getString("address", "");
        io.post(() -> {
            Link link = links.get(address);
            if (link != null && link.ready) link.run(() -> link.gatt.readRemoteRssi());
            call.resolve();
        });
    }

    private static UUID uuid(PluginCall call, String key) {
        String text = call.getString(key);
        try {
            return text == null ? null : UUID.fromString(text);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Operacja na połączeniu. Zwraca false, gdy Android jej nie przyjął; wtedy kolejka idzie dalej. */
    private interface Operation {
        boolean start();
    }

    private class Link extends BluetoothGattCallback {

        final BluetoothDevice device;
        final UUID service;
        final UUID stream;
        final UUID battery;
        final UUID led;
        BluetoothGatt gatt;
        boolean ready;
        private boolean closed;
        private boolean busy;
        private int mtu = 23;
        private Integer level;
        private Boolean lit;
        private final ArrayDeque<Operation> queue = new ArrayDeque<>();
        private final List<Object[]> packets = new ArrayList<>();
        private long flushedAt;
        private boolean flushing;
        private final Runnable late = () -> {
            busy = false;
            next();
        };
        private final Runnable silent = () -> lost("brak odpowiedzi");

        Link(BluetoothDevice device, UUID service, UUID stream, UUID battery, UUID led) {
            this.device = device;
            this.service = service;
            this.stream = stream;
            this.battery = battery;
            this.led = led;
        }

        void open() {
            io.postDelayed(silent, CONNECT_LIMIT);
            gatt = device.connectGatt(
                getContext(),
                false,
                this,
                BluetoothDevice.TRANSPORT_LE,
                BluetoothDevice.PHY_LE_1M_MASK,
                io
            );
            if (gatt == null) throw new IllegalStateException("connectGatt");
        }

        void run(Operation operation) {
            queue.add(operation);
            next();
        }

        private void next() {
            if (closed || busy) return;
            Operation operation = queue.poll();
            if (operation == null) return;
            busy = true;
            io.postDelayed(late, OPERATION_LIMIT);
            boolean started;
            try {
                started = operation.start();
            } catch (RuntimeException e) {
                started = false;
            }
            if (!started) done();
        }

        private void done() {
            io.removeCallbacks(late);
            busy = false;
            next();
        }

        /** Zwalnia połączenie bez powiadamiania aplikacji. */
        void drop() {
            if (closed) return;
            closed = true;
            queue.clear();
            io.removeCallbacks(late);
            io.removeCallbacks(silent);
            if (gatt == null) return;
            try {
                gatt.disconnect();
                gatt.close();
            } catch (RuntimeException ignored) {
                // radio mogło już zniknąć
            }
        }

        private void lost(String reason) {
            if (closed) return;
            drop();
            if (links.get(device.getAddress()) == this) links.remove(device.getAddress());
            else return;
            JSObject event = new JSObject();
            event.put("address", device.getAddress());
            event.put("state", "lost");
            event.put("reason", reason);
            notifyListeners("state", event);
        }

        BluetoothGattCharacteristic find(UUID id) {
            if (gatt == null || id == null) return null;
            for (BluetoothGattService s : gatt.getServices()) {
                BluetoothGattCharacteristic c = s.getCharacteristic(id);
                if (c != null) return c;
            }
            return null;
        }

        @Override
        public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            if (closed) return;
            if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                // krótszy odstęp transmisji: mniejsze opóźnienie gry kosztem odrobiny baterii
                g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH);
                run(() -> g.requestMtu(247));
                run(g::discoverServices);
            } else if (state == BluetoothProfile.STATE_DISCONNECTED || status != BluetoothGatt.GATT_SUCCESS) {
                lost("kod " + status);
            }
        }

        @Override
        public void onMtuChanged(BluetoothGatt g, int size, int status) {
            if (status == BluetoothGatt.GATT_SUCCESS) mtu = size;
            done();
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt g, int status) {
            done();
            BluetoothGattService s = g.getService(service);
            BluetoothGattCharacteristic c = s == null ? null : s.getCharacteristic(stream);
            if (c == null) {
                lost("to nie jest obsługiwany kontroler");
                return;
            }
            BluetoothGattCharacteristic b = find(battery);
            BluetoothGattCharacteristic l = find(led);
            if (b != null) run(() -> g.readCharacteristic(b));
            if (l != null && (l.getProperties() & BluetoothGattCharacteristic.PROPERTY_READ) != 0) {
                run(() -> g.readCharacteristic(l));
            }
            if (b != null && (b.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0) subscribe(g, b);
            subscribe(g, c);
        }

        private void subscribe(BluetoothGatt g, BluetoothGattCharacteristic c) {
            run(() -> {
                g.setCharacteristicNotification(c, true);
                BluetoothGattDescriptor d = c.getDescriptor(CCCD);
                if (d == null) {
                    if (c.getUuid().equals(stream)) io.post(this::announce);
                    return false;
                }
                d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                return g.writeDescriptor(d);
            });
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            done();
            if (!d.getCharacteristic().getUuid().equals(stream)) return;
            if (status == BluetoothGatt.GATT_SUCCESS) announce();
            else lost("brak zgody na dane, kod " + status);
        }

        private void announce() {
            if (closed || ready) return;
            ready = true;
            io.removeCallbacks(silent);
            JSObject event = new JSObject();
            event.put("address", device.getAddress());
            event.put("state", "ready");
            event.put("mtu", mtu);
            if (level != null) event.put("battery", level);
            if (lit != null) event.put("led", lit);
            notifyListeners("state", event);
        }

        @Override
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            byte[] value = c.getValue();
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) read(c, value, status);
        }

        @Override
        public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value, int status) {
            read(c, value, status);
        }

        private void read(BluetoothGattCharacteristic c, byte[] value, int status) {
            if (status == BluetoothGatt.GATT_SUCCESS && value != null && value.length > 0) {
                if (c.getUuid().equals(battery)) level = value[0] & 0xff;
                if (c.getUuid().equals(led)) lit = (value[0] & 1) == 1;
            }
            done();
        }

        @Override
        public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            done();
        }

        @Override
        public void onReadRemoteRssi(BluetoothGatt g, int rssi, int status) {
            done();
            if (status != BluetoothGatt.GATT_SUCCESS) return;
            JSObject event = new JSObject();
            event.put("address", device.getAddress());
            event.put("rssi", rssi);
            notifyListeners("rssi", event);
        }

        // Android 13 podaje bajty w argumencie, starsze wersje tylko w obiekcie charakterystyki.
        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] value = c.getValue();
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) changed(c, value);
        }

        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {
            changed(c, value);
        }

        private void changed(BluetoothGattCharacteristic c, byte[] value) {
            if (closed || value == null) return;
            if (c.getUuid().equals(battery)) {
                if (value.length == 0) return;
                JSObject event = new JSObject();
                event.put("address", device.getAddress());
                event.put("level", value[0] & 0xff);
                notifyListeners("battery", event);
                return;
            }
            if (!c.getUuid().equals(stream)) return;
            long now = SystemClock.elapsedRealtime();
            packets.add(new Object[] { now, Base64.encodeToString(value, Base64.NO_WRAP) });
            if (flushing) return;
            long wait = flushedAt + FLUSH_MS - now;
            if (wait <= 0) flush();
            else {
                flushing = true;
                io.postDelayed(this::flush, wait);
            }
        }

        private void flush() {
            flushing = false;
            if (closed || packets.isEmpty()) return;
            flushedAt = SystemClock.elapsedRealtime();
            JSArray times = new JSArray();
            JSArray bytes = new JSArray();
            for (Object[] p : packets) {
                times.put(p[0]);
                bytes.put(p[1]);
            }
            JSObject event = new JSObject();
            event.put("address", device.getAddress());
            event.put("times", times);
            event.put("data", bytes);
            // chwila odebrania pierwszego pakietu na zegarze ściennym: pozwala zmierzyć opóźnienie do aplikacji
            event.put("wall", System.currentTimeMillis() - (flushedAt - (long) packets.get(0)[0]));
            packets.clear();
            notifyListeners("data", event);
        }
    }
}
