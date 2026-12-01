"""
Hybrid retrieval: BM25 + dense (Chroma) via EnsembleRetriever.
"""

from typing import Sequence

from dotenv import load_dotenv
from langchain_classic.retrievers import EnsembleRetriever
from langchain_community.retrievers import BM25Retriever
from langchain_core.documents import Document
from langchain_core.retrievers import BaseRetriever


def build_hybrid_retriever(
    chunks: Sequence[Document],
    dense_retriever: BaseRetriever
) -> EnsembleRetriever:
    """
    Combine BM25 (keyword) and a dense vector retriever (e.g. Chroma).
    """
    load_dotenv()

    if not chunks:
        raise ValueError("chunks must be non-empty for BM25Retriever")

    bm25_retriever = BM25Retriever.from_documents(list(chunks))
    bm25_retriever.k = 4

    return EnsembleRetriever(
        retrievers=[bm25_retriever, dense_retriever],
        weights=[0.5, 0.5],
    )


def run_retrieval_demo(
    hybrid_retriever: BaseRetriever,
    query: str
) -> None:
    docs_found = hybrid_retriever.invoke(query)
    for i, d in enumerate(docs_found[:3], 1):
        print(f"\n--- Result {i} | Page {d.metadata.get('page')} ---")
        print(d.page_content[:500])


if __name__ == "__main__":
    print(
        "Import build_hybrid_retriever(chunks, dense_retriever) from your pipeline "
        "after you have chunks and a dense retriever."
    )
