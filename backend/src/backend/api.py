import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from langchain_google_genai import ChatGoogleGenerativeAI
from pydantic import BaseModel
from typing import Literal

from backend.embedding import EmbeddingManager
from backend.RAGRetriever import RAGRetriever
from backend.VectorStore import VectorStore
from backend.rag import rag_simple


@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup: runs ONCE ---
    load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY not found in .env")

    embedding_manager = EmbeddingManager()
    vector_store = VectorStore()

    app.state.vector_store = vector_store
    app.state.retriever = RAGRetriever(vector_store, embedding_manager)
    app.state.llm = ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        api_key=api_key,
    )
    yield
    # --- Shutdown (cleanup if needed) ---


app = FastAPI(title="Mohamed AFKIR Portfolio RAG API", lifespan=lifespan)

# Allow your future frontend (Next.js / React) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)




class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

class ChatRequest(BaseModel):
    message: str
    history: list[HistoryMessage] = []

class ChatResponse(BaseModel):
    answer: str
    sources: list[str]


@app.get("/")
def root():
    return {"message": "Portfolio RAG API is running. Visit /docs to test."}

@app.get("/health")
def health(request: Request):
    count = request.app.state.vector_store.collection.count()
    return {"status": "ok", "chunks": count}


@app.post("/chat", response_model=ChatResponse)
def chat(body: ChatRequest, request: Request):
    result = rag_simple(
        query=body.message,
        retriever=request.app.state.retriever,
        llm=request.app.state.llm,
        history=[m.model_dump() for m in body.history[-6:]],
        top_k=6,
    )
    return ChatResponse(**result)