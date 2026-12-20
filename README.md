# SAHAYAK AI

**A Helping Hand for Everyone.**  
An offline-capable, multilingual public-assistance web platform combining a **live generative botanical type canvas**, **Google Gemini AI (with automatic multi-key failover)**, **Odisha & Central Government scheme/scholarship discovery**, and **multimodal PDF/image document intelligence** in **English**, **Hindi (हिन्दी)**, and **Odia (ଓଡ଼ିଆ)**.

![React](https://img.shields.io/badge/Frontend-React_19_+_Vite_+_TS-1C1C1B?style=flat-square&logo=react)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI_+_SQLite-145C46?style=flat-square&logo=fastapi)
![Gemini](https://img.shields.io/badge/AI-Google_Gemini_API_(Multi--Key)-D9603A?style=flat-square)
![PWA](https://img.shields.io/badge/Offline-PWA_+_Local_Catalog-2E2E2C?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

---

## Why SAHAYAK AI?

Public welfare portals, scholarship circulars, and government PDFs are often fragmented, English-only, or buried in dense legalese. **SAHAYAK AI** brings them into one unified workspace with honest source links, verification dates, voice input/speech playback, and graceful **offline local search** when internet is unavailable.

---

## Routes & Core Features

| Route | Experience | Highlights |
|---|---|---|
| `/` | **Editorial Hero** | Full-viewport loop video hero (`Plus Jakarta Sans`) with offline radial fallback & direct `/app` entry |
| `/app` | **Sahayak Poppy Garden & Inline Q&A** | Generative Playfair Display + Ember canvas where typing grows animated botanicals, butterflies & poppies; press `Ask SAHAYAK` / `Shift+Enter` to stream answers directly in normal text |
| `/app/poster` | **Poster Studio (`1080×1080`)** | 7 looping motion presets (`Breathe`, `Grow & wither`, `Typed`, `Gust`, `Reach`, `Scatter`, `Visitor`), 10 curated palettes, WebM/MP4 recording & PNG frame `.zip` export |
| `/app/assistant` | **AI Assistant** | Full conversational workspace with SSE streaming, grounded scheme/scholarship source pills, Web Speech API voice input + TTS, and multi-turn EN / HI / OR switching |
| `/app/schemes` | **Government Schemes** | 12 curated Odisha & Central schemes with multi-criteria search, income/age/occupation filters, official links, verification badges & preliminary eligibility checker |
| `/app/scholarships` | **Scholarship Finder** | 10 Odisha State (`scholarship.odisha.gov.in`) & Central/NSP scholarships including B.Tech/Technical tracks, income matching & eligibility questionnaire |
| `/app/documents` | **Document Assistant** | Upload PDFs, PNG, JPG, or WEBP (max 10 MB, magic-byte validated). Uses local `pypdf` extraction + Gemini Files API (`> 2 MB`) / inline vision (`<= 2 MB`), page citations & follow-up Q&A |
| `/app/saved` | **Saved Items & History** | Centralized bookmarks across schemes, scholarships, AI answers, document summaries, chat history & search history (Guest Mode or optional JWT sign-in) |

---

## Engineering Highlights

- **Multi-Key Gemini Rotation & Quota Failover**: Supports `GEMINI_API_KEY`, comma-separated `GEMINI_API_KEYS`, and `GEMINI_API_KEY_1`…`GEMINI_API_KEY_10+` strictly in `backend/.env` with round-robin load balancing and automatic cooldowns (`429`, `401`/`403`, `5xx`/timeout) across standard chat, SSE streaming, and Gemini Files API uploads.
- **True Offline Mode + PWA (`public/sw.js`)**:
  - Production builds cache the app shell, JS/CSS bundles, and fonts for offline reloads.
  - When internet or backend is unreachable (including static-only previews), the frontend automatically serves the **12 schemes + 10 scholarships**, eligibility checkers, Saved Items, Conversations, Sahayak Garden, and Poster Studio via `localStorage` + bundled `offlineCatalog.json`.
  - When FastAPI runs locally without internet, `offline_service.py` answers from SQLite and `pypdf`-extracted PDF text while clearly labeling results as **Offline Local Database Mode**.
- **Privacy & Security**: No API keys in React/Vite bundles; magic-byte upload validation; temporary Gemini File API cleanup in `finally`; per-IP sliding-window rate limiting; verification status enforcement (`enforce_verification_status` never fabricates dates).

---

## Architecture

```text
sahayak-ai/
├── .github/workflows/deploy.yml   # Backend CI check + GitHub Pages auto-deploy
├── render.yaml                    # Render Python Web Service blueprint (FastAPI backend)
├── vercel.json                    # Vercel SPA rewrite + PWA headers (React frontend)
├── public/                        # PWA manifest, SVG icon, and offline Service Worker
├── src/
│   ├── components/                # Preserved landing page, modals, FormattedText
│   ├── contexts/                  # Language (en/hi/or), auth, connectivity & saved state
│   ├── data/offlineCatalog.json   # Bundled 12 schemes + 10 scholarships for offline/static mode
│   ├── letterbloom/               # Generative botanical canvas & poster exporter engine
│   ├── locales/                   # English, Hindi, and Odia dictionaries
│   ├── pages/                     # /app routes (Garden, Assistant, Schemes, Scholarships, Docs, Saved, Poster)
│   └── services/                  # Typed API + SSE client & offlineStore fallback
└── backend/
    ├── .env.example               # Single & multi-key Gemini configuration template
    ├── requirements.txt
    └── app/
        ├── api/routes.py          # REST & SSE endpoints
        ├── database/seed.py       # Curated Odisha & Central schemes/scholarships
        └── services/              # Gemini multi-key failover, grounding, offline fallback, PDF security
```

---

## Run Locally

### 1. Configure Gemini API Key(s)

```bash
cd backend
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env` (never committed to Git):

```env
GEMINI_API_KEY=your_primary_key
# Optional additional keys for automatic round-robin & quota failover:
GEMINI_API_KEY_1=your_key_1
GEMINI_API_KEY_2=your_key_2
GEMINI_MODEL=gemini-2.5-flash
```

### 2. Start Backend (FastAPI)

```powershell
# Windows PowerShell (inside backend/)
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

```bash
# macOS / Linux (inside backend/)
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Start Frontend (Vite)

```bash
# From project root (sahayak-ai/)
npm install
npm run dev
```

Open **http://localhost:5173/** (API health at **http://127.0.0.1:8000/api/health**).

---

## Deploy to Render (Backend) + Vercel (Frontend) + GitHub Pages

### A. Push to GitHub

> Confirm `backend/.env` is **not** staged (it is ignored by `.gitignore`).

```bash
cd sahayak-ai
git init
git add .
git commit -m "Initial release: SAHAYAK AI"
git branch -M main
git remote add origin https://github.com/<your-username>/sahayak-ai.git
git push -u origin main
```

### B. Deploy Backend on Render (Free Tier)

1. Go to **https://dashboard.render.com** → **New + → Blueprint** (or **Web Service**) and connect your GitHub repo (`render.yaml` auto-configures `rootDir: backend`, `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and `/api/health`).
2. Add your secret env var(s) in Render **Environment**:
   - `GEMINI_API_KEY` (and optional `GEMINI_API_KEYS=key1,key2,...`)
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
3. Wait for deploy and copy your Render URL (e.g. `https://sahayak-ai-backend.onrender.com`). Check `<render-url>/api/health`.

> **Note:** On Render's free tier, instances spin down after ~15 minutes of inactivity and use an ephemeral filesystem (`sahayak.db` re-seeds the 12 schemes and 10 scholarships on restart). Set `DATABASE_URL` to a managed PostgreSQL database if you need persistent user/document storage in production.

### C. Deploy Frontend on Vercel

1. Go to **https://vercel.com/new** and import your GitHub repository (`vercel.json` is already included).
2. Under **Environment Variables**, add:
   - `VITE_API_BASE_URL` = `https://sahayak-ai-backend.onrender.com` *(your Render URL, no trailing slash)*
3. Click **Deploy**. Update Render's `CORS_ORIGINS` to include your exact `https://your-project.vercel.app` URL and redeploy/save.

### D. Optional: GitHub Pages Static/Offline Demo

- In your GitHub repo, open **Settings → Pages → Source → GitHub Actions**.
- [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically builds & deploys the offline-capable frontend + PWA on every push to `main`.

---

## Disclaimer

Scheme eligibility checks and scholarship matches are **informational aids only** based on stored guidelines and verification dates. Users should always confirm latest eligibility rules and deadlines on the linked official government portals before applying.

## License

Released under the [MIT License](LICENSE).
