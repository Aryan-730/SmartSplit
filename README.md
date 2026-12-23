# SmartSplit

Mobile-first bill-splitting web app built with the **MERN stack** (MongoDB, Express, React, Node.js). Currency is **INR**, stored strictly as integer **paise**.

---

## 1. Prerequisites

Install these tools on Windows:
- **Node.js (v18 or v20 LTS)** — https://nodejs.org/
- **MongoDB Community Server** (local) OR **MongoDB Atlas** (free cloud cluster) — https://www.mongodb.com/try/download/community

Check versions in **Windows PowerShell**:
```powershell
node -v
npm -v
mongod --version
```
*(If using MongoDB Atlas, `mongod --version` is not required.)*

---

## 2. Project Folders

- Root: `SmartSplit/`
- Backend API: `SmartSplit/server/`
- Frontend UI: `SmartSplit/client/` *(added in Phase 2)*

---

## 3. Install Dependencies

Run in **Windows PowerShell** from the project root (`SmartSplit`):

```powershell
# Server dependencies
cd server
npm install
cd ..
```

*(Once `client/` is created in Phase 2, also run:)*
```powershell
cd client
npm install
cd ..
```

---

## 4. Environment Variables (`.env`)

In **PowerShell**, copy the example file inside `SmartSplit/server`:

```powershell
cd server
Copy-Item .env.example .env
cd ..
```

Edit `server/.env` (never commit `.env` or share real secrets):

| Variable | Description | Where to get it |
|---|---|---|
| `NODE_ENV` | `development` or `production` | Use `development` locally |
| `PORT` | Backend server port | Default `5000` |
| `MONGODB_URI` | MongoDB connection string | Local: `mongodb://127.0.0.1:27017/smartsplit` or Atlas **Connect → Drivers** URI |
| `JWT_SECRET` | Secret key for signing httpOnly JWT cookies | Generate a long random string (e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | Cookie/JWT lifetime | Default `7d` |
| `CLIENT_URL` | Frontend origin for CORS & email links | Default `http://localhost:5173` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email service for verification & forgot password | Optional in dev; if left blank, emails log to console |

---

## 5. Starting the App (Separate Terminals)

- **Terminal 1 — MongoDB** (skip if using Atlas):
  ```powershell
  mongod
  ```
- **Terminal 2 — Backend Server** (from `SmartSplit/server`):
  ```powershell
  npm run dev
  ```
- **Terminal 3 — Frontend Client** (from `SmartSplit/client`, starting in Phase 2):
  ```powershell
  npm run dev
  ```

---

## 6. Local URLs

- Backend API: `http://localhost:5000`
- Frontend UI *(Phase 2+)*: `http://localhost:5173`

---

## 7. Running Tests

From the project root (`SmartSplit`):
```powershell
npm --prefix server test
```
This runs the unit tests for INR/paise splitting (`money.test.js`) and pairwise balance calculation (`balances.test.js`).

---

## 8. Common Troubleshooting

- **Port already in use (`EADDRINUSE`):**
  Find and stop the process using port `5000` (or `5173`):
  ```powershell
  Get-NetTCPConnection -LocalPort 5000 | Select-Object OwningProcess
  Stop-Process -Id <PID> -Force
  ```
- **Database connection failure (`ECONNREFUSED 127.0.0.1:27017`):**
  Ensure `mongod` is running locally, or verify your MongoDB Atlas IP Access List allows your current IP and that `MONGODB_URI` is correct in `server/.env`.
