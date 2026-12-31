def rag_simple(query: str, retriever, llm, top_k: int = 5, score_threshold: float = 0.1) -> str:
    docs = retriever.retrieve(query, top_k=top_k, score_threshold=score_threshold)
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
            - Use ONLY the facts in the context below—never invent skills, projects, or experience.
            - Rephrase and synthesize the information naturally in your own words (do NOT copy bullet points verbatim).
            - Never mention "the context", "the provided text", or "documents". Speak naturally.
            - If the answer is not in the context, politely say you don't have that information in Mohamed's portfolio and you can contact him.

            Context:
            {context}

            Question: {query}

            Answer:"""

    response = llm.invoke(prompt)

    if isinstance(response.content, list):
        answer_text = "".join(
            block.get("text", "") for block in response.content if isinstance(block, dict)
        )
    else:
        answer_text = response.content

    sources = sorted({d["metadata"].get("source_file", "") for d in docs if d.get("metadata")})
    return {"answer": answer_text, "sources": sources}