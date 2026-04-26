# HIPS Local RAG Service

Service RAG chạy local, không dùng API trả phí. Project chính HIPS có thể gọi service này qua HTTP.

## Dữ liệu

Mặc định service đọc dữ liệu từ:

```text
C:\Users\tiend\Desktop\hips\hips_chatbot_dify_bundle
```

Các file `08_PROMPT_HE_THONG_DE_XUAT.md`, `09_BO_CAU_HOI_TEST_CHATBOT.md` và `README_HUONG_DAN_TRIEN_KHAI.md` không được index vào knowledge base để tránh bot trả lời nhầm nội dung hướng dẫn triển khai.

## Cài đặt

```powershell
cd C:\Users\tiend\Desktop\hips\hips-rag-local
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Cài Ollama model

Cài Ollama rồi pull model local:

```powershell
ollama pull qwen3:4b
```

Nếu máy thiếu RAM hoặc `qwen3:4b` báo lỗi, dùng model nhẹ hơn:

```powershell
ollama pull qwen3:1.7b
```

Sau đó đổi biến môi trường:

```powershell
$env:OLLAMA_MODEL="qwen3:1.7b"
```

## Index dữ liệu

Lần đầu chạy sẽ tải embedding model từ Hugging Face về máy:

```powershell
python -m app.ingest
```

Trên Windows, Chroma index mặc định được lưu ở:

```text
%LOCALAPPDATA%\HIPS\rag-chroma
```

Không nên lưu Chroma SQLite trong thư mục OneDrive vì dễ gặp lỗi `disk I/O error` khi OneDrive đồng bộ hoặc giữ file.

Nếu muốn đổi thư mục dữ liệu:

```powershell
$env:HIPS_RAG_DATA_DIR="C:\path\to\data"
python -m app.ingest
```

## Chạy server

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

Kiểm tra:

```powershell
Invoke-RestMethod http://127.0.0.1:8001/
```

Hỏi chatbot:

```powershell
Invoke-RestMethod `
  -Uri http://127.0.0.1:8001/ask `
  -Method Post `
  -ContentType "application/json" `
  -Body '{"question":"Quy trình khám bệnh như thế nào?"}'
```

## API

`POST /ask`

```json
{
  "question": "Bluecabose 50mg giá bao nhiêu?"
}
```

Response:

```json
{
  "answer": "...",
  "contexts": [
    {
      "source": "10_DANH_MUC_THUOC.csv",
      "doc_type": "medicine",
      "score": 0.8,
      "text": "..."
    }
  ]
}
```

`POST /reindex`

Rebuild lại Chroma index sau khi cập nhật file dữ liệu.

## Tùy chỉnh chất lượng

Biến môi trường hữu ích:

```powershell
$env:HIPS_RAG_EMBEDDING_MODEL="intfloat/multilingual-e5-base"
$env:HIPS_RAG_TOP_K_SEMANTIC="16"
$env:HIPS_RAG_TOP_K_BM25="16"
$env:HIPS_RAG_TOP_K_CONTEXT="5"
$env:HIPS_RAG_MIN_SCORE="0.18"
$env:HIPS_RAG_EMBEDDING_LOCAL_ONLY="1"
```

Bật/tắt reranker local:

```powershell
$env:HIPS_RAG_ENABLE_RERANK="1"
$env:HIPS_RAG_RERANK_MODE="fast"
$env:HIPS_RAG_RERANK_CANDIDATES="5"
```

`fast` là reranker nhẹ, không tải thêm model, phù hợp máy RAM thấp. Với máy yếu, giảm xuống:

```powershell
$env:HIPS_RAG_RERANK_CANDIDATES="3"
```

Nếu sau này dùng máy mạnh hơn và muốn thử reranker model:

```powershell
$env:HIPS_RAG_RERANK_MODE="model"
$env:HIPS_RAG_RERANKER_MODEL="cross-encoder/mmarco-mMiniLMv2-L12-H384-v1"
```

Model reranker chính xác hơn nhưng sẽ tải thêm model lớn và chậm hơn đáng kể.

Hoặc tắt hẳn:

```powershell
$env:HIPS_RAG_ENABLE_RERANK="0"
```

## Gọi từ project chính

Ví dụ Node.js:

```js
const response = await fetch("http://127.0.0.1:8001/ask", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ question: userMessage }),
});

const data = await response.json();
console.log(data.answer);
```
