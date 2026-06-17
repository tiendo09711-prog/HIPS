# Hướng dẫn sử dụng bộ dữ liệu chatbot HIPS

Bộ dữ liệu này dùng cho chatbot RAG local của HIPS. Chatbot hiện không phụ thuộc Dify; dữ liệu được index vào Chroma local và backend HIPS gọi RAG service qua API nội bộ.

## Các file dùng để index

Các file kiến thức chính:

- `01_TONG_QUAN_BOT_HIPS.md`
- `02_FAQ_QUY_TRINH_KHAM.md`
- `03_HUONG_DAN_CONG_BENH_NHAN.md`
- `04_NOI_QUY_BENH_VIEN_KHOI_TAO.md`
- `05_HO_SO_CAN_MANG_THEO.md`
- `06_KHOA_PHONG_BAC_SI.md`
- `07_TINH_NANG_BO_SUNG_GOI_Y_BUOC_TIEP_THEO.md`
- `10_DANH_MUC_THUOC.csv`
- `10_DANH_MUC_THUOC_TOM_TAT.md`
- `11_THOI_GIAN_MO_CUA.md`
- `12_BHYT_VA_THANH_TOAN.md`
- `13_HOTLINE_SO_DO.md`
- `14_FAQ_GIA_KHAM_CO_BAN.md`

Các file không nên đưa vào dữ liệu tra cứu:

- `08_PROMPT_HE_THONG_DE_XUAT.md`: chỉ dùng để tham khảo prompt hệ thống.
- `09_BO_CAU_HOI_TEST_CHATBOT.md`: chỉ dùng để test.
- `README_HUONG_DAN_TRIEN_KHAI.md`: chỉ dùng để hướng dẫn.

Cấu hình trong `hips-rag-local/app/config.py` đã loại trừ các file hướng dẫn này để tránh chatbot trả lời nhầm nội dung triển khai.

## Cách cập nhật dữ liệu

Sau khi sửa hoặc thêm file trong thư mục này, cần chạy lại lệnh ingest:

```powershell
cd C:\Users\tiend\Desktop\hips\hips-rag-local
.\.venv\Scripts\python.exe -m app.ingest
```

Sau đó khởi động lại RAG service:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001
```

## Nguyên tắc viết nội dung cho chatbot

- Viết theo cách bệnh nhân dễ hiểu, tránh dùng tên kỹ thuật như `records`, `labs`, `prescriptions`, `payments`.
- Ưu tiên dùng tên hiển thị: Lịch sử khám, Bệnh án điện tử, Kết quả xét nghiệm, Đơn thuốc, Hóa đơn và lịch sử thanh toán, Thông báo.
- Không đưa hướng dẫn code, API, Dify, model hoặc prompt vào file kiến thức chính.
- Không bịa giá khám, quyền lợi BHYT hoặc thông tin điều trị nếu tài liệu chưa có dữ liệu.
- Với dấu hiệu nguy hiểm như khó thở, đau ngực dữ dội, ngất, co giật, chảy máu nhiều, yếu liệt đột ngột hoặc sốt cao kèm lơ mơ, hướng người dùng đến cấp cứu hoặc liên hệ cơ sở y tế ngay.

## Luồng chatbot hiện tại

```text
Web public/patient
  -> Máy chủ HIPS: POST /api/chatbot/ask
  -> Dịch vụ RAG: POST http://localhost:8001/ask
  -> Tra cứu Chroma + BM25 + sắp xếp lại kết quả
  -> Ollama local khi cần sinh câu trả lời
  -> Trả câu trả lời về web
```
