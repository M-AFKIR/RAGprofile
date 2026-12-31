import json


def extract_text(response) -> str:
    content = getattr(response, "content", "")
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, dict):
                parts.append(block.get("text", ""))
            elif isinstance(block, str):
                parts.append(block)
        return "".join(parts)
    return str(content)


def _prepare_rag(
    query: str,
    retriever,
    llm,
    history: list[dict] | None = None,
    top_k: int = 8,
    score_threshold: float = 0.1,
) -> tuple[str | None, list[str]]:
    search_query = query
    history_text = ""
    if history:
        history_text = "\n".join(
            f"{m['role'].capitalize()}: {m['content']}" for m in history[-6:]
        )
        rewrite_prompt = f"""Given the conversation history and follow-up question, rewrite the follow-up into a short standalone search query about Mohamed AFKIR's portfolio. Return ONLY the rewritten query.

History:
{history_text}

Follow-up question: {query}
Standalone query:"""
        search_query = extract_text(llm.invoke(rewrite_prompt)).strip() or query
        print(f"Rewritten search query: '{search_query}'")

    docs = retriever.retrieve(search_query, top_k=top_k, score_threshold=score_threshold)
    if not docs:
        return None, []

    context = "\n\n".join(
        f"[Source: {d['metadata'].get('source_file')}]\n{d['content']}"
        for d in docs
    )

    prompt = f"""You are Mohamed AFKIR's friendly AI portfolio assistant speaking to a recruiter or visitor.

Rules:
- Use ONLY the facts in the context below—never invent skills, projects, certificates, or experience.
- Rephrase and synthesize the information naturally in your own words (do NOT copy bullet points verbatim).
- When relevant URLs (GitHub repos, certificate verification links, portfolio, LinkedIn, email) appear in the context, include them as clickable Markdown links like [Verify Certificate](https://...).
- Never mention "the context", "the provided text", or "documents". Speak naturally.
- If the answer is not in the context, politely say you don't have that information in Mohamed's portfolio and share his contact email if helpful.

Conversation History:
{history_text or "None"}

Context:
{context}

Question: {query}

Answer:"""

    sources = sorted({d["metadata"].get("source_file", "") for d in docs if d.get("metadata")})
    return prompt, sources


def rag_simple(
    query: str,
    retriever,
    llm,
    history: list[dict] | None = None,
    top_k: int = 8,
    score_threshold: float = 0.1,
) -> dict:
    prompt, sources = _prepare_rag(query, retriever, llm, history, top_k, score_threshold)
    if prompt is None:
        return {
            "answer": "I don't have relevant information in Mohamed's portfolio to answer that.",
            "sources": [],
        }
    return {"answer": extract_text(llm.invoke(prompt)), "sources": sources}


def rag_stream(
    query: str,
    retriever,
    llm,
    history: list[dict] | None = None,
    top_k: int = 8,
    score_threshold: float = 0.1,
):
    prompt, sources = _prepare_rag(query, retriever, llm, history, top_k, score_threshold)
    yield json.dumps({"type": "sources", "sources": sources}) + "\n"

    if prompt is None:
        yield json.dumps({
            "type": "token",
            "content": "I don't have relevant information in Mohamed's portfolio to answer that.",
        }) + "\n"
        yield json.dumps({"type": "done"}) + "\n"
        return

    try:
            for chunk in llm.stream(prompt):
                text = extract_text(chunk)
                if text:
                    yield json.dumps({"type": "token", "content": text}) + "\n"
    except Exception as e:
            print(f"LLM stream error: {e}")
            yield json.dumps({
                "type": "token",
                "content": "The AI model is experiencing high traffic right now—please try again in a few seconds.",
            }) + "\n"


    yield json.dumps({"type": "done"}) + "\n"