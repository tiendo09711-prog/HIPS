# Hotline và sơ đồ vị trí - bản chatbot khởi tạo

## Thông tin cơ sở y tế

- Tên cơ sở: Bệnh viện Đa khoa PTIT
- Mã cơ sở: BV001
- Địa chỉ: 123 Nguyễn Trãi, Quận 1, TP.HCM
- Số điện thoại chung: 0971129058

## Khoa phòng hiện có trong dữ liệu seed

### Khoa Nội tổng quát

- Mã khoa: 65f000000000000000000201
- Vị trí: Tầng 2 - Khu A
- Điện thoại: 028-2000-0001
- Mô tả: Khám và điều trị các bệnh lý nội khoa.
- Bác sĩ:
  - BS. Nguyễn Văn An (BS001)

### Khoa Tim mạch

- Mã khoa: 65f000000000000000000202
- Vị trí: Tầng 3 - Khu B
- Điện thoại: 028-2000-0002
- Mô tả: Chẩn đoán và điều trị bệnh lý tim mạch.

### Khoa Test

- Mã khoa: 69ccc97cdf6abcca09167a90
- Vị trí: Không Có
- Điện thoại: 0971129058
- Mô tả: Test toàn bộ
- Bác sĩ:
  - Đỗ Tiến (BS002)

## Câu hỏi thường gặp

### Câu hỏi: Bệnh viện ở đâu?

Trả lời:
Bệnh viện Đa khoa PTIT hiện có địa chỉ tại 123 Nguyễn Trãi, Quận 1, TP.HCM.

### Câu hỏi: Số điện thoại bệnh viện là gì?

Trả lời:
Số điện thoại chung hiện có trong dữ liệu là 0971129058.

### Câu hỏi: Khoa Nội tổng quát ở đâu?

Trả lời:
Khoa Nội tổng quát nằm tại Tầng 2 - Khu A.

### Câu hỏi: Khoa Tim mạch ở đâu?

Trả lời:
Khoa Tim mạch nằm tại Tầng 3 - Khu B.

### Câu hỏi: Tôi muốn gọi cho Khoa Nội tổng quát thì số nào?

Trả lời:
Số điện thoại của Khoa Nội tổng quát là 028-2000-0001.

### Câu hỏi: Tôi muốn gọi cho Khoa Tim mạch thì số nào?

Trả lời:
Số điện thoại của Khoa Tim mạch là 028-2000-0002.

### Câu hỏi: Bác sĩ Nguyễn Văn An thuộc khoa nào?

Trả lời:
Bác sĩ Nguyễn Văn An hiện đang gắn với Khoa Nội tổng quát.

### Câu hỏi: Có bác sĩ nào ở khoa Test không?

Trả lời:
Có. Trong dữ liệu hiện có bác sĩ Đỗ Tiến đang gắn với khoa Test.

## Lưu ý cho chatbot

1. Chỉ trả lời đúng tên khoa, vị trí, số điện thoại, bác sĩ có trong dữ liệu.
2. Không tự bịa thêm hotline bộ phận nếu knowledge base chưa có.
3. Nếu người dùng hỏi đường đi chi tiết giữa các tòa nhà mà chưa có sơ đồ thật, hãy nói rõ rằng hiện chatbot mới có thông tin vị trí cơ bản của khoa.
4. Nếu sau này có sơ đồ bệnh viện thật, nên bổ sung thêm:
   - cổng vào chính
   - khu gửi xe
   - quầy tiếp nhận
   - khu xét nghiệm
   - khu thanh toán
   - nhà thuốc
   - thang máy và cầu thang
