import csv
import hashlib
import sys
from pathlib import Path

import chromadb
from sentence_transformers import SentenceTransformer

from app.config import (
    CHROMA_PATH,
    COLLECTION_NAME,
    DATA_SOURCE_DIR,
    EMBEDDING_MODEL,
    MARKDOWN_EXCLUDE_FILES,
)
from app.utils import normalize_text, simple_chunk_markdown


try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def stable_id(*parts: object) -> str:
    raw = "::".join(str(part) for part in parts)
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()


def load_markdown_files(data_dir: Path) -> list[dict]:
    documents = []

    for path in sorted(data_dir.glob("*.md")):
        if path.name in MARKDOWN_EXCLUDE_FILES:
            continue

        content = path.read_text(encoding="utf-8")
        chunks = simple_chunk_markdown(content)

        for index, chunk in enumerate(chunks):
            documents.append(
                {
                    "id": stable_id(path.name, index, chunk[:80]),
                    "text": chunk,
                    "source": path.name,
                    "chunk_index": index,
                    "doc_type": "markdown",
                }
            )

    return documents


def load_medicine_csv(data_dir: Path) -> list[dict]:
    csv_path = data_dir / "10_DANH_MUC_THUOC.csv"
    if not csv_path.exists():
        return []

    documents = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        for index, row in enumerate(reader):
            text = (
                f"Tên thuốc: {row.get('ten_thuoc', '')}\n"
                f"Mã thuốc: {row.get('ma_thuoc', '')}\n"
                f"Thành phần: {row.get('thanh_phan', '')}\n"
                f"Giá bán: {row.get('gia_ban', '')}\n"
                f"Giá nhập: {row.get('gia_nhap', '')}\n"
                f"Số lượng tồn: {row.get('so_luong_ton', '')}\n"
                f"Xuất xứ: {row.get('xuat_xu', '')}\n"
                f"Hãng sản xuất: {row.get('hang_san_xuat', '')}\n"
                f"Ngày sản xuất: {row.get('ngay_san_xuat', '')}\n"
                f"Hướng dẫn sử dụng: {row.get('huong_dan_su_dung', '')}\n"
                f"Danh mục: {row.get('danh_muc', '')}"
            ).strip()
            documents.append(
                {
                    "id": stable_id(csv_path.name, row.get("ma_thuoc", index)),
                    "text": text,
                    "source": csv_path.name,
                    "chunk_index": index,
                    "doc_type": "medicine",
                    "medicine_code": row.get("ma_thuoc", ""),
                    "medicine_name": row.get("ten_thuoc", ""),
                    "category": row.get("danh_muc", ""),
                }
            )

    return documents


def load_documents(data_dir: Path = DATA_SOURCE_DIR) -> list[dict]:
    return load_markdown_files(data_dir) + load_medicine_csv(data_dir)


def build_index(data_dir: Path = DATA_SOURCE_DIR) -> None:
    if not data_dir.exists():
        raise FileNotFoundError(f"Không tìm thấy thư mục dữ liệu: {data_dir}")

    print(f"Đang đọc dữ liệu từ: {data_dir}")
    documents = load_documents(data_dir)
    if not documents:
        raise RuntimeError("Không tìm thấy tài liệu hợp lệ để index.")

    print(f"Đang load embedding model: {EMBEDDING_MODEL}")
    model = SentenceTransformer(EMBEDDING_MODEL)

    CHROMA_PATH.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(CHROMA_PATH))

    try:
        client.delete_collection(COLLECTION_NAME)
    except Exception:
        pass

    collection = client.create_collection(name=COLLECTION_NAME)
    texts_for_embedding = [f"passage: {normalize_text(doc['text'])}" for doc in documents]

    print(f"Đang tạo embedding cho {len(documents)} chunks/rows...")
    embeddings = model.encode(
        texts_for_embedding,
        normalize_embeddings=True,
        show_progress_bar=True,
    ).tolist()

    collection.add(
        ids=[doc["id"] for doc in documents],
        documents=[doc["text"] for doc in documents],
        embeddings=embeddings,
        metadatas=[
            {
                "source": doc["source"],
                "chunk_index": doc["chunk_index"],
                "doc_type": doc["doc_type"],
                "medicine_code": doc.get("medicine_code", ""),
                "medicine_name": doc.get("medicine_name", ""),
                "category": doc.get("category", ""),
            }
            for doc in documents
        ],
    )

    print(f"Đã index xong {len(documents)} chunks/rows vào Chroma local: {CHROMA_PATH}")


if __name__ == "__main__":
    build_index()
