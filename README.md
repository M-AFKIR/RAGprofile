# Mohamed AFKIR — AI-Powered RAG Portfolio

An interactive, full-stack **Hybrid Portfolio + Retrieval-Augmented Generation (RAG) Assistant** built with **Next.js**, **Python**, **ChromaDB**, and the **Gemini API**.

Recruiters and visitors can quickly scan projects, internships, education, and verified certifications on the left—or chat with an AI assistant on the right that answers strictly from indexed CV, Markdown, and PDF files with live token streaming and source citations.

---

## Key Features

- **Hybrid Portfolio UX:** Two-column responsive layout pairing a scannable recruiter view (Projects, Experience & Education, Certificates & Skills, downloadable CV) with one-click **"Ask AI →"** triggers and a live RAG chat panel.
- **Multi-Format Knowledge Base (`pymupdf` + Markdown):** Parses both `.md` files and `.pdf` documents (including embedded GitHub and certificate verification hyperlinks) using Markdown header-aware and recursive text splitting.
- **Conversation Memory with Query Rewriting:** Automatically rewrites follow-up questions (e.g., *"What database did he use in the first one?"*) into standalone search queries before vector retrieval.
- **Live Streaming & Model Fallback:** Streams responses token-by-token over NDJSON (`gemini-3.5-flash-lite` with automatic fallback to `gemini-2.5-flash`).
- **Auto-Syncing Vector Index:** Detects added, updated, or removed files in `backend/src/data/` via SHA-256 hashes on `npm run dev` / `npm run build` (`frontend/scripts/sync-index.mjs`) and refreshes `frontend/data/vector_index.json` automatically.
- **Production Guardrails:** Input length validation (`1–600` chars), sliding-window per-IP rate limiting (`10` requests/minute), and grounded anti-hallucination prompting with source badges.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & Serverless API** | Next.js (App Router, TypeScript), React, Tailwind CSS, `react-markdown` |
| **Ingestion & Vector Pipeline** | Python 3.12 (`uv`), `pymupdf`, LangChain Text Splitters, ChromaDB (`hnsw:space = cosine`) |
| **Embeddings & LLM** | Google Gemini API (`gemini-embedding-001`, `gemini-3.5-flash-lite`, `gemini-2.5-flash`) |
| **Optional Standalone Backend** | FastAPI, Uvicorn, Pydantic |

---

## Project Structure

```text
RAGportfolio/
├── backend/
│   ├── pyproject.toml              # uv project & script entrypoints (backend, ingest)
│   ├── Dockerfile                  # Container config for standalone FastAPI deployment
│   └── src/
│       ├── data/                   # Knowledge base (.md files, CV PDF, certificates/*.pdf)
│       └── backend/
│           ├── filesloader.py      # Markdown & PyMuPDF loader + link extraction + chunking
│           ├── embedding.py        # Gemini embedding manager (gemini-embedding-001)
│           ├── VectorStore.py      # Persistent ChromaDB wrapper (cosine similarity + upsert)
│           ├── RAGRetriever.py     # Top-k retrieval & similarity filtering
│           ├── rag.py              # Query rewriting, grounded prompt, & NDJSON streaming
│           ├── ingest.py           # Indexes data -> ChromaDB + exports frontend/data/vector_index.json
│           ├── api.py              # FastAPI server (/health, /chat, /chat/stream) + rate limiter
│           └── main.py             # CLI chat & --ingest runner
└── frontend/
    ├── scripts/sync-index.mjs      # Auto-syncs backend/src/data changes before dev/build
    ├── data/vector_index.json      # Pre-embedded vector index bundled for Vercel serverless
    ├── lib/ragServer.ts            # Cosine retrieval, query rewrite, rate limit, Gemini SSE stream
    ├── public/Afkir_mohamed_CV_EN.pdf
    └── app/
        ├── api/health/route.ts     # GET /api/health
        ├── api/chat/stream/route.ts# POST /api/chat/stream
        ├── portfolioData.ts        # Structured UI data (projects, internships, certs, skills)
        ├── icon.svg                # Custom MA monogram favicon
        └── page.tsx                # Hybrid Portfolio + RAG Chat UI
```

---

## Quick Start (Local Development)

### 1. Configure your Gemini API key
Create `backend/.env` (or `frontend/.env.local`):
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 2. Run the Next.js App (Frontend + Built-in RAG API)
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:3000**.

> **Optional — Run the Python CLI or FastAPI server directly:**
> ```bash
> cd backend
> uv sync
> uv run ingest                                # Re-index ChromaDB & export vector_index.json
> uv run backend                               # Interactive terminal RAG chat
> uv run uvicorn backend.api:app --reload      # Standalone FastAPI server on :8000
> ```
> To point the frontend at the standalone FastAPI server instead of `/api`, set `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000` in `frontend/.env.local`.

---

## Updating Portfolio Data

1. Add or edit `.md` or `.pdf` files inside `backend/src/data/` (e.g., new certificates in `backend/src/data/certificates/`).
2. Run `uv run ingest` in `backend/` **or** simply run `npm run dev` / `npm run build` in `frontend/`—`sync-index.mjs` detects file changes automatically and updates `frontend/data/vector_index.json`.

---

## Deploying to Vercel

1. Push the repository to GitHub (ensure `backend/.env` is gitignored).
2. Import the repository on [Vercel](https://vercel.com/new) and set **Root Directory** to `frontend`.
3. Add the environment variable:
   - `GEMINI_API_KEY` = your Google AI Studio API key
4. Deploy—Vercel serves both the Next.js UI and the `/api/*` RAG endpoints with zero cold starts.

---

## Author

**Mohamed AFKIR** — Data Science, Big Data & AI Engineering Student (ENSA Agadir)
- Portfolio: [mohamed-afkir.vercel.app](https://mohamed-afkir.vercel.app)
- GitHub: [github.com/M-AFKIR](https://github.com/M-AFKIR)
- LinkedIn: [linkedin.com/in/mohamed-afkir-eng](https://www.linkedin.com/in/mohamed-afkir-eng/)
- Email: [er.afkirmohamed@gmail.com](mailto:er.afkirmohamed@gmail.com)
