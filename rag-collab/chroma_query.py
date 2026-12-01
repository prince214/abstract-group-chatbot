"""
Query-only path against **existing** vectors in Chroma Cloud.

Use this after you have already embedded and uploaded chunks elsewhere.
Does **not** create collections, delete data, or re-embed documents.

Requires ``.env`` (or environment) with:
``CHROMA_API_KEY``, ``CHROMA_TENANT``, ``CHROMA_DATABASE``,
``VECTOR_DB_COLLECTION_NAME``, and provider-specific API keys:
``OPENAI_API_KEY`` (openai) or ``GOOGLE_API_KEY`` (gemini).
"""

from __future__ import annotations

import os

import chromadb
from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.vectorstores import VectorStoreRetriever

from providers import Provider, get_embeddings, resolve_collection_name

_DEFAULT_K = 4


def get_chroma_vectorstore(*, provider: Provider = "openai") -> Chroma:
    """Open the existing Chroma Cloud collection (read/query only)."""
    load_dotenv()

    embeddings = get_embeddings(provider)
    chroma_client = chromadb.CloudClient(
        api_key=os.environ["CHROMA_API_KEY"],
        tenant=os.environ["CHROMA_TENANT"],
        database=os.environ["CHROMA_DATABASE"],
    )
    name = resolve_collection_name(provider)

    return Chroma(
        client=chroma_client,
        collection_name=name,
        embedding_function=embeddings,
        create_collection_if_not_exists=False,
    )


def get_chroma_retriever(
    *, provider: Provider = "openai", k: int = _DEFAULT_K
) -> VectorStoreRetriever:
    """Dense retriever over the existing Chroma collection."""
    return get_chroma_vectorstore(provider=provider).as_retriever(
        search_kwargs={"k": k}
    )


def query_chroma(
    question: str, *, provider: Provider = "openai", k: int = _DEFAULT_K
) -> list[Document]:
    """
    Return the top-``k`` chunks most similar to ``question`` (vector search only).
    """
    return get_chroma_vectorstore(provider=provider).similarity_search(
        question, k=k
    )


def print_chroma_results(
    question: str,
    *,
    provider: Provider = "openai",
    k: int = _DEFAULT_K,
    preview_chars: int = 500,
) -> None:
    """Pretty-print retrieval results for quick terminal checks."""
    docs = query_chroma(question, provider=provider, k=k)
    for i, doc in enumerate(docs, start=1):
        print(f"\n--- Result {i} | page={doc.metadata.get('page')} ---")
        print(doc.page_content[:preview_chars])
        print("Metadata:", doc.metadata)


_PROVIDER: Provider = "gemini"
_QUESTION = "What services does Abstract Group provide?"

if __name__ == "__main__":
    print("Provider:", _PROVIDER)
    print("Query:", _QUESTION)
    print_chroma_results(_QUESTION, provider=_PROVIDER)
