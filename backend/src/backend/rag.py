
def extract_text(response) -> str:
    if isinstance(response.content, list):
        return "".join(
            block.get("text", "") for block in response.content if isinstance(block, dict)
        )
    return response.content




def rag_simple(
    query: str,
    retriever,
    llm,
    history: list[dict] | None = None,
    top_k: int = 8,
    score_threshold: float = 0.1,
) -> dict:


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
        return {
            "answer": "I don't have relevant information in Mohamed's portfolio to answer that.",
            "sources": [],
        }

    context = "\n\n".join(
        f"[Source: {d['metadata'].get('source_file')}]\n{d['content']}"
        for d in docs
    )

    

    prompt = f"""You are Mohamed AFKIR's friendly AI portfolio assistant speaking to a recruiter or visitor.

            Rules:
            - Use ONLY the facts in the context below—never invent skills, projects, certificates, or experience.
            - Rephrase and synthesize the information naturally in your own words (do NOT copy bullet points verbatim).
            - When relevant URLs (GitHub repos, Coursera verification links, portfolio, LinkedIn, email) appear in the context, include them as clickable Markdown links like [GitHub](https://...).
            - Never mention "the context", "the provided text", or "documents". Speak naturally.
            - If the answer is not in the context, politely say you don't have that information in Mohamed's portfolio and share his contact email if helpful.

            Conversation History:
            {history_text or "None"}

            Context:
            {context}

            Question: {query}

            Answer:"""

    answer_text = extract_text(llm.invoke(prompt))
    sources = sorted({d["metadata"].get("source_file", "") for d in docs if d.get("metadata")})
    return {"answer": answer_text, "sources": sources}