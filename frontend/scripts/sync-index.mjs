import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const BACKEND_DIR = path.resolve(FRONTEND_DIR, "..", "backend");
const DATA_DIR = path.join(BACKEND_DIR, "src", "data");
const INDEX_PATH = path.join(FRONTEND_DIR, "data", "vector_index.json");

function loadApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envFiles = [
    path.join(FRONTEND_DIR, ".env.local"),
    path.join(FRONTEND_DIR, ".env"),
    path.join(BACKEND_DIR, ".env"),
  ];
  for (const envPath of envFiles) {
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const match = line.match(/^\s*GEMINI_API_KEY\s*=\s*(.+)\s*$/);
      if (match) {
        return match[1].replace(/^['"]|['"]$/g, "").trim();
      }
    }
  }
  return "";
}

function listDataFiles(dir, baseDir = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listDataFiles(full, baseDir, out);
    } else if (/\.(md|pdf)$/i.test(entry.name)) {
      const rel = path.relative(baseDir, full).replace(/\\/g, "/");
      out.push({ rel, full });
    }
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function splitMarkdownText(content, chunkSize = 1000, overlap = 150) {
  const sections = content.split(/(?=^#{1,3}\s)/m).map((s) => s.trim()).filter(Boolean);
  const chunks = [];
  for (const sec of sections) {
    if (sec.length <= chunkSize) {
      chunks.push(sec);
    } else {
      let start = 0;
      while (start < sec.length) {
        chunks.push(sec.slice(start, start + chunkSize));
        start += chunkSize - overlap;
      }
    }
  }
  return chunks;
}

function extractPdfFallbackText(buffer) {
  const rawLatin = buffer.toString("latin1");
  const links = [...rawLatin.matchAll(/\/URI\s*\(([^)]+)\)/g)].map((m) => m[1]);
  const textParts = [];

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    let decoded = "";
    try {
      decoded = zlib.inflateSync(streamBytes).toString("latin1");
    } catch {
      decoded = match[1];
    }
    for (const tj of decoded.matchAll(/\(([^()]*)\)\s*Tj/g)) {
      if (tj[1].trim()) textParts.push(tj[1]);
    }
    for (const tjArr of decoded.matchAll(/\[([\s\S]*?)\]\s*TJ/g)) {
      const inner = [...tjArr[1].matchAll(/\(([^()]*)\)/g)].map((x) => x[1]).join("");
      if (inner.trim()) textParts.push(inner);
    }
  }

  let combined = textParts.join(" ").replace(/\s+/g, " ").trim();
  if (links.length > 0) {
    combined += "\n\nLinks:\n" + [...new Set(links)].join("\n");
  }
  return combined.trim();
}

async function embedTextsGemini(texts, apiKey) {
  const requests = texts.map((text) => ({
    model: "models/gemini-embedding-001",
    content: { parts: [{ text }] },
    taskType: "RETRIEVAL_DOCUMENT",
  }));

  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini batchEmbedContents failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return (data.embeddings || []).map((e) =>
    (e.values || []).map((v) => Math.round(Number(v) * 1e6) / 1e6)
  );
}

async function main() {
  if (!fs.existsSync(DATA_DIR)) {
    console.log("[RAG Sync] backend/src/data not found, using existing vector_index.json.");
    return;
  }

  const files = listDataFiles(DATA_DIR);
  const currentHashes = {};
  for (const f of files) {
    currentHashes[f.rel] = sha256File(f.full);
  }

  let existing = null;
  if (fs.existsSync(INDEX_PATH)) {
    try {
      existing = JSON.parse(fs.readFileSync(INDEX_PATH, "utf-8"));
    } catch {
      existing = null;
    }
  }

  const savedHashes = existing?.file_hashes || {};
  const changedFiles = files.filter((f) => savedHashes[f.rel] !== currentHashes[f.rel]);
  const deletedFiles = Object.keys(savedHashes).filter((rel) => !(rel in currentHashes));

  if (existing && changedFiles.length === 0 && deletedFiles.length === 0) {
    console.log(
      `[RAG Sync] vector_index.json is up to date (${files.length} files, ${existing.chunk_count} chunks).`
    );
    return;
  }

  console.log(
    `[RAG Sync] Detected data changes (+/${changedFiles.length} updated, -${deletedFiles.length} removed). Syncing index...`
  );

  // Prefer Python pymupdf pipeline locally if backend/.venv exists
  const venvPython = path.join(BACKEND_DIR, ".venv", "bin", "python");
  if (fs.existsSync(venvPython)) {
    const py = spawnSync(venvPython, ["-m", "backend.ingest"], {
      cwd: BACKEND_DIR,
      stdio: "inherit",
    });
    if (py.status === 0) {
      console.log("[RAG Sync] Updated vector_index.json via Python pymupdf pipeline.");
      return;
    }
    console.warn("[RAG Sync] Python ingest failed, falling back to Node Gemini sync...");
  }

  // Cloud / Vercel build fallback (no Python .venv needed)
  const apiKey = loadApiKey();
  if (!apiKey) {
    console.warn(
      "[RAG Sync] GEMINI_API_KEY not set during build; keeping existing vector_index.json."
    );
    return;
  }

  const changedSet = new Set([...changedFiles.map((f) => f.rel), ...deletedFiles]);
  const keptChunks = (existing?.chunks || []).filter(
    (c) => !changedSet.has(c.metadata?.source_file)
  );

  const newChunksMeta = [];
  for (const file of changedFiles) {
    const isMd = file.rel.toLowerCase().endsWith(".md");
    const rawText = isMd
      ? fs.readFileSync(file.full, "utf-8").trim()
      : extractPdfFallbackText(fs.readFileSync(file.full));

    if (!rawText) {
      console.warn(`[RAG Sync] Warning: No text extracted from ${file.rel}`);
      continue;
    }

    const pieces = splitMarkdownText(rawText, 1000, 150);
    pieces.forEach((piece, idx) => {
      newChunksMeta.push({
        id: `${file.rel}_chunk_${idx}`,
        content: piece,
        metadata: {
          source_file: file.rel,
          file_type: isMd ? "md" : "pdf",
          doc_index: idx,
          content_length: piece.length,
        },
      });
    });
  }

  if (newChunksMeta.length > 0) {
    const embeddings = await embedTextsGemini(
      newChunksMeta.map((c) => c.content),
      apiKey
    );
    newChunksMeta.forEach((c, i) => {
      c.embedding = embeddings[i];
    });
  }

  const mergedChunks = [...keptChunks, ...newChunksMeta];
  const payload = {
    model: "gemini-embedding-001",
    chunk_count: mergedChunks.length,
    file_hashes: currentHashes,
    chunks: mergedChunks,
  };

  fs.mkdirSync(path.dirname(INDEX_PATH), { recursive: true });
  fs.writeFileSync(INDEX_PATH, JSON.stringify(payload), "utf-8");
  console.log(
    `[RAG Sync] Synced vector_index.json (${mergedChunks.length} total chunks).`
  );
}

main().catch((err) => {
  console.warn("[RAG Sync] Non-fatal sync warning:", err.message);
});
