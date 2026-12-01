from typing import Sequence

import os

import chromadb
from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.vectorstores import VectorStoreRetriever

from providers import Provider, get_embeddings, resolve_collection_name


def build_chroma_vectorstore(
    chunks: Sequence[Document],
    *,
    provider: Provider = "gemini",
    collection_name: str | None = None,
    delete_existing_collection: bool = False,
    retriever_k: int = 4,
    run_smoke_test: bool = False,
    smoke_test_query: str = "What services does Abstract Group provide?",
) -> tuple[Chroma, VectorStoreRetriever]:

    load_dotenv()

    if not chunks:
        raise ValueError("chunks must be non-empty")

    name = resolve_collection_name(provider, collection_name)
    embeddings = get_embeddings(provider)

    chroma_client = chromadb.CloudClient(
        api_key=os.environ["CHROMA_API_KEY"],
        tenant=os.environ["CHROMA_TENANT"],
        database=os.environ["CHROMA_DATABASE"],
    )

    # START:: ONLY FOR DEVELOPMENT (Optional)
    # Delete old collection during development to avoid duplicates
    if delete_existing_collection:
        try:
            chroma_client.delete_collection(name)
            print(f"Deleted old collection: {name}")
        except Exception as e:
            print(f"No existing collection to delete or delete failed: {e}")
    # END:: ONLY FOR DEVELOPMENT

    ids = [chunk.metadata["chunk_id"] for chunk in chunks]

    vectorstore = Chroma.from_documents(
        documents=list(chunks),
        embedding=embeddings,
        client=chroma_client,
        collection_name=name,
        ids=ids,
    )

    dense_retriever = vectorstore.as_retriever(search_kwargs={"k": retriever_k})
    print("Chunks uploaded to Chroma Cloud successfully.")

    if run_smoke_test:
        _print_retrieval_smoke_test(dense_retriever, smoke_test_query)

    return vectorstore, dense_retriever


def _print_retrieval_smoke_test(
    dense_retriever: VectorStoreRetriever, query: str
) -> None:
    results = dense_retriever.invoke(query)
    for i, doc in enumerate(results, start=1):
        print(f"\n--- Result {i} ---")
        print(doc.page_content[:500])
        print("Metadata:", doc.metadata)


if __name__ == "__main__":
    print(
        "Import and call build_chroma_vectorstore(chunks) from another module; "
        "pass your chunked documents and optional flags."
    )
