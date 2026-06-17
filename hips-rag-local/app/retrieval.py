from functools import lru_cache
import re

import chromadb
import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import CrossEncoder, SentenceTransformer

from app.config import (
    CHROMA_PATH,
    COLLECTION_NAME,
    EMBEDDING_LOCAL_FILES_ONLY,
    EMBEDDING_MODEL,
    ENABLE_RERANK,
    MIN_RETRIEVAL_SCORE,
    RERANK_BATCH_SIZE,
    RERANK_CANDIDATES,
    RERANK_MODE,
    RERANKER_MODEL,
    RERANKER_LOCAL_FILES_ONLY,
    RERANKER_MAX_LENGTH,
    RERANK_TEXT_CHARS,
    TOP_K_BM25,
    TOP_K_CONTEXT,
    TOP_K_SEMANTIC,
)
from app.utils import expand_question, normalize_text, tokenize


class RetrievalNotReady(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    return SentenceTransformer(EMBEDDING_MODEL, local_files_only=EMBEDDING_LOCAL_FILES_ONLY)


@lru_cache(maxsize=1)
def get_reranker() -> CrossEncoder | None:
    if not ENABLE_RERANK or RERANK_MODE != "model":
        return None
    try:
        return CrossEncoder(
            RERANKER_MODEL,
            max_length=RERANKER_MAX_LENGTH,
            local_files_only=RERANKER_LOCAL_FILES_ONLY,
        )
    except Exception as exc:
        print(f"[HIPS RAG] Reranker unavailable, falling back to hybrid search: {exc}")
        return None


@lru_cache(maxsize=1)
def get_collection():
    client = chromadb.PersistentClient(path=str(CHROMA_PATH))
    try:
        return client.get_collection(name=COLLECTION_NAME)
    except Exception as exc:
        raise RetrievalNotReady(
            "Chưa có Chroma collection. Hãy chạy: python -m app.ingest"
        ) from exc


@lru_cache(maxsize=1)
def get_all_chunks() -> list[dict]:
    collection = get_collection()
    data = collection.get(include=["documents", "metadatas"])
    chunks = []

    for doc_id, document, metadata in zip(data["ids"], data["documents"], data["metadatas"]):
        chunks.append(
            {
                "id": doc_id,
                "text": document,
                "metadata": metadata or {},
            }
        )

    if not chunks:
        raise RetrievalNotReady("Collection đang rỗng. Hãy chạy lại: python -m app.ingest")
    return chunks


@lru_cache(maxsize=1)
def get_bm25() -> BM25Okapi:
    corpus = [tokenize(chunk["text"]) for chunk in get_all_chunks()]
    return BM25Okapi(corpus)


def semantic_search_single(query: str, limit: int) -> list[dict]:
    model = get_embedding_model()
    collection = get_collection()
    query_embedding = model.encode(
        [f"query: {normalize_text(query)}"],
        normalize_embeddings=True,
    )[0].tolist()

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=limit,
        include=["documents", "metadatas", "distances"],
    )

    items = []
    for doc_id, doc, meta, distance in zip(
        results["ids"][0],
        results["documents"][0],
        results["metadatas"][0],
        results["distances"][0],
    ):
        # Chroma cosine distance with normalized embeddings is lower-is-better.
        score = max(0.0, 1.0 - float(distance))
        items.append(
            {
                "id": doc_id,
                "text": doc,
                "metadata": meta or {},
                "semantic_score": score,
                "bm25_score": 0.0,
            }
        )
    return items


