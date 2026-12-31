"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  CERTIFICATES,
  EDUCATION,
  EXPERIENCES,
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  STARTER_PROMPTS,
} from "./portfolioData";

type Message = {
  role: "user" | "assistant";
  content: string;
  sources?: string[];
};

type TabKey = "projects" | "experience" | "certs_skills";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "/api";

function formatSourceLabel(src: string): string {
  const base = src.split("/").pop() || src;
  return base.replace(/\.(md|pdf)$/i, "");
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabKey>("projects");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [ragStatus, setRagStatus] = useState<{
    online: boolean;
    chunks: number;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatPanelRef = useRef<HTMLElement | null>(null);

  async function checkHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) throw new Error("Health check failed");
      const data: { status: string; chunks: number } = await res.json();
      setRagStatus({ online: data.status === "ok", chunks: data.chunks });
    } catch {
      setRagStatus({ online: false, chunks: 0 });
    }
  }

  useEffect(() => {
    checkHealth();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(text: string, scrollToChat = false) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    if (scrollToChat) {
      chatPanelRef.current?.scrollIntoView({ behavior: "smooth" });
    }

    const recentHistory = messages
      .slice(-6)
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

        try {
      const res = await fetch(`${API_BASE}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: recentHistory,
        }),
      });

      if (res.status === 429) {
        throw new Error("RATE_LIMIT");
      }
      if (!res.ok || !res.body) {
        throw new Error(`API error (${res.status})`);
      }

      setRagStatus((prev) =>
        prev?.online ? prev : { online: true, chunks: prev?.chunks || 27 }
      );

      // Add an empty assistant message that we fill live as tokens arrive
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "", sources: [] },
      ]);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);

          if (event.type === "sources") {
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last?.role === "assistant") {
                updated[updated.length - 1] = { ...last, sources: event.sources };
              }
              return updated;
            });
          } else if (event.type === "token") {
            setLoading(false); // hide bouncing dots once text starts appearing
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last?.role === "assistant") {
                updated[updated.length - 1] = {
                  ...last,
                  content: last.content + event.content,
                };
              }
              return updated;
            });
          }
        }
      }
    } catch (err) {
      const isRateLimit = err instanceof Error && err.message === "RATE_LIMIT";
      if (!isRateLimit) setRagStatus({ online: false, chunks: 0 });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: isRateLimit
            ? "You've reached the rate limit (10 messages/minute). Please wait a moment and try again."
            : "Could not reach the RAG API. Please check your GEMINI_API_KEY configuration and try again.",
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
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100 selection:bg-blue-500/30">
      {/* Subtle ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[32rem] w-[32rem] rounded-full bg-blue-600/10 blur-3xl" />
        <div className="absolute right-0 bottom-0 h-[32rem] w-[32rem] rounded-full bg-emerald-500/5 blur-3xl" />
      </div>

      <div className="relative grid min-h-screen w-full grid-cols-1 gap-5 p-4 sm:p-5 lg:h-screen lg:grid-cols-12 lg:gap-6 lg:overflow-hidden lg:p-6">
        {/* LEFT COLUMN: Quick-Scan Portfolio */}
        <aside className="flex flex-col gap-5 lg:col-span-5 xl:col-span-5 lg:h-full lg:overflow-hidden">
          {/* Profile Hero Card */}
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6 backdrop-blur">
            <div className="mb-3.5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-sm font-medium text-emerald-300">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
              {PROFILE.availability}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-400/40 bg-gradient-to-br from-zinc-800 to-zinc-950 text-xl font-extrabold tracking-tight text-white shadow-inner">
                MA
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {PROFILE.name}
                </h1>
                <p className="mt-1 text-base font-medium text-blue-400 sm:text-lg">
                  {PROFILE.role}
                </p>
                <p className="mt-0.5 text-sm text-zinc-400">{PROFILE.school}</p>
              </div>
            </div>

            <p className="mt-3.5 text-base leading-relaxed text-zinc-300">
              {PROFILE.bio}
            </p>

            {/* Quick Action Links */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href={PROFILE.cvPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16v-8m0 8l-3-3m3 3l3-3M4 20h16"
                  />
                </svg>
                Download CV
              </a>

              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-800/60 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
              >
                GitHub
              </a>

              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-800/60 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
              >
                LinkedIn
              </a>

              <a
                href={`mailto:${PROFILE.email}`}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-800/60 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
              >
                Email
              </a>
            </div>
          </div>

          {/* Navigation Tabs + Scrollable Portfolio Content */}
          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/40 backdrop-blur">
            <div className="flex border-b border-zinc-800/80 p-2">
              {(
                [
                  { id: "projects", label: `Projects (${PROJECTS.length})` },
                  { id: "experience", label: "Experience & Education" },
                  { id: "certs_skills", label: "Certificates & Skills" },
                ] as { id: TabKey; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    activeTab === tab.id
                      ? "bg-zinc-800 text-white shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {activeTab === "projects" &&
                PROJECTS.map((project) => (
                  <div
                    key={project.title}
                    className="group rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-5 transition hover:border-zinc-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <h3 className="text-base font-semibold text-zinc-100 sm:text-lg">
                        {project.title}
                      </h3>
                      <div className="flex shrink-0 items-center gap-2">
                        {project.repoUrl && (
                          <a
                            href={project.repoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
                          >
                            GitHub ↗
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => sendMessage(project.aiPrompt, true)}
                          disabled={loading}
                          className="rounded-lg bg-blue-600/15 px-3 py-1.5 text-xs font-semibold text-blue-300 transition hover:bg-blue-600/25 disabled:opacity-50"
                        >
                          Ask AI →
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
                      {project.summary}
                    </p>

                    <div className="mt-3.5 flex flex-wrap gap-2">
                      {project.stack.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-lg bg-zinc-800/90 px-2.5 py-1 text-xs font-medium text-zinc-200"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}

              {activeTab === "experience" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="mb-3 text-xs font-semibold tracking-wider text-zinc-400 uppercase sm:text-sm">
                      Internships
                    </h3>
                    <div className="space-y-3.5">
                      {EXPERIENCES.map((exp) => (
                        <div
                          key={`${exp.company}-${exp.period}`}
                          className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2.5">
                            <div>
                              <h4 className="text-base font-semibold text-white sm:text-lg">
                                {exp.role}
                              </h4>
                              <p className="mt-0.5 text-sm text-blue-400">
                                {exp.company} ·{" "}
                                <span className="text-zinc-400">
                                  {exp.period}
                                </span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => sendMessage(exp.aiPrompt, true)}
                              disabled={loading}
                              className="rounded-lg bg-blue-600/15 px-3 py-1.5 text-xs font-semibold text-blue-300 transition hover:bg-blue-600/25 disabled:opacity-50"
                            >
                              Ask AI →
                            </button>
                          </div>
                          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
                            {exp.highlights.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 text-xs font-semibold tracking-wider text-zinc-400 uppercase sm:text-sm">
                      Education
                    </h3>
                    <div className="space-y-3">
                      {EDUCATION.map((edu) => (
                        <div
                          key={edu.degree}
                          className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4"
                        >
                          <h4 className="text-sm font-semibold text-zinc-100 sm:text-base">
                            {edu.degree}
                          </h4>
                          <p className="mt-1 text-sm text-zinc-400">
                            {edu.school} · {edu.period}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4">
                    <h4 className="text-sm font-semibold text-zinc-100 sm:text-base">
                      Competitive Programming & Leadership
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                      Team Leader for &ldquo;first_try&rdquo; (1st ed.) and
                      &ldquo;O(n!)&rdquo; (2nd ed.) at South Coding Cup (Code212,
                      ENSA Agadir). Active problem solver on Codeforces &
                      LeetCode in Python and C.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "certs_skills" && (
                <div className="space-y-6">
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase sm:text-sm">
                        Verified Certifications
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          sendMessage(
                            "List all of Mohamed's certifications (including Claude 101 and Coursera) and what skills they cover.",
                            true
                          )
                        }
                        disabled={loading}
                        className="text-xs font-semibold text-blue-400 hover:text-blue-300 sm:text-sm"
                      >
                        Ask AI about certs →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {CERTIFICATES.map((cert) => (
                        <div
                          key={cert.credentialId}
                          className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4"
                        >
                          <div>
                            <h4 className="text-sm font-semibold text-zinc-100 sm:text-base">
                              {cert.title}
                            </h4>
                            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
                              {cert.issuer} · {cert.date} · ID:{" "}
                              <span className="font-mono text-zinc-300">
                                {cert.credentialId}
                              </span>
                            </p>
                          </div>
                          <a
                            href={cert.verifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                          >
                            Verify ↗
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 text-xs font-semibold tracking-wider text-zinc-400 uppercase sm:text-sm">
                      Technical Skills
                    </h3>
                    <div className="space-y-3">
                      {SKILL_GROUPS.map((group) => (
                        <div
                          key={group.category}
                          className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-4"
                        >
                          <h4 className="mb-2.5 text-sm font-semibold text-zinc-200">
                            {group.category}
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {group.items.map((skill) => (
                              <span
                                key={skill}
                                className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 sm:text-sm"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* RIGHT COLUMN: RAG AI Assistant */}
        <main
          ref={chatPanelRef}
          className="flex h-[700px] flex-col overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/60 backdrop-blur lg:col-span-7 xl:col-span-7 lg:h-full"
        >
          {/* Chat Header */}
          <header className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600/20 text-base font-bold text-blue-400">
                AI
              </div>
              <div>
                <h2 className="text-base font-semibold text-white sm:text-lg">
                  Ask Mohamed&apos;s Portfolio AI
                </h2>
                <button
                  type="button"
                  onClick={checkHealth}
                  title="Click to re-check RAG backend health"
                  className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200 sm:text-sm"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      ragStatus === null
                        ? "bg-zinc-500"
                        : ragStatus.online
                          ? "bg-emerald-400"
                          : "bg-amber-400"
                    }`}
                  />
                  {ragStatus === null
                    ? "Checking RAG backend..."
                    : ragStatus.online
                      ? `Grounded on CV & Certificates · ${ragStatus.chunks} indexed chunks`
                      : "RAG API offline"}
                </button>
              </div>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                disabled={loading}
                className="rounded-xl border border-zinc-700/80 px-3.5 py-1.5 text-sm font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white disabled:opacity-50"
              >
                Clear
              </button>
            )}
          </header>

          {/* Messages Area */}
          <section className="flex-1 space-y-5 overflow-y-auto p-6">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center">
                <div className="mx-auto max-w-xl text-center">
                  <p className="text-lg font-semibold text-zinc-100 sm:text-xl">
                    Grounded RAG Assistant
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400 sm:text-base">
                    Every answer is retrieved directly from Mohamed&apos;s CV,
                    project docs, and verified certificates—with source
                    citations and follow-up memory.
                  </p>
                </div>

                <div className="mx-auto mt-6 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      disabled={loading}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 text-left text-sm leading-snug text-zinc-200 transition hover:border-blue-500/50 hover:bg-zinc-800/80 hover:text-white disabled:opacity-50 sm:text-[15px]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages
                .filter((msg) => msg.role === "user" || msg.content.length > 0)
                .map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-base leading-relaxed ${
                      msg.role === "user"
                        ? "whitespace-pre-wrap bg-blue-600 text-white"
                        : "border border-zinc-800 bg-zinc-900/90 text-zinc-100 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_p]:mb-2.5 last:[&_p]:mb-0 [&_strong]:font-semibold [&_strong]:text-white [&_code]:rounded [&_code]:bg-zinc-800 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm [&_a]:font-medium [&_a]:text-blue-400 [&_a]:underline hover:[&_a]:text-blue-300"
                    }`}
                  >
                    {msg.role === "user" ? (
                      msg.content
                    ) : (
                      <ReactMarkdown
                        components={{
                          a: ({ ...props }) => (
                            <a
                              {...props}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          ),
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    )}
                  </div>

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
                      <span className="text-xs font-medium tracking-wide text-zinc-500 uppercase">
                        Sources:
                      </span>
                      {msg.sources.map((src) => (
                        <span
                          key={src}
                          title={src}
                          className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-300"
                        >
                          {formatSourceLabel(src)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-start">
                <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-5 py-3.5 text-sm text-zinc-400">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:-0.2s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:-0.1s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400" />
                  <span className="ml-1">Retrieving & thinking...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </section>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-zinc-800/80 bg-zinc-950/50 p-4"
          >
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about projects, Kafka/Spark, internships, certificates..."
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-5 py-3.5 text-base text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="rounded-xl bg-blue-600 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Send
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}