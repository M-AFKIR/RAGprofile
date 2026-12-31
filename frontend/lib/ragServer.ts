import fs from "node:fs";
import path from "node:path";
import bundledVectorIndex from "@/data/vector_index.json";

export type IndexedChunk = {
  id: string;
  content: string;
  metadata: {
    source_file?: string;
    file_type?: string;
    [key: string]: unknown;
  };
  embedding: number[];
};

type VectorIndexFile = {
  model: string;
  chunk_count: number;
  chunks: IndexedChunk[];
};

export type HistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

const CHAT_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];

// --- Vector Index (bundled for Vercel serverless + live-reloaded in local dev) ---
export function getVectorIndex(): VectorIndexFile {
  if (process.env.NODE_ENV === "development") {
    const indexPath = path.join(process.cwd(), "data", "vector_index.json");
    if (fs.existsSync(indexPath)) {
      return JSON.parse(fs.readFileSync(indexPath, "utf-8")) as VectorIndexFile;
    }
  }
  return bundledVectorIndex as unknown as VectorIndexFile;
}

// --- API Key Loader (Vercel env or local backend/.env fallback) ---
export function getGeminiApiKey(): string {
  if (process.env.GEMINI_API_KEY) {
    return process.env.GEMINI_API_KEY.trim();
  }
  const localBackendEnv = path.resolve(process.cwd(), "..", "backend", ".env");
  if (fs.existsSync(localBackendEnv)) {
    const lines = fs.readFileSync(localBackendEnv, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*GEMINI_API_KEY\s*=\s*(.+)\s*$/);
      if (m) return m[1].replace(/^['"]|['"]$/g, "").trim();
    }
  }
  throw new Error("GEMINI_API_KEY is not configured.");
}

// --- Per-IP Sliding Window Rate Limiter (10 req / 60s) ---
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const ipTimestamps = new Map<string, number[]>();

export function checkRateLimit(clientIp: string): { allowed: boolean; detail?: string } {
  const now = Date.now();
  const timestamps = (ipTimestamps.get(clientIp) || []).filter(
    (t) => now - t <= RATE_LIMIT_WINDOW_MS
  );

  if (timestamps.length >= RATE_LIMIT_MAX) {
    ipTimestamps.set(clientIp, timestamps);
    return {
      allowed: false,
      detail: `Rate limit exceeded (${RATE_LIMIT_MAX} messages/minute). Please wait a moment.`,
    };
  }

  timestamps.push(now);
  ipTimestamps.set(clientIp, timestamps);
  return { allowed: true };
}

// --- Cosine Similarity Retrieval ---
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

async function embedQuery(query: string, apiKey: string): Promise<number[]> {
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: "models/gemini-embedding-001",
        content: { parts: [{ text: query }] },
        taskType: "RETRIEVAL_QUERY",
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Embedding API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { embedding?: { values?: number[] } };
  return data.embedding?.values || [];
}

async function generateTextWithFallback(prompt: string, apiKey: string): Promise<string> {
  let lastError: Error | null = null;
  for (const model of CHAT_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
          }),
        }
      );

      if (!res.ok) {
        throw new Error(`Model ${model} HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const parts = data.candidates?.[0]?.content?.parts || [];
      return parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("");
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError || new Error("All Gemini models failed");
}

export async function prepareRagPrompt(
  query: string,
  history: HistoryMessage[],
  apiKey: string,
  topK = 8,
  scoreThreshold = 0.1
): Promise<{ prompt: string | null; sources: string[] }> {
  let searchQuery = query;
  let historyText = "";

  if (history.length > 0) {
    historyText = history
      .slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n");

    const rewritePrompt = `Given the conversation history and follow-up question, rewrite the follow-up into a short standalone search query about Mohamed AFKIR's portfolio. Return ONLY the rewritten query.

History:
${historyText}

Follow-up question: ${query}
Standalone query:`;

    try {
      const rewritten = (await generateTextWithFallback(rewritePrompt, apiKey)).trim();
      if (rewritten) searchQuery = rewritten;
    } catch {
      searchQuery = query;
    }
  }

  const index = getVectorIndex();
  if (index.chunks.length === 0) {
    return { prompt: null, sources: [] };
  }

  const queryVec = await embedQuery(searchQuery, apiKey);
  const scored = index.chunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryVec, chunk.embedding),
    }))
    .filter((item) => item.score >= scoreThreshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  if (scored.length === 0) {
    return { prompt: null, sources: [] };
  }

  const context = scored
    .map(
      ({ chunk }) =>
        `[Source: ${chunk.metadata?.source_file || "portfolio"}]\n${chunk.content}`
    )
    .join("\n\n");

  const sources = Array.from(
    new Set(
      scored
        .map(({ chunk }) => String(chunk.metadata?.source_file || ""))
        .filter(Boolean)
    )
  ).sort();

  const prompt = `You are Mohamed AFKIR's friendly AI portfolio assistant speaking to a recruiter or visitor.

Rules:
- Use ONLY the facts in the context below—never invent skills, projects, certificates, or experience.
- Rephrase and synthesize the information naturally in your own words (do NOT copy bullet points verbatim).
- When relevant URLs (GitHub repos, certificate verification links, portfolio, LinkedIn, email) appear in the context, include them as clickable Markdown links like [Verify Certificate](https://...).
- Never mention "the context", "the provided text", or "documents". Speak naturally.
- If the answer is not in the context, politely say you don't have that information in Mohamed's portfolio and share his contact email if helpful.

Conversation History:
${historyText || "None"}

Context:
${context}

Question: ${query}

Answer:`;

  return { prompt, sources };
}

export async function* streamGeminiTokensWithFallback(
  prompt: string,
  apiKey: string
): AsyncGenerator<string> {
  let lastError: Error | null = null;

  for (const model of CHAT_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
          }),
        }
      );

      if (!res.ok || !res.body) {
        throw new Error(`Model ${model} HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;

          const parsed = JSON.parse(jsonStr) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string; thought?: boolean }> };
            }>;
          };
          const parts = parsed.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (!part.thought && typeof part.text === "string" && part.text.length > 0) {
              yield part.text;
            }
          }
        }
      }
      return; // Completed successfully
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn(`[RAG Stream] Fallback from ${model}:`, lastError.message);
    }
  }

  throw lastError || new Error("All Gemini streaming models failed");
}
