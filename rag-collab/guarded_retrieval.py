"""
Retrieval with relevance scoring for guardrails (Layer 2).
"""

from __future__ import annotations

from langchain_classic.retrievers import EnsembleRetriever
from langchain_core.documents import Document

from chroma_query import get_chroma_vectorstore
from guardrails import get_min_relevance_score, guardrails_enabled
from providers import Provider


def retrieve_with_relevance_gate(
  question: str,
  hybrid_retriever: EnsembleRetriever,
  *,
  provider: Provider,
  min_score: float | None = None,
) -> tuple[list[Document], float | None]:
  """
  Run hybrid retrieval only when dense similarity passes the threshold.

  Returns (documents, best_dense_score). When guardrails are disabled or the
  score gate passes, documents come from the hybrid retriever. When the gate
  fails, returns an empty list and the best score observed.
  """
  if not guardrails_enabled():
    docs = hybrid_retriever.invoke(question)
    if not docs:
      return [], None
    return docs, None

  print("guardrails are enabled")
  threshold = min_score if min_score is not None else get_min_relevance_score()
  vectorstore = get_chroma_vectorstore(provider=provider)
  scored = vectorstore.similarity_search_with_relevance_scores(question, k=4)

  best_score: float | None = scored[0][1] if scored else None

  if not scored or best_score is None or best_score < threshold:
    return [], best_score

  docs = hybrid_retriever.invoke(question)
  if not docs:
    return [], best_score

  return docs, best_score
