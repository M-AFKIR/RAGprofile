import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getGeminiApiKey,
  HistoryMessage,
  prepareRagPrompt,
  streamGeminiTokensWithFallback,
} from "@/lib/ragServer";

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const clientIp = forwarded ? forwarded.split(",")[0].trim() : "local";

  const limit = checkRateLimit(clientIp);
  if (!limit.allowed) {
    return NextResponse.json({ detail: limit.detail }, { status: 429 });
  }

  let body: { message?: unknown; history?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: "Invalid JSON body" }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message.length < 1 || message.length > 600) {
    return NextResponse.json(
      { detail: "Message must be between 1 and 600 characters." },
      { status: 422 }
    );
  }

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const history: HistoryMessage[] = rawHistory
    .filter(
      (m): m is { role: "user" | "assistant"; content: string } =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.length > 0 &&
        m.content.length <= 2000
    )
    .map((m) => ({ role: m.role, content: m.content }));

  let apiKey: string;
  try {
    apiKey = getGeminiApiKey();
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Missing API key" },
      { status: 500 }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      };

      try {
        const { prompt, sources } = await prepareRagPrompt(
          message,
          history,
          apiKey
        );
        send({ type: "sources", sources });

        if (!prompt) {
          send({
            type: "token",
            content:
              "I don't have relevant information in Mohamed's portfolio to answer that.",
          });
          send({ type: "done" });
          controller.close();
          return;
        }

        for await (const token of streamGeminiTokensWithFallback(
          prompt,
          apiKey
        )) {
          send({ type: "token", content: token });
        }
      } catch (err) {
        console.error("[RAG API Error]:", err);
        send({
          type: "token",
          content:
            "The AI model is experiencing temporary high traffic right now—please try again in a few seconds.",
        });
      } finally {
        send({ type: "done" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
