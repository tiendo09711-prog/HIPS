# HIPS - Hospital Information Portal System

HIPS là hệ thống cổng thông tin bệnh viện chạy local gồm nhiều frontend React, một backend Node.js/Express, MongoDB và chatbot RAG local dùng Ollama. Dự án hiện không phụ thuộc Dify nữa; frontend gọi backend HIPS, backend chuyển tiếp câu hỏi sang RAG service local.

## 1. Cách Chạy Dự Án Local

Chạy theo thứ tự: MongoDB -> Ollama -> RAG service -> backend -> frontend.

### MongoDB

Cần có MongoDB local hoặc MongoDB Atlas. Ví dụ cấu hình local trong `server/.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/hips
```

### Ollama

Cài Ollama ngoài dự án, sau đó tải model:

```powershell
ollama pull qwen3:0.6b
```

Máy mạnh hơn có thể dùng `qwen3:1.7b` hoặc `qwen3:4b`. Máy RAM thấp nên dùng `qwen3:0.6b`.

### Chatbot RAG

Project RAG nằm ngoài repo chính:

```text
C:\Users\tiend\Desktop\hips\hips-rag-local
```

Chạy service:

```powershell
cd C:\Users\tiend\Desktop\hips\hips-rag-local
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001
```

Test:

```powershell
curl http://localhost:8001
curl -X POST http://localhost:8001/ask ^
  -H "Content-Type: application/json" ^
  -d "{\"question\":\"Tôi muốn xem đơn thuốc thì vào đâu?\"}"
```

### Backend HIPS

```powershell
cd C:\Users\tiend\Desktop\hips\hips\server
npm install
npm run dev
```

Backend chạy ở:

```text
http://localhost:4000
```

Test chatbot qua backend:

```powershell
curl -X POST http://localhost:4000/api/chatbot/ask ^
  -H "Content-Type: application/json" ^
  -d "{\"question\":\"Tôi muốn xem đơn thuốc thì vào đâu?\"}"
```

### Frontend

Public Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\public-portal\client
npm install
npm run dev -- --port 5173
```

Patient Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\patient-portal
npm install
npm run dev -- --port 5174
```

Staff Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\staff-portal
npm install
npm run dev -- --port 5175
```

Admin Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\admin-portal
npm install
npm run dev -- --port 5176
```

Gov Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\gov-portal
npm install
npm run dev -- --port 5177
```

SSO Portal:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\HIPSSSO
npm install
npm run dev -- --port 5178
```

Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd`:

```powershell
npm.cmd install
npm.cmd run dev -- --port 5173
```

## 2. File Không Đưa Lên GitHub Cần Gửi Riêng

| Thành phần | Vị trí | Lý do |
| --- | --- | --- |
| Backend env | `hips/server/.env` | Chứa port, MongoDB URI, JWT secret, CORS, tài khoản seed |
| RAG project nếu chưa đưa lên repo riêng | `hips-rag-local/` | Service chatbot local nằm ngoài repo chính |
| Chatbot data bundle | `hips_chatbot_dify_bundle/` | Bộ tài liệu kiến thức để RAG index, nằm ngoài repo chính |
| Python virtualenv | `hips-rag-local/.venv/` | Thư viện Python local, không commit |
| Chroma index | `hips-rag-local/storage/chroma/` | Vector database local, có thể rebuild |
| Node dependencies | `node_modules/` | Tải lại bằng `npm install` |
| Ollama model | `qwen3:0.6b` hoặc model khác | Tải bằng `ollama pull` |
| Hugging Face cache | Embedding model | Lần đầu ingest sẽ tải về máy |
| MongoDB data | Local database hoặc dump | Cần gửi dump nếu muốn dữ liệu giống máy gốc |

Không gửi công khai `.env` thật nếu có mật khẩu, token hoặc URI database production.

Mẫu `server/.env` local:

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/hips
JWT_SECRET=change_me_to_a_long_random_string
JWT_EXPIRES_IN=7d
CORS_ORIGINS=http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://localhost:5177,http://localhost:5178
CORS_ORIGIN_PATTERNS=https://*.vercel.app,https://*.trycloudflare.com,https://*.ngrok-free.app
PUBLIC_PORTAL_URL=http://localhost:5173
PATIENT_PORTAL_URL=http://localhost:5174
STAFF_PORTAL_URL=http://localhost:5175
ADMIN_PORTAL_URL=http://localhost:5176
GOV_PORTAL_URL=http://localhost:5177
HIPS_RAG_ASK_URL=http://localhost:8001/ask
HIPS_RAG_TIMEOUT_MS=120000
SEED_ADMIN_EMAIL=admin@hips.local
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=123456
SEED_STAFF_EMAIL=staff@hips.local
SEED_STAFF_USERNAME=staff01
SEED_STAFF_PASSWORD=123456
SEED_PATIENT_EMAIL=patient@hips.local
SEED_PATIENT_USERNAME=patient01
SEED_PATIENT_PASSWORD=123456
```

