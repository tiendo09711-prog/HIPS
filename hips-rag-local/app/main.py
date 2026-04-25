from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from app.config import COLLECTION_NAME, DATA_SOURCE_DIR, OLLAMA_MODEL
from app.ingest import build_index
from app.llm import ask_ollama, quick_social_reply
from app.retrieval import RetrievalNotReady, clear_retrieval_cache, hybrid_search


app = FastAPI(title="HIPS Local RAG Service", version="0.1.0")


class AskRequest(BaseModel):
    question: str = Field(..., min_length=1)


class ReindexResponse(BaseModel):
    status: str
    data_dir: str
    collection: str


@app.get("/")
def home():
    return {
        "message": "HIPS Local RAG Service is running",
        "data_dir": str(DATA_SOURCE_DIR),
        "collection": COLLECTION_NAME,
        "ollama_model": OLLAMA_MODEL,
    }


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "hips-rag-local",
        "collection": COLLECTION_NAME,
        "ollama_model": OLLAMA_MODEL,
    }


@app.post("/reindex", response_model=ReindexResponse)
def reindex():
    try:
        build_index(DATA_SOURCE_DIR)
        clear_retrieval_cache()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {
        "status": "indexed",
        "data_dir": str(DATA_SOURCE_DIR),
        "collection": COLLECTION_NAME,
    }


@app.post("/ask")
def ask(request: AskRequest):
    question = request.question.strip()
    social_reply = quick_social_reply(question)
    if social_reply:
        return {"answer": social_reply, "contexts": []}

    try:
        contexts = hybrid_search(question)
    except RetrievalNotReady as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if not contexts:
        return {
            "answer": "Mình chưa thấy thông tin đủ chắc trong dữ liệu HIPS đã nạp, nên chưa dám trả lời khẳng định. Bạn có thể hỏi cụ thể hơn một chút, hoặc liên hệ quầy hỗ trợ để được xác nhận.",
            "contexts": [],
        }

    try:
        answer = ask_ollama(question, contexts)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Không gọi được Ollama. Hãy kiểm tra Ollama đang chạy và model đã được pull. Chi tiết: {exc}",
        ) from exc

    return {
        "answer": answer,
        "contexts": [
            {
                "source": item["metadata"].get("source"),
                "doc_type": item["metadata"].get("doc_type"),
                "score": item.get("final_score", item.get("hybrid_score", 0.0)),
                "hybrid_score": item.get("hybrid_score", 0.0),
                "text": item["text"][:500],
            }
            for item in contexts
        ],
    }


@app.post("/retrieve")
def retrieve(request: AskRequest):
    question = request.question.strip()
    if not question:
        return {"contexts": []}

    try:
        contexts = hybrid_search(question)
    except RetrievalNotReady as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return {
        "contexts": [
            {
                "source": item["metadata"].get("source"),
                "doc_type": item["metadata"].get("doc_type"),
                "score": item.get("final_score", item.get("hybrid_score", 0.0)),
                "hybrid_score": item.get("hybrid_score", 0.0),
                "text": item["text"][:500],
            }
            for item in contexts
        ]
    }
