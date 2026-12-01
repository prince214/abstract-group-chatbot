"""Persist chunked documents for BM25 retrieval without re-parsing PDFs."""

from __future__ import annotations

import os
import pickle
from pathlib import Path
from typing import Sequence

from langchain_core.documents import Document

DEFAULT_CHUNKS_PATH = Path("data/chunks.pkl")
CHUNK_PATH_ENV_VAR = "LOAD_CHUNK_PATH"


def _resolve_chunks_path(path: Path | str) -> Path:
    """
    Resolve the chunk cache file path.

    When ``LOAD_CHUNK_PATH`` is set in the environment (e.g. in ``.env``),
    that value wins so ``index.py`` and the API both read/write the same cache
    without code changes. Otherwise uses the explicit ``path`` argument.
    """
    env_path = os.environ.get(CHUNK_PATH_ENV_VAR)
    if env_path:
        return Path(env_path)
    return Path(path)


def save_chunks(
    chunks: Sequence[Document],
    path: Path | str = DEFAULT_CHUNKS_PATH,
) -> Path:
    """Save chunked documents to disk. Returns the path written."""
    path = _resolve_chunks_path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as f:
        pickle.dump(list(chunks), f)
    return path


def load_chunks(path: Path | str = DEFAULT_CHUNKS_PATH) -> list[Document]:
    """Load cached chunks. Run ``python index.py`` first if missing."""
    path = _resolve_chunks_path(path)
    if not path.exists():
        raise FileNotFoundError(
            f"Chunk cache not found at {path}. "
            "Run `python index.py` to index PDFs and create the cache."
        )
    with path.open("rb") as f:
        chunks = pickle.load(f)
    if not chunks:
        raise ValueError(f"Chunk cache at {path} is empty. Re-run `python index.py`.")
    return chunks
