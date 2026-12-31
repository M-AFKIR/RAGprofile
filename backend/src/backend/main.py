from backend.filesloader import split_documents, process_all_files
from backend.embedding import EmbeddingManager
from backend.VectorStore import VectorStore
from backend.RAGRetriever import RAGRetriever
from backend.rag import rag_simple
from pathlib import Path
from langchain_google_genai import ChatGoogleGenerativeAI
from dotenv import load_dotenv
import os
import sys


load_dotenv(Path(__file__).resolve().parents[2] / ".env")

gemini_api_key = os.getenv("GEMINI_API_KEY")
if not gemini_api_key:
    raise ValueError("GEMINI_API_KEY not found in .env")

llm = ChatGoogleGenerativeAI(
    model="gemini-3.5-flash-lite",
    api_key=gemini_api_key
    )


def build_index(embedding_manager: EmbeddingManager, vector_store: VectorStore) -> None:
    DATA_DIR = Path(__file__).resolve().parents[1] / "data"
    docs = process_all_files(DATA_DIR)
    chunks = split_documents(docs)
    texts = [chunk.page_content for chunk in chunks]
    embeddings = embedding_manager.generate_embeddings(texts)
    vector_store.clear()
    vector_store.add_documents(chunks, embeddings)


def main() -> None:

    embedding_manager = EmbeddingManager()
    vector_store = VectorStore()

    # Only index when DB is empty or when "--ingest" is passed
    if "--ingest" in sys.argv or vector_store.collection.count() == 0:
        build_index(embedding_manager, vector_store)

    rag_retriever = RAGRetriever(vector_store, embedding_manager)

    print("\nPortfolio AI ready! Type 'exit' to quit.\n")
    while True:
        query = input("You: ").strip()
        if not query:
            continue
        if query.lower() in {"exit", "quit", "q"}:
            break

        result = rag_simple(query, rag_retriever, llm, top_k=8)
        print(f"\nAI: {result['answer']}")
        if result["sources"]:
            print(f"Sources: {', '.join(result['sources'])}\n")


if __name__ == "__main__":
    main()

