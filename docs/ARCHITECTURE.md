# SafeScan AI — Architecture & Evidence Firewall

## Architectural Pipeline

```
React + Vite Frontend (TS, Tailwind, Recharts, html5-qrcode, jsPDF)
   ↓  (HttpOnly Cookie Auth, REST JSON, Multipart Label Upload)
Express REST API (Helmet, CORS, Rate Limiting, Zod Validation)
   ├── Auth Controller (bcrypt + JWT in HttpOnly cookie)
   ├── Product Lookup (MongoDB Catalog + Open Food Facts API v2)
   ├── OCR Service (Tesseract.js -> Sanitized Editable Text)
   ├── Ingredient Normalizer (CAS / INS / E-Number / Function)
   ├── Regulatory Engine [ISOLATED DETERMINISTIC FIREWALL]
   ├── Trust Score Engine (Evidence Quality 0-100)
   ├── Evidence Research (Curated Sources + Optional Tavily API)
   ├── Structured Explanation Engine (Deterministic Evidence Synthesizer)
   ├── Risk Timeline Engine (ProductSnapshot Diffing)
   └── Report Generator (Neutral Screening Aid + jsPDF Export)
   ↓
MongoDB (Mongoose Models)
```

## Evidence Firewall Guarantee

1. `backend/src/services/regulatoryEngine.ts` has **zero dependencies** on external LLM APIs or Tavily.
2. Explanations are synthesized deterministically from verified facts, unknowns, and retrieved sources without altering any regulatory status or Limit Utilization calculation.
3. Unknown concentrations are **never** inferred from ingredient order and **never** classified as `exceeds_limit`.
4. Prohibited substances never display a percentage utilization ratio.
5. Product labels, OCR text, and web snippets are sanitized as untrusted input via `backend/src/utils/sanitize.ts`.
