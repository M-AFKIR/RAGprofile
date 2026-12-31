import os
from contextlib import asynccontextmanager
from pathlib import Path
import time
from collections import defaultdict, deque
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from langchain_google_genai import ChatGoogleGenerativeAI
from typing import Literal

from backend.embedding import EmbeddingManager
from backend.filesloader import process_all_files, split_documents
from backend.RAGRetriever import RAGRetriever
from backend.VectorStore import VectorStore
from backend.rag import rag_simple, rag_stream

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup: runs ONCE ---
    
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY not found in .env")

    embedding_manager = EmbeddingManager()
    vector_store = VectorStore()
    if vector_store.collection.count() == 0:
        print("Empty vector store detected — building index from src/data/...")
        data_dir = Path(__file__).resolve().parents[1] / "data"
        docs = process_all_files(data_dir)
        chunks = split_documents(docs)
        embeddings = embedding_manager.generate_embeddings(
            [c.page_content for c in chunks]
        )
        vector_store.add_documents(chunks, embeddings)

    app.state.vector_store = vector_store
    app.state.retriever = RAGRetriever(vector_store, embedding_manager)
    primary_llm = ChatGoogleGenerativeAI(
        model="gemini-3.5-flash-lite",
        api_key=api_key,
        max_retries=2,
    )
    fallback_llm = ChatGoogleGenerativeAI(
        model="gemini-2.5-flash",
        api_key=api_key,
        max_retries=2,
    )
    app.state.llm = primary_llm.with_fallbacks([fallback_llm])
    yield
    # --- Shutdown (cleanup if needed) ---


app = FastAPI(title="Mohamed AFKIR Portfolio RAG API", lifespan=lifespan)

# Allow your future frontend (Next.js / React) to call this API
extra_origins = [
    o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *extra_origins,
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


RATE_LIMIT_MAX = 10
RATE_LIMIT_WINDOW = 60.0  # seconds
_ip_requests: dict[str, deque[float]] = defaultdict(deque)


def check_rate_limit(request: Request) -> None:
    forwarded = request.headers.get("x-forwarded-for")
    client_ip = (
        forwarded.split(",")[0].strip()
        if forwarded
        else (request.client.host if request.client else "unknown")
    )

    now = time.monotonic()
    timestamps = _ip_requests[client_ip]

    # Drop timestamps older than 60 seconds
    while timestamps and now - timestamps[0] > RATE_LIMIT_WINDOW:
        timestamps.popleft()

    if len(timestamps) >= RATE_LIMIT_MAX:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded ({RATE_LIMIT_MAX} messages/minute). Please wait a moment.",
        )

    timestamps.append(now)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=600)
    history: list[HistoryMessage] = Field(default_factory=list, max_length=10)


class ChatResponse(BaseModel):
    answer: str
    sources: list[str]



@app.get("/api")
def root():
    return {"message": "Portfolio RAG API is running. Visit /docs to test."}

@app.get("/health")
def health(request: Request):
    count = request.app.state.vector_store.collection.count()
    return {"status": "ok", "chunks": count}


@app.post("/chat", response_model=ChatResponse, dependencies=[Depends(check_rate_limit)])
def chat(body: ChatRequest, request: Request):
    result = rag_simple(
        query=body.message,
        retriever=request.app.state.retriever,
        llm=request.app.state.llm,
        history=[m.model_dump() for m in body.history[-6:]],
        top_k=8,
    )
    return ChatResponse(**result)


@app.post("/chat/stream", dependencies=[Depends(check_rate_limit)])
def chat_stream(body: ChatRequest, request: Request):
    return StreamingResponse(
        rag_stream(
            query=body.message,
            retriever=request.app.state.retriever,
            llm=request.app.state.llm,
            history=[m.model_dump() for m in body.history[-6:]],
            top_k=8,
        ),
        media_type="application/x-ndjson",
    )