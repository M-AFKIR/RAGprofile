"use client";

import { FormEvent, useState } from "react";
import ReactMarkdown from "react-markdown";

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: string[];
};

const STARTER_PROMPTS = [
  "What are Mohamed's projects?",
  "What Big Data and AI skills does he have?",
  "Where does Mohamed study?",
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("http://127.0.0.1:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .slice(-6)
            .map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!res.ok) {
        throw new Error(`API error (${res.status})`);
      }

      const data: { answer: string; sources: string[] } = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "Could not reach the backend API. Make sure FastAPI is running on http://127.0.0.1:8000.",
        },
      ]);
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col p-6">
      <header className="mb-6 border-b border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold">Mohamed AFKIR — Portfolio AI</h1>
        <p className="text-sm text-neutral-400">
          Ask anything about my projects, skills, and education.
        </p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            disabled={loading}
            className="rounded-full border border-neutral-700 px-3 py-1.5 text-xs hover:bg-neutral-800 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <section className="flex-1 space-y-4 overflow-y-auto rounded-xl border border-neutral-800 p-4">
        {messages.length === 0 ? (
          <p className="text-center text-sm text-neutral-500">
            No messages yet. Click a starter question above or type below to test!
          </p>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"
                }`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${msg.role === "user"
                  ? "whitespace-pre-wrap bg-blue-600 text-white"
                  : "bg-neutral-800 text-neutral-100 [&_ul]:list-disc [&_ul]:pl-5 [&_p]:mb-2 last:[&_p]:mb-0 [&_a]:text-blue-400 [&_a]:underline"
                  }`}
              >
                <ReactMarkdown>{msg.content}</ReactMarkdown>
              </div>

              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {msg.sources.map((src) => (
                    <span
                      key={src}
                      className="rounded bg-neutral-900 px-2 py-0.5 text-[11px] text-neutral-400 border border-neutral-700"
                    >
                      Source: {src}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <p className="text-xs text-neutral-400 animate-pulse">Thinking...</p>
        )}
      </section>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about Mohamed's projects, skills, education..."
          className="flex-1 rounded-xl border border-neutral-700 bg-transparent px-4 py-2.5 text-sm outline-none focus:border-blue-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </main>
  );
}
