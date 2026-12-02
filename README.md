# SafeScan AI

> **Scan. Understand. Verify. Decide.**

An evidence-driven consumer product safety and regulatory awareness platform for food, cosmetics, skincare, haircare, and personal-care products.

> **Disclaimer:** SafeScan AI is an information and screening aid. It is **not** a medical diagnosis system, laboratory testing system, legal advice system, or automatic accusation system.

---

## Key Features

- **Smart Product Scanner:** Live camera barcode scanning (`html5-qrcode`), Open Food Facts API lookup, label image OCR (`tesseract.js`) with editable ingredient extraction, and manual search/entry.
- **Ingredient Intelligence:** Normalizes ingredients to curated CAS / INS / E-number records, categories, and functions without inventing missing concentrations.
- **Deterministic Regulatory Engine & Evidence Firewall:** Isolated rule engine evaluating FSSAI, CDSCO/BIS, and EU 1223/2009 regulations with structured, deterministic evidence explanations (no external AI API key required).
- **Evidence & Trust Score (0–100):** Transparent 5-axis evidence-completeness metric (explicitly labeled as evidence quality, not product safety).
- **Product Risk Timeline:** Tracks ingredient, regulatory, evidence, and trust-score changes across scans over time.
- **Neutral Complaint-Support Report:** Editable, copyable, and PDF-exportable (`jsPDF`) Product Assessment Report with source citations and limitations.
- **Admin / Curator Console:** Role-protected management for adding, updating, versioning, and disabling regulatory rules.

---

## Quick Start

### 1. Configure Environment

Copy `.env.example` to `backend/.env`:

```bash
cp .env.example backend/.env
```

Optional environment variables (backend only):
- `TAVILY_API_KEY`: Enables live authoritative web evidence discovery alongside curated sources.
- `MONGODB_URI`: MongoDB connection string. In development, if no local MongoDB server is running and `ALLOW_IN_MEMORY_DB=true`, the backend starts an ephemeral `mongodb-memory-server` automatically.

### 2. Install & Run Backend

```bash
cd backend
npm install
npm run dev
```

Backend runs on `http://localhost:5000`.

### 3. Install & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

---

## Demo Accounts (Seeded Automatically)

- **Consumer Demo:** `consumer@safescan.demo` / `ConsumerDemo@2026`
- **Regulatory Curator (Admin):** `curator@safescan.demo` / `CuratorAdmin@2026`

## Testing

```bash
cd backend
npm run build
npm test

cd ../frontend
npm run build
```
