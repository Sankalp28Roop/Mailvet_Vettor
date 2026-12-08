# MailVet — 100% Local-First AI Career Copilot & Executive Email Analyst

**MailVet** is a zero-server-PII, local-first web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Razorpay (UPI/Cards)**.

All PDF/DOCX/EML parsing, resume storage, job matching, ATS resume tailoring, and Gemini AI calls run **100% client-side inside your browser**—zero resumes, emails, or API keys are ever sent to or logged by our server.

## Product Screenshots

### 1. Full-Landscape Executive Dashboard
![MailVet Full-Landscape Executive Dashboard](./docs/screenshots/dashboard-workspace.jpg)

### 2. BYOK Keys & Privacy Setup Guide
![MailVet BYOK Keys & Privacy Setup Guide](./docs/screenshots/byok-keys-guide.png)

### 3. Student-Friendly Subscription Plans
![MailVet Student-Friendly Subscription Plans](./docs/screenshots/subscription-plans.jpg)

## Zero-Server Local-First Architecture

- **100% Browser-Side Parsing ([src/lib/client-parser.ts](./src/lib/client-parser.ts)):**
  - `.pdf` via `pdfjs-dist` (`/pdf.worker.min.mjs`)
  - `.docx` via `mammoth/mammoth.browser`
  - `.txt`, `.md`, `.eml` via browser `File.text()` + `postal-mime`
- **Local-Only Vault ([src/lib/local-vault.ts](./src/lib/local-vault.ts)):**
  - Parsed resumes, analysis history, and API keys live strictly in `sessionStorage` (with optional opt-in `IndexedDB` / `localStorage` persistence).
  - One-click **"Wipe Local Data"** in the header clears `sessionStorage`, `localStorage`, and `IndexedDB` instantly.
- **Direct Browser-to-Gemini & Offline Ollama ([src/lib/client-gemini.ts](./src/lib/client-gemini.ts)):**
  - Calls `generativelanguage.googleapis.com` directly from the browser using the visitor's Gemini key, OR runs 100% offline via **Local Ollama** (`http://localhost:11434`).
  - Click **"100% Local in Your Browser — Zero Server Uploads"** in the navbar to verify via DevTools → Network tab.
- **Zero-PII Server Routes:**
  - `POST /api/jobs/feed`: Accepts only generic role keywords (e.g., `"frontend intern"`)—never resumes or personal data.
  - `/api/entitlements`, `/api/payments/*`: Razorpay UPI/Card licensing with `PAYMENT_DEMO_MODE=true` support.

## Local Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables (optional):**

   ```bash
   cp .env.example .env.local
   ```

   No `GEMINI_API_KEY` is needed on the server. Keep `PAYMENT_DEMO_MODE=true` to test Razorpay passes locally.

3. **Run the app:**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000), click **"Load Sample Data"** to preview immediately, or add your free Gemini API key / Local Ollama endpoint in **AI Settings**.

## Chrome Extension (`/extension`)

Open `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select [`extension/`](./extension).

## 100% Client-Side Gmail Auto-Scan Setup (4 Steps)

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Library**, and enable the **Gmail API**.
2. Go to **OAuth consent screen** (External), add your app details, and include the read-only scope `https://www.googleapis.com/auth/gmail.readonly`.
3. Go to **Credentials → Create Credentials → OAuth client ID** → select **Web application**. Under **Authorized JavaScript origins**, add `http://localhost:3000` (and your production Vercel URL, e.g. `https://mailvet.vercel.app`).
4. Copy the generated Client ID into `.env.local` as `NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_client_id_here` and restart the server. (Without it, Panel 2 provides a **Demo Inbox Mode** to test filtering locally.)
