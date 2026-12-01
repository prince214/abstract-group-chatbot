"""
Index job: parse PDFs, cache chunks, embed and upload to Chroma Cloud.

Run when PDFs change or when indexing a new provider collection.
"""

from __future__ import annotations

from dotenv import load_dotenv

from chunk_cache import save_chunks
from chunk_data import main as build_chunks
from embeddings import build_chroma_vectorstore
from providers import Provider, resolve_collection_name

# Edit to index a specific provider collection.
_PROVIDER: Provider = "gemini"  # "openai" or "gemini"
_DELETE_EXISTING = False


def index_documents(
    *,
    provider: Provider,
    delete_existing: bool = False,
) -> int:
    """
    Parse PDFs, save chunk cache, and upload embeddings to Chroma.

    Returns the number of chunks indexed.
    """
    load_dotenv()

    chunks = build_chunks(pdf_folder="pdf/Policies")
    cache_path = save_chunks(chunks)
    build_chroma_vectorstore(
        chunks,
        provider=provider,
        delete_existing_collection=delete_existing,
    )

    collection = resolve_collection_name(provider)
    print(f"Indexed {len(chunks)} chunks for provider={provider!r}")
    print(f"Collection: {collection}")
    print(f"Chunk cache: {cache_path}")
    return len(chunks)


if __name__ == "__main__":
    index_documents(provider=_PROVIDER, delete_existing=_DELETE_EXISTING)
