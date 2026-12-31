import hashlib
import json
from pathlib import Path

from backend.embedding import EmbeddingManager
from backend.filesloader import process_all_files, split_documents
from backend.VectorStore import VectorStore

BACKEND_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(__file__).resolve().parents[1] / "data"
FRONTEND_INDEX_PATH = BACKEND_ROOT.parent / "frontend" / "data" / "vector_index.json"


def compute_data_file_hashes(data_dir: Path = DATA_DIR) -> dict[str, str]:
    """Compute SHA-256 hashes for all .md and .pdf files in src/data."""
    hashes: dict[str, str] = {}
    for ext in ("*.md", "*.pdf"):
        for file_path in sorted(data_dir.rglob(ext)):
            rel = str(file_path.relative_to(data_dir)).replace("\\", "/")
            digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
            hashes[rel] = digest
    return hashes


def export_vector_index_json(
    vector_store: VectorStore,
    output_path: Path = FRONTEND_INDEX_PATH,
    data_dir: Path = DATA_DIR,
) -> None:
    """Export all indexed chunks + embeddings from ChromaDB to frontend/data/vector_index.json."""
    raw = vector_store.collection.get(
        include=["documents", "metadatas", "embeddings"]
    )
    ids = raw.get("ids") or []
    documents = raw.get("documents") or []
    metadatas = raw.get("metadatas") or []
    embeddings = raw.get("embeddings")

    chunks_out = []
    for i, doc_id in enumerate(ids):
        emb = embeddings[i] if embeddings is not None else []
        emb_list = emb.tolist() if hasattr(emb, "tolist") else list(emb)
        chunks_out.append(
            {
                "id": doc_id,
                "content": documents[i],
                "metadata": metadatas[i] or {},
                "embedding": [round(float(x), 6) for x in emb_list],
            }
        )

    payload = {
        "model": "gemini-embedding-001",
        "chunk_count": len(chunks_out),
        "file_hashes": compute_data_file_hashes(data_dir),
        "chunks": chunks_out,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps(payload, ensure_ascii=False),
        encoding="utf-8",
    )
    size_kb = output_path.stat().st_size / 1024
    print(
        f"Exported {len(chunks_out)} chunks to {output_path} ({size_kb:.1f} KB)"
    )


def build_and_export_index(
    embedding_manager: EmbeddingManager | None = None,
    vector_store: VectorStore | None = None,
) -> tuple[EmbeddingManager, VectorStore]:
    emb = embedding_manager or EmbeddingManager()
    vs = vector_store or VectorStore()

    docs = process_all_files(DATA_DIR)
    chunks = split_documents(docs)
    texts = [chunk.page_content for chunk in chunks]
    embeddings = emb.generate_embeddings(texts)

    vs.clear()
    vs.add_documents(chunks, embeddings)
    export_vector_index_json(vs)
    return emb, vs


def main() -> None:
    build_and_export_index()


if __name__ == "__main__":
    main()
