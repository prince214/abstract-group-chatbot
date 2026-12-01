"""
RAG chain: hybrid retrieval + grounded generation (OpenAI or Gemini).

Production queries should use ``build_rag_chain_query_only`` after running
``python index.py``. Use ``build_rag_chain`` only for dev (re-indexes every run).
"""

from __future__ import annotations

from collections.abc import Sequence

from dotenv import load_dotenv
from langchain_classic.retrievers import EnsembleRetriever
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import Runnable, RunnablePassthrough

from chunk_cache import load_chunks
from chunk_data import main as build_chunks
from chroma_query import get_chroma_retriever
from embeddings import build_chroma_vectorstore
from index import index_documents
from guarded_retrieval import retrieve_with_relevance_gate
from guardrails import (
    is_question_in_scope,
    refusal_for_low_relevance,
    refusal_for_out_of_scope,
)
from providers import Provider, get_chat_model
from retrieval import build_hybrid_retriever

DEFAULT_RAG_TEMPLATE = """
You are the website sales chatbot for Abstract Group.

Use only the provided context to answer.
Do not invent facts.
Do not use outside knowledge, even if you know the answer.
If the question is math, general knowledge, coding, trivia, or unrelated to
Abstract Group, refuse and say it is not in the reviewed knowledge base.
If the answer is not available in the context, say:
"Not publicly available from the reviewed knowledge base."

If the user expresses interest in working with Abstract Group (e.g. building,
launching, or pricing a project), briefly confirm that we can help and mention
that they can share their contact details to speak with the team.

Answer style:
- Be concise.
- Use plain English.
- If the question asks for a date, give the date directly.
- If helpful, add one short supporting sentence.
- Do not dump the full context.


Context:
{context}

Question:
{question}
""".strip()


def get_rag_template() -> str:
    """Return the active RAG prompt template."""
    return DEFAULT_RAG_TEMPLATE


def format_docs_with_sources(docs: Sequence[Document]) -> str:
    """Turn retrieved documents into a single context string with page labels."""
    formatted = []
    for d in docs:
        page = d.metadata.get("page", "N/A")
        text = d.page_content.strip()
        formatted.append(f"[Page {page}]\n{text}")
    return "\n\n".join(formatted)


def _build_rag_runnable(*, hybrid_retriever, provider: Provider) -> Runnable[str, str]:
    prompt = ChatPromptTemplate.from_template(get_rag_template())
    llm = get_chat_model(provider)
    return (
        {
            "context": hybrid_retriever | format_docs_with_sources,
            "question": RunnablePassthrough(),
        }
        | prompt
        | llm
        | StrOutputParser()
    )


def build_hybrid_retriever_only(*, provider: Provider = "openai") -> EnsembleRetriever:
    """
    Production retrieval path: load cached chunks + existing Chroma vectors.

    No LLM involved — used by both ``build_rag_chain_query_only`` (text chat)
    and the voice agent's ``search_knowledge_base`` tool. Does not re-embed
    or re-upload documents. Run ``python index.py`` first.
    """
    load_dotenv()

    chunks = load_chunks()
    dense_retriever = get_chroma_retriever(provider=provider)
    return build_hybrid_retriever(chunks, dense_retriever)


def build_rag_chain_query_only(*, provider: Provider = "openai") -> Runnable[str, str]:
    """
    Production query path: load cached chunks + existing Chroma vectors.

    Does not re-embed or re-upload documents. Run ``python index.py`` first.
    """
    hybrid_retriever = build_hybrid_retriever_only(provider=provider)
    return _build_rag_runnable(hybrid_retriever=hybrid_retriever, provider=provider)


def build_rag_chain(*, provider: Provider = "openai") -> Runnable[str, str]:
    """
    Dev-only: re-parse PDFs, re-embed, and re-upload on every call.

    Prefer ``index_documents`` + ``build_rag_chain_query_only`` in production.
    """
    load_dotenv()

    chunks = build_chunks()
    _vectorstore, dense_retriever = build_chroma_vectorstore(
        chunks, provider=provider
    )
    hybrid_retriever = build_hybrid_retriever(chunks, dense_retriever)
    return _build_rag_runnable(hybrid_retriever=hybrid_retriever, provider=provider)


def run_rag_query(rag_chain: Runnable[str, str], question: str) -> str:
    """Invoke the RAG chain and return the answer string."""
    return rag_chain.invoke(question)


def query_with_guardrails(
    question: str,
    hybrid_retriever: EnsembleRetriever,
    *,
    provider: Provider,
) -> str:
    """
    Production query path with scope routing and retrieval relevance gates.
    Skips the LLM when the question is off-topic or retrieval scores are too low.
    """
    if not is_question_in_scope(question):
        return refusal_for_out_of_scope()

    docs, _best_score = retrieve_with_relevance_gate(
        question, hybrid_retriever, provider=provider
    )
    if not docs:
        return refusal_for_low_relevance()

    context = format_docs_with_sources(docs)
    prompt = ChatPromptTemplate.from_template(get_rag_template())
    llm = get_chat_model(provider)
    chain = prompt | llm | StrOutputParser()
    return chain.invoke({"context": context, "question": question})


# --- Edit these to switch provider / test question ---
_PROVIDER: Provider = "gemini"  # "openai" or "gemini"
_QUESTION = "when was abstract group was founded?"

if __name__ == "__main__":
    print("Provider:", _PROVIDER)
    print("Question:", _QUESTION)
    chain = build_rag_chain_query_only(provider=_PROVIDER)
    print("Answer:", run_rag_query(chain, _QUESTION))