def semantic_search(question: str) -> list[dict]:
    merged = {}
    variants = expand_question(question)
    per_variant = max(4, TOP_K_SEMANTIC // max(1, len(variants)))

    for query in variants:
        for item in semantic_search_single(query, per_variant):
            existing = merged.get(item["id"])
            if existing is None or item["semantic_score"] > existing["semantic_score"]:
                merged[item["id"]] = item

    return sorted(merged.values(), key=lambda x: x["semantic_score"], reverse=True)[:TOP_K_SEMANTIC]


def bm25_search(question: str) -> list[dict]:
    chunks = get_all_chunks()
    bm25 = get_bm25()
    query_tokens = []
    for variant in expand_question(question):
        query_tokens.extend(tokenize(variant))

    scores = bm25.get_scores(query_tokens)
    top_indices = np.argsort(scores)[::-1][:TOP_K_BM25]
    max_score = float(max(scores)) if len(scores) > 0 and max(scores) > 0 else 1.0

    items = []
    for idx in top_indices:
        score = float(scores[idx] / max_score)
        if score <= 0:
            continue
        chunk = chunks[idx]
        items.append(
            {
                "id": chunk["id"],
                "text": chunk["text"],
                "metadata": chunk["metadata"],
                "semantic_score": 0.0,
                "bm25_score": score,
            }
        )
    return items


def merge_results(semantic_items: list[dict], bm25_items: list[dict]) -> list[dict]:
    merged = {}
    for item in semantic_items + bm25_items:
        if item["id"] not in merged:
            merged[item["id"]] = item.copy()
            continue
        merged[item["id"]]["semantic_score"] = max(
            merged[item["id"]]["semantic_score"],
            item["semantic_score"],
        )
        merged[item["id"]]["bm25_score"] = max(
            merged[item["id"]]["bm25_score"],
            item["bm25_score"],
        )

    final_items = []
    for item in merged.values():
        item["hybrid_score"] = (0.65 * item["semantic_score"]) + (0.35 * item["bm25_score"])
        final_items.append(item)

    return sorted(final_items, key=lambda x: x["hybrid_score"], reverse=True)


def apply_exact_boost(question: str, items: list[dict]) -> list[dict]:
    q = normalize_text(question)
    medicine_codes = set(re.findall(r"\bhips-\d{4}\b", q))

    for item in items:
        text = normalize_text(item["text"])
        metadata = item.get("metadata", {})
        medicine_code = normalize_text(metadata.get("medicine_code", ""))
        medicine_name = normalize_text(metadata.get("medicine_name", ""))

        if medicine_codes and (medicine_code in medicine_codes or any(code in text for code in medicine_codes)):
            item["bm25_score"] = max(item.get("bm25_score", 0.0), 1.0)
            item["semantic_score"] = max(item.get("semantic_score", 0.0), 1.0)
            item["hybrid_score"] = 1.25
            item["exact_match"] = True
            continue

        if medicine_name and len(medicine_name) >= 4 and medicine_name in q:
            item["bm25_score"] = max(item.get("bm25_score", 0.0), 1.0)
            item["hybrid_score"] = max(item.get("hybrid_score", 0.0), 1.1)
            item["exact_match"] = True

    return sorted(items, key=lambda x: x["hybrid_score"], reverse=True)


def rerank(question: str, items: list[dict]) -> list[dict]:
    if not ENABLE_RERANK or not items or RERANK_MODE == "off":
        return items

    # Exact medicine/code matches are already more reliable than a small reranker
    # and skipping them keeps common lookup questions fast.
    if any(item.get("exact_match") for item in items[:TOP_K_CONTEXT]):
        return items

    candidates = items[:RERANK_CANDIDATES]
    remaining = items[RERANK_CANDIDATES:]

    if RERANK_MODE == "fast":
        return fast_rerank(question, candidates) + remaining

    reranker = get_reranker()
    if reranker is None:
        return fast_rerank(question, candidates) + remaining

    pairs = [(question, item["text"][:RERANK_TEXT_CHARS]) for item in candidates]

    try:
        scores = reranker.predict(
            pairs,
            batch_size=RERANK_BATCH_SIZE,
            show_progress_bar=False,
        )
    except Exception as exc:
        print(f"[HIPS RAG] Rerank failed, falling back to hybrid order: {exc}")
        return items

    for item, score in zip(candidates, scores):
        item["rerank_score"] = float(score)

    return sorted(candidates, key=lambda x: x["rerank_score"], reverse=True) + remaining


def fast_rerank(question: str, candidates: list[dict]) -> list[dict]:
    q_norm = normalize_text(question)
    expanded_question = " ".join(expand_question(question))
    query_tokens = set(tokenize(expanded_question))
    query_terms = [term for term in normalize_text(expanded_question).split() if len(term) >= 3]
    original_terms = [term for term in normalize_text(question).split() if len(term) >= 3]
    original_bigrams = [
        f"{original_terms[index]} {original_terms[index + 1]}"
        for index in range(len(original_terms) - 1)
    ]

    for item in candidates:
        text = item["text"][:RERANK_TEXT_CHARS]
        text_norm = normalize_text(text)
        text_tokens = set(tokenize(text))
        first_line = normalize_text(text.splitlines()[0] if text.splitlines() else "")

        overlap = len(query_tokens & text_tokens) / max(1, len(query_tokens))
        phrase_hits = sum(1 for term in query_terms if term in text_norm) / max(1, len(query_terms))
        heading_hits = sum(1 for term in query_terms if term in first_line) / max(1, len(query_terms))
        heading_bigram_bonus = 0.22 if any(bigram in first_line for bigram in original_bigrams) else 0.0
        doc_type_bonus = 0.06 if item["metadata"].get("doc_type") == "medicine" and "thuốc" in text_norm else 0.0
        intent_bonus = 0.0

        if "đơn thuốc" in q_norm and "xem đơn thuốc" in first_line:
            intent_bonus += 0.35
        if "kết quả xét nghiệm" in q_norm and "xem kết quả xét nghiệm" in first_line:
            intent_bonus += 0.35
        if (
            ("tên" in q_norm or "ten" in q_norm)
            and ("bệnh viện" in q_norm or "benh vien" in q_norm)
            and (
                "bệnh viện này tên gì" in text_norm
                or "tên bệnh viện" in text_norm
                or "tên cơ sở" in text_norm
            )
        ):
            intent_bonus += 0.65
        if (
            ("địa chỉ" in q_norm or "dia chi" in q_norm or "ở đâu" in q_norm or "o dau" in q_norm)
            and ("bệnh viện" in q_norm or "benh vien" in q_norm)
            and ("bệnh viện ở đâu" in text_norm or "địa chỉ" in text_norm)
        ):
            intent_bonus += 0.45
        if (
            ("số điện thoại" in q_norm or "so dien thoai" in q_norm or "hotline" in q_norm)
            and ("bệnh viện" in q_norm or "benh vien" in q_norm)
            and ("số điện thoại bệnh viện" in text_norm or "số điện thoại chung" in text_norm or "hotline" in text_norm)
        ):
            intent_bonus += 0.45
        if "bookingcode" in q_norm and "sau khi đặt lịch" in first_line:
            intent_bonus += 0.35
        elif "bookingcode" in q_norm and "bookingcode" in text_norm:
            intent_bonus += 0.12
        if ("sốt" in q_norm or "ho" in q_norm) and "tính năng phụ an toàn" in first_line:
            intent_bonus += 0.42
        elif ("sốt" in q_norm or "ho" in q_norm) and "gợi ý khoa" in text_norm:
            intent_bonus += 0.24

        item["rerank_score"] = (
            item.get("hybrid_score", 0.0)
            + (0.22 * overlap)
            + (0.12 * phrase_hits)
            + (0.18 * heading_hits)
            + heading_bigram_bonus
            + doc_type_bonus
            + intent_bonus
        )

    return sorted(candidates, key=lambda x: x["rerank_score"], reverse=True)


def hybrid_search(question: str) -> list[dict]:
    semantic_items = semantic_search(question)
    bm25_items = bm25_search(question)
    merged = merge_results(semantic_items, bm25_items)
    merged = apply_exact_boost(question, merged)
    rerank_limit = max(RERANK_CANDIDATES, TOP_K_CONTEXT)
    reranked = rerank(question, merged[:rerank_limit])

    contexts = []
    for item in reranked:
        score = item.get("rerank_score", item.get("hybrid_score", 0.0))
        if item.get("hybrid_score", 0.0) >= MIN_RETRIEVAL_SCORE or item["metadata"].get("doc_type") == "medicine":
            item["final_score"] = float(score)
            contexts.append(item)
        if len(contexts) >= TOP_K_CONTEXT:
            break

    return contexts


def clear_retrieval_cache() -> None:
    get_collection.cache_clear()
    get_all_chunks.cache_clear()
    get_bm25.cache_clear()
    get_reranker.cache_clear()