## 3. Pull Code Về Cần Cài Gì

Sau khi clone repo:

```powershell
git clone <repo-url>
cd hips
```

Cài backend:

```powershell
cd server
npm install
```

Cài toàn bộ frontend:

```powershell
cd ..\apps\public-portal\client
npm install
cd ..\..\patient-portal
npm install
cd ..\staff-portal
npm install
cd ..\admin-portal
npm install
cd ..\gov-portal
npm install
cd ..\HIPSSSO
npm install
```

Cài chatbot RAG:

```powershell
cd C:\Users\tiend\Desktop\hips\hips-rag-local
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

Pull Ollama model:

```powershell
ollama pull qwen3:0.6b
```

Index dữ liệu chatbot sau khi đã nhận thư mục `hips_chatbot_dify_bundle`:

```powershell
cd C:\Users\tiend\Desktop\hips\hips-rag-local
.\.venv\Scripts\python.exe -m app.ingest
```

Seed dữ liệu mẫu backend:

```powershell
cd C:\Users\tiend\Desktop\hips\hips\server
npm run seed
```

## 4. Phần Cần Cài Ngoài Dự Án

| Công cụ | Mục đích |
| --- | --- |
| Git | Clone code từ GitHub |
| Node.js | Chạy backend Express và frontend Vite |
| MongoDB | Lưu dữ liệu bệnh viện |
| Python | Chạy RAG service FastAPI |
| Ollama | Chạy LLM local không mất phí |

Cài Ollama trên Windows:

1. Tải Ollama từ trang chính thức của Ollama.
2. Cài đặt và mở Ollama.
3. Kiểm tra:

```powershell
ollama --version
ollama list
```

4. Tải model:

```powershell
ollama pull qwen3:0.6b
```

## 5. Luồng Chatbot

```text
Frontend Public/Patient
  -> POST http://localhost:4000/api/chatbot/ask
  -> Backend HIPS proxy
  -> POST http://localhost:8001/ask
  -> RAG retrieval + Ollama
  -> trả answer về frontend
```

## 6. Kiến Thức Cần Nắm Khi Trình Bày

- Frontend: React + Vite, chia thành nhiều portal theo vai trò.
- Backend: Node.js + Express, REST API.
- Database: MongoDB + Mongoose.
- Auth: JWT, phân quyền role `PATIENT`, `STAFF`, `ADMIN`, `GOV`.
- SSO: web riêng `HIPSSSO` dùng cho nhân viên, admin, gov.
- Chatbot: RAG local, không dùng Dify, không dùng API trả phí.
- Retrieval: semantic search bằng embedding + BM25 + reranker nhẹ.
- Vector database: Chroma local.
- LLM local: Ollama model `qwen3:0.6b`.

Chatbot RAG hoạt động theo luồng:

1. Đọc tài liệu trong `hips_chatbot_dify_bundle`.
2. Chia tài liệu thành chunk nhỏ.
3. Tạo embedding bằng `sentence-transformers`.
4. Lưu embedding vào Chroma.
5. Khi người dùng hỏi, tìm đoạn liên quan bằng semantic search và BM25.
6. Reranker nhẹ sắp xếp lại context.
7. Nếu có câu trả lời trực tiếp trong tài liệu thì trả nhanh.
8. Nếu cần sinh câu trả lời tự nhiên thì gọi Ollama.

Lần đầu chatbot trả lời chậm vì phải load embedding model, Chroma index và Ollama model vào RAM. Các lần sau thường nhanh hơn.

## 7. README Riêng Từng Web

- `apps/public-portal/README.md`
- `apps/patient-portal/README.md`
- `apps/staff-portal/README.md`
- `apps/admin-portal/README.md`
- `apps/gov-portal/README.md`
- `apps/HIPSSSO/README.md`
