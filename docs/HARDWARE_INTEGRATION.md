# Universal Hardware Integration Guide: SevaSathi

Any microcontroller or IoT device (ESP32, ESP32-C3, ESP32-S3, Arduino with Wi-Fi/GSM, or a desktop/mobile simulator) can connect to SevaSathi over standard HTTP/HTTPS **without changing any backend code**.

---

## 1. Two Supported Hardware Topologies

1. **Direct-to-Cloud (ESP32 / Arduino + Wi-Fi or 4G/GSM):**
   - The pendant or mock device sends an HTTP `POST` directly to `/api/pendant/event`.
   - Ideal for DIY prototypes, ESP32/Arduino test benches, and Wi-Fi-connected pendants.
2. **BLE Pendant -> Bedside Gateway -> Cloud (Production Design):**
   - The wearable pendant (`ESP32-C3` + `BMI270` IMU) sends `fall`, `sos`, or `heartbeat` over BLE to the Bedside Unit (`ESP32-S3` + `A7670` 4G/2G).
   - The Bedside Unit forwards the normalized JSON to `POST /api/pendant/event` over 4G/2G.

---

## 2. Universal Endpoints

- **Ingest Event:** `POST http://<backend-host>:8000/api/pendant/event`
- **Register Device:** `POST http://<backend-host>:8000/api/pendant/register` (`{"device_id": "ESP32-BED-01"}`)
- **List Devices:** `GET http://<backend-host>:8000/api/pendant/devices`
- **Content-Type:** `application/json`
- **Authentication:** Send `PENDANT_DEVICE_KEY` in **either**:
  - HTTP Header: `X-Device-Key: <your-key>`
  - Query parameter: `?device_key=<your-key>`
  - Or inside the JSON body: `"device_key": "<your-key>"` *(useful for minimal Arduino HTTP clients)*

---

## 3. Universal Field Mapping (No Hard-Coded Schema)

`backend/app/pendant_adapter.py` normalizes common field names automatically:

| Concept | Accepted JSON Keys | Notes |
| --- | --- | --- |
| **Device ID** | `device_id`, `deviceId`, `dev_id`, `id` | Any string (e.g. `"ESP32-01"`, `"ARDUINO-PND"`) |
| **Event Type** | `event_type`, `type`, `event`, `msg_type`, `kind` | Aliases mapped automatically (see below) |
| **Battery** | `battery_mv`, `batteryMv`, `vbat_mv`, `battery_v`, `battery_voltage`, `batteryVoltage`, `vbat`, `voltage` | Optional. Millivolts (`> 20`) auto-convert to Volts (`3850` -> `3.85 V`) |
| **Dedup ID** | `event_id`, `msg_id`, `message_id`, `seq`, `sequence`, `timestamp`, `ts`, `sent_at` | Optional. Prevents duplicate alerts on retries |
| **Test Flag** | `is_test`, `test`, `simulated` | Optional (`true`/`false`/`1`/`0`). Marks `[TEST]` badge in UI |

### Supported Event Type Aliases
- **Fall Alert:** `fall`, `fall_detected`, `fall_alert`, `freefall`
- **SOS Button:** `sos`, `button`, `help`, `panic`
- **Heartbeat (Online Ping):** `heartbeat`, `hb`, `ping`, `keepalive`, `status`
- **Pill Box Opened:** `pill_opened`, `pill`, `medicine_taken`, `reed_open` *(auto-marks due medicine as taken)*
- **Low Battery / Power Cut:** `low_battery`, `battery_low`, `power_cut`
- **Daytime Inactivity (PIR):** `inactivity`, `no_motion`, `pir_idle` *(logs a sensor check-in)*

---

## 4. Example: ESP32 / Arduino (HTTPClient)

Any ESP32 or Arduino board with `HTTPClient` only needs to send:

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* SERVER_URL = "http://<YOUR_BACKEND_IP>:8000/api/pendant/event";
const char* DEVICE_KEY = "sevasathi-demo-key-2026";

void sendPendantEvent(const char* eventType, int batteryMv, unsigned long seq) {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);

  String payload = String("{\"device_id\":\"ESP32-PND-01\",")
                 + "\"event_type\":\"" + eventType + "\","
                 + "\"seq\":" + String(seq) + ","
                 + "\"battery_mv\":" + String(batteryMv) + "}";

  int code = http.POST(payload);
  http.end();
}
```

- Send `"heartbeat"` every `20-30s` (backend marks device offline after `PENDANT_OFFLINE_SECONDS`, default `45s`).
- Send `"fall"` when your IMU (`BMI270` / `MPU6050`) detects impact + orientation change + stillness.
- Send `"sos"` when a physical push button is pressed.

---

## 5. How Fall Detection Works on the Device

1. **Stage 1 (Rule-Based):** Acceleration spike above threshold -> orientation change -> `20-30s` stillness -> `10s` local voice countdown so the elder can cancel false alarms.
2. **Stage 2 (On-Chip Classifier):** Lightweight ML filter trained on volunteer trial data to suppress false positives (e.g., sitting down quickly or dropping the pendant).
3. **Mock / Bench Testing:** Without an IMU, wire a simple push button (or timer) on an ESP32/Arduino to send `"event_type": "fall"` with `"is_test": true` — the dashboard will immediately show a `[TEST]` fall alert and update live via SSE.
