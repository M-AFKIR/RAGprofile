import os
from pathlib import Path
import numpy as np
from dotenv import load_dotenv
from langchain_google_genai import GoogleGenerativeAIEmbeddings


class EmbeddingManager:
    def __init__(self, model_name: str = "gemini-embedding-001"):
        load_dotenv(Path(__file__).resolve().parents[2] / ".env")
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise ValueError("GEMINI_API_KEY not found in .env")

        self.model_name = model_name
        print(f"Initializing Gemini embedding model: {self.model_name}")
        self.model = GoogleGenerativeAIEmbeddings(
            model=self.model_name,
            api_key=api_key,
        )

    def generate_embeddings(self, texts: list[str]) -> np.ndarray:
        print(f"Generating embeddings for {len(texts)} text(s)...")
        if len(texts) == 1:
            # Single text = user query
            vec = self.model.embed_query(texts[0])
            embeddings = np.array([vec], dtype=np.float32)
        else:
            # Multiple texts = document chunks during --ingest
            vecs = self.model.embed_documents(texts)
            embeddings = np.array(vecs, dtype=np.float32)

        print(f"Generated embeddings with shape: {embeddings.shape}")
        return embeddings