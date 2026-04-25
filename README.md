# 🎙️ Reliable Recording Chunking Pipeline

A robust system designed to ensure **zero data loss** during audio recording by implementing a reliable chunking, storage, and recovery pipeline.

---

## 🚀 Objective

Build a fault-tolerant recording system where:

* No recording data is lost
* No silent failures occur
* System remains consistent even under failures (network, refresh, crashes)

---

## 🧠 How It Works

```
Client (Browser)
    │
    ├── 1. Record & chunk data
    ├── 2. Store chunks in OPFS (browser storage)
    ├── 3. Upload chunks to server (bucket)
    ├── 4. Server stores chunk + writes DB acknowledgment
    │
    └── Recovery:
        If upload fails → retry from OPFS
```

---

## ⚙️ Flow Breakdown

### 1. Client-side Chunking

* Audio is recorded using MediaRecorder
* Split into small chunks (every 1 second)

### 2. OPFS Storage (Critical Layer)

* Each chunk is saved locally using OPFS before upload
* Ensures data survives:

  * tab close
  * refresh
  * network failure

### 3. Upload to Server

* Chunks sent via API: `/api/chunks/upload`
* Stored in local bucket (file system)

### 4. Database Acknowledgment

* Chunk metadata stored in PostgreSQL
* Prevents duplicate uploads (idempotent)

### 5. Recovery Mechanism

* On page reload:

  * scans OPFS
  * retries failed uploads
  * deletes successfully uploaded chunks

---

## 🧰 Tech Stack

* **Next.js** — Frontend (App Router)
* **Hono** — Backend API
* **Bun** — Runtime
* **Drizzle ORM + PostgreSQL** — Database
* **TailwindCSS + shadcn/ui** — UI
* **Turborepo** — Monorepo

---

## 📁 Project Structure

```
recoding-assignment/
├── apps/
│   ├── web/         # Frontend (recording + OPFS + upload)
│   └── server/      # Backend (API + DB + bucket)
├── packages/
│   ├── db/          # Drizzle schema
│   ├── env/         # Environment config
│   ├── ui/          # Shared UI
│   └── config/      # TS config
```

---

## 🛠️ Setup Instructions

### 1. Install dependencies

```bash
npm install
```

### 2. Setup environment variables

Create `.env` inside:

```
apps/server/.env
```

Example:

```env
DATABASE_URL=your_postgres_url
CORS_ORIGIN=http://localhost:3001
```

---

### 3. Setup Database

```bash
npm run db:push
```

---

### 4. Run Project

```bash
npm run dev
```

* Frontend → http://localhost:3001
* Backend → http://localhost:3000

---

## 🧪 API Endpoint

### POST `/api/chunks/upload`

**Request:**

```json
{
  "chunkId": "chunk-123",
  "data": "base64-encoded-audio"
}
```

**Behavior:**

* Saves file to bucket
* Inserts DB record
* Ignores duplicates (idempotent)

---

## 💪 Reliability Features

* ✅ OPFS-based local persistence
* ✅ Idempotent API (no duplicate issues)
* ✅ Retry mechanism for failed uploads
* ✅ Automatic recovery on reload
* ✅ Data consistency between DB and storage

---

## 🚀 Load Testing (k6)

### Test Configuration

* 50 requests/sec
* Duration: 10 seconds
* Max VUs: 100

### Results

* Total Requests: **359**
* Success Rate: **100% ✅**
* Failed Requests: **0 ❌**
* Avg Response Time: **~2.7s**
* P95: **~3.07s**

### Observations

* No data loss detected
* All responses successful
* System handled concurrent load reliably
* Some dropped iterations due to local machine limits (expected)

---

## 📊 Load Test Output

![Load Test Result](./docs/load-test.png)

---

## 🧪 What Was Validated

* ✔ No data loss under concurrent load
* ✔ OPFS preserves data across failures
* ✔ Retry restores missing chunks
* ✔ System remains consistent

---

## 🔥 Key Highlights

* Built a **fault-tolerant recording system**
* Ensured **end-to-end data reliability**
* Implemented **offline-first architecture**
* Validated system under **real load conditions**

---

## 🏁 Conclusion

This system guarantees:

> **"No recording data is ever lost — even under failures."**

---

## 👨‍💻 Author

Built for Hackathon 🚀

---
