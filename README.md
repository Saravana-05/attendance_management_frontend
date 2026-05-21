# AttendAI — Face Recognition Attendance System
> 100% browser-based · No backend · No database server · React + face-api.js + IndexedDB

---

## ⚡ Quick Start

```bash
cd attendance-management-system
npm install
npm run dev
```

Open http://localhost:5173 — **but first download the AI model files below.**

---

## 📦 Step 1 — Download face-api.js Model Files

You need **exactly these files** from:
https://github.com/justadudewhohacks/face-api.js/tree/master/weights

### Files to download (click each → Raw → Save As):

#### ssd_mobilenetv1 (face detector)
- `ssd_mobilenetv1_model-shard1`
- `ssd_mobilenetv1_model-shard2`
- `ssd_mobilenetv1_model-weights_manifest.json`

#### face_landmark_68 (face alignment)
- `face_landmark_68_model-shard1`
- `face_landmark_68_model-weights_manifest.json`

#### face_recognition (128-d encoding)
- `face_recognition_model-shard1`
- `face_recognition_model-shard2`
- `face_recognition_model-weights_manifest.json`

### Where to put them:
```
attendance-management-system/
  public/
    models/
      ssd_mobilenetv1_model-shard1          ← here
      ssd_mobilenetv1_model-shard2
      ssd_mobilenetv1_model-weights_manifest.json
      face_landmark_68_model-shard1
      face_landmark_68_model-weights_manifest.json
      face_recognition_model-shard1
      face_recognition_model-shard2
      face_recognition_model-weights_manifest.json
```

> ⚠️ The app will show an error screen if any model file is missing.

---

## 🗂 Folder Structure

```
src/
  pages/
    AttendancePage.jsx   — Kiosk / webcam screen (route: /)
    AdminPage.jsx        — Register employees (route: /admin)
    LogsPage.jsx         — View & export logs (route: /logs)
  components/
    WebcamView.jsx       — Live webcam + face scanning every 3s
    EmployeeCard.jsx     — Shows matched employee + check-out button
    AttendanceTable.jsx  — Records table
  db/
    indexeddb.js         — All IndexedDB read/write functions
  hooks/
    useFaceApi.js        — Loads all 3 models on startup
  App.jsx                — Router + loading screen + nav
public/
  models/                ← Put model files here
```

---

## 🖥 Pages

### `/` — Attendance Kiosk
- Live webcam feed
- Scans a frame every **3 seconds**
- Matches face against registered employees (threshold **0.5**)
- Auto check-in on first match of the day
- "Check Out" button records logout time
- Unknown faces silently skipped

### `/admin` — Admin Panel
- Upload employee name + photo
- face-api.js extracts 128-d encoding from photo
- Employee list with delete option

### `/logs` — Attendance Logs
- Full history table with date filter
- Export to CSV button

---

## 🔒 Privacy
All data stays **100% in your browser**:
- Face encodings → IndexedDB (never uploaded anywhere)
- Photos → stored as base64 in IndexedDB
- No internet required after models are downloaded

---

## 🛠 Tech Stack
| Library | Version | Purpose |
|---|---|---|
| React | 18 | UI framework |
| face-api.js | 0.22.2 | Face detection + recognition |
| react-webcam | 7.x | Webcam access |
| idb | 8.x | IndexedDB wrapper |
| react-router-dom | 6.x | Client-side routing |
| Tailwind CSS | 3.x | Styling |
| Vite | 5.x | Build tool |
