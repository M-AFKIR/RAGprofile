import sys
from pathlib import Path

# Make src/backend importable when Hugging Face runs `python app.py`
sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

import gradio as gr
import uvicorn
from backend.api import app as fastapi_app
from backend.rag import rag_simple


def ask_portfolio(question: str) -> str:
    if not question or not question.strip():
        return "Ask a question about Mohamed AFKIR's projects, internships, skills, or certifications."
    result = rag_simple(
        query=question.strip(),
        retriever=fastapi_app.state.retriever,
        llm=fastapi_app.state.llm,
        top_k=8,
    )
    sources = ", ".join(result["sources"]) if result["sources"] else "None"
    return f"{result['answer']}\n\n---\n*Sources: {sources}*"


demo = gr.Interface(
    fn=ask_portfolio,
    inputs=gr.Textbox(
        label="Ask about Mohamed AFKIR",
        placeholder="What Big Data and Kafka projects has Mohamed built?",
    ),
    outputs=gr.Markdown(label="Answer"),
    title="Mohamed AFKIR — Portfolio RAG API",
    description="FastAPI + ChromaDB + Gemini RAG backend. Custom endpoints active at /health, /chat, and /chat/stream.",
)

app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
