import numpy as np
from sentence_transformers import SentenceTransformer
import chromadb
from chromadb.config import Settings
import uuid
import os 
from typing import List ,Dict, Any , Tuple
from sklearn.metrics.pairwise import cosine_similarity
from pathlib import Path



class VectorStore :

    def __init__(self , collection_name : str="md_documents" , 
        persist_directory: str = 'chromadb/vector_store'):

        self.collection_name = collection_name
        self.persist_directory = Path(__file__).resolve().parents[2] / "chromadb" / "vector_store"
        self.client =None
        self.collection = None
        self._initialize_store()

    
    def _initialize_store(self):
        try:

            os.makedirs(self.persist_directory,exist_ok=True)
            self.client=chromadb.PersistentClient(path=self.persist_directory)

            self.collection = self.client.get_or_create_collection(
                name = self.collection_name,
                metadata={"hnsw:space": "cosine", "description": "md docs embedding for RAG"}
            )
            print(f"Vector store initialized .Collection : {self.collection_name}")
            print(f"Existing documents in collections : {self.collection.count()}")

        except Exception as e:
            print(f"Error :{e}")
            raise

    def add_documents(self, documents: List[Any], embeddings: np.ndarray):
        """
        Add documents and their embeddings to the vector store
        
        Args:
            documents: List of LangChain documents
            embeddings: Corresponding embeddings for the documents
        """
        if len(documents) != len(embeddings):
            raise ValueError("Number of documents must match number of embeddings")
        
        print(f"Adding {len(documents)} documents to vector store...")
        
        # Prepare data for ChromaDB
        ids = []
        metadatas = []
        documents_text = []
        embeddings_list = []
        
        for i, (doc, embedding) in enumerate(zip(documents, embeddings)):
            # Generate unique ID
            source = doc.metadata.get("source_file", "unknown")
            doc_id = f"{source}_chunk_{i}"
            ids.append(doc_id)
            
            # Prepare metadata
            metadata = dict(doc.metadata)
            metadata['doc_index'] = i
            metadata['content_length'] = len(doc.page_content)
            metadatas.append(metadata)
            
            # Document content
            documents_text.append(doc.page_content)
            
            # Embedding
            embeddings_list.append(embedding.tolist())
        
        # Add to collection
        try:
            self.collection.upsert(
                ids=ids,
                embeddings=embeddings_list,
                metadatas=metadatas,
                documents=documents_text
            )
            print(f"Successfully added {len(documents)} documents to vector store")
            print(f"Total documents in collection: {self.collection.count()}")
            
        except Exception as e:
            print(f"Error adding documents to vector store: {e}")
            raise
    
    def clear(self):
        """Delete and recreate the collection so stale chunks do not persist on re-ingest."""
        try:
            self.client.delete_collection(self.collection_name)
            print(f"Cleared existing collection: {self.collection_name}")
        except Exception:
            pass
        self._initialize_store()

    def search(self, query_embedding: np.ndarray, top_k: int = 3):
        return self.collection.query(
            query_embeddings=[query_embedding.tolist()],
            n_results=top_k,
        )
