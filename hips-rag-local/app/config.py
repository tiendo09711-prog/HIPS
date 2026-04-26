import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_BUNDLE_DIR = BASE_DIR.parent / "hips_chatbot_dify_bundle"
WINDOWS_LOCALAPPDATA = os.getenv("LOCALAPPDATA")
DEFAULT_CHROMA_PATH = (
    Path(WINDOWS_LOCALAPPDATA) / "HIPS" / "rag-chroma"
    if WINDOWS_LOCALAPPDATA
    else BASE_DIR / "storage" / "chroma"
)

DATA_SOURCE_DIR = Path(os.getenv("HIPS_RAG_DATA_DIR", str(DEFAULT_BUNDLE_DIR))).resolve()
CHROMA_PATH = Path(os.getenv("HIPS_RAG_CHROMA_PATH", str(DEFAULT_CHROMA_PATH))).resolve()
COLLECTION_NAME = os.getenv("HIPS_RAG_COLLECTION", "hips_knowledge")

# Local, free embedding model. For stronger retrieval later, set HIPS_RAG_EMBEDDING_MODEL=BAAI/bge-m3.
EMBEDDING_MODEL = os.getenv("HIPS_RAG_EMBEDDING_MODEL", "intfloat/multilingual-e5-base")
RERANK_MODE = os.getenv("HIPS_RAG_RERANK_MODE", "fast")
RERANKER_MODEL = os.getenv("HIPS_RAG_RERANKER_MODEL", "cross-encoder/mmarco-mMiniLMv2-L12-H384-v1")
ENABLE_RERANK = os.getenv("HIPS_RAG_ENABLE_RERANK", "1") == "1"
EMBEDDING_LOCAL_FILES_ONLY = os.getenv("HIPS_RAG_EMBEDDING_LOCAL_ONLY", "1") == "1"
RERANKER_LOCAL_FILES_ONLY = os.getenv("HIPS_RAG_RERANKER_LOCAL_ONLY", "1") == "1"
RERANK_CANDIDATES = int(os.getenv("HIPS_RAG_RERANK_CANDIDATES", "5"))
RERANK_TEXT_CHARS = int(os.getenv("HIPS_RAG_RERANK_TEXT_CHARS", "900"))
RERANKER_MAX_LENGTH = int(os.getenv("HIPS_RAG_RERANKER_MAX_LENGTH", "256"))
RERANK_BATCH_SIZE = int(os.getenv("HIPS_RAG_RERANK_BATCH_SIZE", "4"))

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen3:0.6b")

TOP_K_SEMANTIC = int(os.getenv("HIPS_RAG_TOP_K_SEMANTIC", "8"))
TOP_K_BM25 = int(os.getenv("HIPS_RAG_TOP_K_BM25", "8"))
TOP_K_CONTEXT = int(os.getenv("HIPS_RAG_TOP_K_CONTEXT", "3"))
MIN_RETRIEVAL_SCORE = float(os.getenv("HIPS_RAG_MIN_SCORE", "0.18"))

MARKDOWN_EXCLUDE_FILES = {
    "08_PROMPT_HE_THONG_DE_XUAT.md",
    "09_BO_CAU_HOI_TEST_CHATBOT.md",
    "README_HUONG_DAN_TRIEN_KHAI.md",
}
