import os 
from typing import List ,Dict, Any , Tuple
from backend.embedding import EmbeddingManager
from backend.VectorStore import VectorStore



class RAGRetriever:
    def __init__(
        self,
        vector_store: VectorStore | None = None,
        embedding_manager: EmbeddingManager | None = None,
    ):
        self.vector_store = vector_store or VectorStore()
        self.embedding_manager = embedding_manager or EmbeddingManager()

    def retrieve(self, query: str, top_k: int = 5, score_threshold: float = 0.0) -> List[Dict[str, Any]]:
            """
            Retrieve relevant documents for a query
            
            Args:
                query: The search query
                top_k: Number of top results to return
                score_threshold: Minimum similarity score threshold
                
            Returns:
                List of dictionaries containing retrieved documents and metadata
            """

            count = self.vector_store.collection.count()
            if count == 0:
                return []
            n_results = min(top_k, count)
            print(f"Retrieving documents for query: '{query}'")
            print(f"Top K: {n_results}, Score threshold: {score_threshold}")
            
            # Generate query embedding
            query_embedding = self.embedding_manager.generate_embeddings([query])[0]

            
            # Search in vector store
            try:
                results = self.vector_store.collection.query(
                    query_embeddings=[query_embedding.tolist()],
                    n_results=n_results
                )
                
                # Process results
                retrieved_docs = []
                
                if results['documents'] and results['documents'][0]:
                    documents = results['documents'][0]
                    metadatas = results['metadatas'][0]
                    distances = results['distances'][0]
                    ids = results['ids'][0]
                    
                    for i, (doc_id, document, metadata, distance) in enumerate(zip(ids, documents, metadatas, distances)):
                        # Convert distance to similarity score (ChromaDB uses cosine distance)
                        similarity_score = 1 - distance
                        
                        if similarity_score >= score_threshold:
                            retrieved_docs.append({
                                'id': doc_id,
                                'content': document,
                                'metadata': metadata,
                                'similarity_score': similarity_score,
                                'distance': distance,
                                'rank': i + 1
                            })
                    
                    print(f"Retrieved {len(retrieved_docs)} documents (after filtering)")
                else:
                    print("No documents found")
                
                return retrieved_docs
                
            except Exception as e:
                print(f"Error during retrieval: {e}")
                return []
    