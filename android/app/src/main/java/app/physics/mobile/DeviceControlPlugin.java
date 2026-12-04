package app.physics.mobile;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "DeviceControl")
public class DeviceControlPlugin extends Plugin {
    private final ExecutorService executor = Executors.newCachedThreadPool();

    @PluginMethod
    public void pingTcp(PluginCall call) {
        String host = call.getString("host", "").trim();
        int port = call.getInt("port", 51820);
        int timeoutMs = call.getInt("timeoutMs", 2500);

        if (host.isEmpty()) {
            call.reject("Host is required");
            return;
        }

        executor.execute(() -> {
            long start = System.currentTimeMillis();
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(host, port), timeoutMs);
                long latency = Math.max(1, System.currentTimeMillis() - start);

                JSObject ret = new JSObject();
                ret.put("online", true);
                ret.put("latencyMs", latency);
                ret.put("protocol", "TCP");
                call.resolve(ret);
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("online", false);
                ret.put("latencyMs", 0);
                ret.put("protocol", "TCP");
                ret.put("error", e.getMessage());
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void sendWol(PluginCall call) {
        String macStr = call.getString("mac", "").trim();
        String broadcastIp = call.getString("broadcastIp", "255.255.255.255").trim();
        String targetIp = call.getString("targetIp", "").trim();
        int port = call.getInt("port", 9);

        if (macStr.isEmpty()) {
            call.reject("MAC address is required for Wake-on-LAN");
            return;
        }

        executor.execute(() -> {
            try {
                byte[] macBytes = parseMacBytes(macStr);
                byte[] packetBytes = new byte[6 + 16 * macBytes.length];
                for (int i = 0; i < 6; i++) {
                    packetBytes[i] = (byte) 0xFF;
                }
                for (int i = 6; i < packetBytes.length; i += macBytes.length) {
                    System.arraycopy(macBytes, 0, packetBytes, i, macBytes.length);
                }

                java.util.LinkedHashSet<String> destinations = new java.util.LinkedHashSet<>();
                if (!broadcastIp.isEmpty()) destinations.add(broadcastIp);
                if (!targetIp.isEmpty()) destinations.add(targetIp);
                if (destinations.isEmpty()) destinations.add("255.255.255.255");

                int sent = 0;
                Exception lastErr = null;
                try (DatagramSocket socket = new DatagramSocket()) {
                    socket.setBroadcast(true);
                    for (String dest : destinations) {
                        try {
                            InetAddress address = InetAddress.getByName(dest);
                            DatagramPacket packet = new DatagramPacket(packetBytes, packetBytes.length, address, port);
                            socket.send(packet);
                            sent++;
                        } catch (Exception ex) {
                            lastErr = ex;
                        }
                    }
                }

                if (sent == 0 && lastErr != null) {
                    throw lastErr;
                }

                JSObject ret = new JSObject();
                ret.put("ok", true);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Failed to send WOL packet: " + e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void sendCommand(PluginCall call) {
        String host = call.getString("host", "").trim();
        int port = call.getInt("port", 51820);
        String action = call.getString("action", "").trim();
        int delaySeconds = call.getInt("delaySeconds", 0);
        String bodyJson = call.getString("bodyJson", "");

        if (host.isEmpty() || (action.isEmpty() && bodyJson.isEmpty())) {
            call.reject("Host and action are required");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL("http://" + host + ":" + port + "/api/command");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(3000);
                conn.setReadTimeout(3000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

                String payloadStr;
                if (bodyJson != null && !bodyJson.isEmpty()) {
                    payloadStr = bodyJson;
                } else {
                    JSObject payload = new JSObject();
                    payload.put("action", action);
                    payload.put("delaySeconds", delaySeconds);
                    payloadStr = payload.toString();
                }

                try (OutputStream os = conn.getOutputStream()) {
                    os.write(payloadStr.getBytes(StandardCharsets.UTF_8));
                }

                int code = conn.getResponseCode();
                StringBuilder responseBody = new StringBuilder();
                try (BufferedReader br = new BufferedReader(new InputStreamReader(
                        code >= 400 ? conn.getErrorStream() : conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while (br != null && (line = br.readLine()) != null) {
                        responseBody.append(line);
                    }
                } catch (Exception ignored) {
                }

                JSObject ret = new JSObject();
                ret.put("ok", code >= 200 && code < 300);
                ret.put("statusCode", code);
                ret.put("body", responseBody.toString());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Command failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private static byte[] parseMacBytes(String macStr) throws IllegalArgumentException {
        String cleaned = macStr.replaceAll("[:\\-.]", "");
        if (cleaned.length() != 12) {
            throw new IllegalArgumentException("Invalid MAC address");
        }
        byte[] bytes = new byte[6];
        for (int i = 0; i < 6; i++) {
            bytes[i] = (byte) Integer.parseInt(cleaned.substring(i * 2, i * 2 + 2), 16);
        }
        return bytes;
    }
}
