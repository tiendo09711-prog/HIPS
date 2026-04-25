
# BỘ TRIỂN KHAI CHATBOT HIPS TRÊN DIFY

## 1. Mục tiêu
Bạn muốn làm chatbot thật để dùng ngay, không phải demo. Theo hướng ít tốn nhất và nhanh nhất, nên bắt đầu bằng Dify Cloud với kiểu ứng dụng Chatbot có gắn Knowledge Base.

## 2. Tôi đã dùng gì để chuẩn bị bộ này
Tôi đã đọc:
- source code HIPS-main
- seed MongoDB HIPS SEED

Từ source code, hệ thống patient portal hiện có các nhóm chức năng thật:
- đăng ký
- đăng nhập
- quên mật khẩu
- hồ sơ cá nhân
- lịch hẹn
- đặt lịch
- hồ sơ khám
- xét nghiệm
- đơn thuốc
- thanh toán
- thông báo

Từ seed dữ liệu, bot hiện có thể tra cứu theo dữ liệu thực tế của:
- bệnh viện: Bệnh viện Đa khoa PTIT
- khoa phòng: 3 khoa
- bác sĩ: 2 bác sĩ có role DOCTOR trong seed
- danh mục thuốc: 100 thuốc

## 3. Gói file này gồm gì
1. Bộ markdown để upload vào Dify Knowledge
2. Tệp CSV thuốc để bot tra cứu theo mã thuốc, tên thuốc, giá, thành phần
3. Prompt hệ thống đề xuất
4. Bộ câu hỏi test

## 4. Cách làm nhanh nhất trên Dify Cloud
### Bước 1: Đăng ký và vào Dify
- Truy cập Dify Cloud
- Tạo workspace
- Vào phần Knowledge
- Tạo knowledge base mới

### Bước 2: Tạo knowledge base
Tạo 2 knowledge base:
- KB_HIPS_FAQ
- KB_HIPS_THUOC

### Bước 3: Upload tài liệu
Với KB_HIPS_FAQ, upload các file:
- 01_TONG_QUAN_BOT_HIPS.md
- 02_FAQ_QUY_TRINH_KHAM.md
- 03_HUONG_DAN_CONG_BENH_NHAN.md
- 04_NOI_QUY_BENH_VIEN_KHOI_TAO.md
- 05_HO_SO_CAN_MANG_THEO.md
- 06_KHOA_PHONG_BAC_SI.md
- 07_TINH_NANG_BO_SUNG_GOI_Y_BUOC_TIEP_THEO.md
- 11_THOI_GIAN_MO_CUA.md
- 12_BHYT_VA_THANH_TOAN.md
- 13_HOTLINE_SO_DO.md
- 14_FAQ_GIA_KHAM_CO_BAN.md

Không upload các file sau vào Knowledge Base:
- 08_PROMPT_HE_THONG_DE_XUAT.md: file này dùng để dán vào System Prompt, không phải tài liệu FAQ. Nếu upload vào KB, bot có thể trả lời nhầm bằng danh sách "nhiệm vụ chính" thay vì trả lời câu hỏi thật.
- 09_BO_CAU_HOI_TEST_CHATBOT.md: file này chỉ dùng để test.
- README_HUONG_DAN_TRIEN_KHAI.md: file này chỉ dùng để hướng dẫn triển khai.

Với KB_HIPS_THUOC, upload:
- 10_DANH_MUC_THUOC.csv
- 10_DANH_MUC_THUOC_TOM_TAT.md

### Bước 4: Chia chunk
Nên để chunk vừa phải để bot không lấy quá dài.
Gợi ý:
- Markdown FAQ: chunk theo heading
- CSV thuốc: để Dify tự xử lý theo hàng
- Chunk size khoảng 500 đến 800 ký tự nếu chỉnh tay
- Overlap vừa phải, khoảng 50 đến 100 ký tự

### Bước 5: Tạo chatbot app
- Vào Studio
- Create Application
- Chọn Chatbot
- Đặt tên: Trợ lý HIPS
- Dán prompt hệ thống từ file 08_PROMPT_HE_THONG_DE_XUAT.md
- Gắn 2 knowledge base vừa tạo vào app

### Bước 6: Cấu hình retrieval
Gợi ý thực tế:
- Bật knowledge retrieval
- Top K: 3 đến 5
- Bật citation nếu Dify plan của bạn hỗ trợ
- Nếu có thể, dùng hybrid search hoặc weighted score để câu hỏi ngắn như "quy trình khám" vẫn khớp từ khóa tốt
- Nếu dùng score threshold, đừng đặt quá cao ở giai đoạn đầu; nên test quanh 0.5 đến 0.65 rồi tăng dần
- Nếu câu hỏi về thuốc bị trả lời thiếu chính xác, tăng Top K cho KB thuốc

### Bước 7: Test
Dùng file 09_BO_CAU_HOI_TEST_CHATBOT.md để test lần lượt.

## 5. Cách bot nên trả lời theo từng nhóm câu hỏi
### Nhóm 1: Quy trình khám
Bot nên trả lời theo các bước:
1. đặt lịch
2. chuẩn bị giấy tờ
3. đến bệnh viện
4. tiếp nhận
5. khám
6. xét nghiệm nếu có
7. nhận đơn thuốc và thanh toán

### Nhóm 2: Cổng bệnh nhân
Bot nên chỉ dùng đúng các chức năng có trong source:
- profile
- appointments
- booking
- records
- labs
- prescriptions
- payments
- notifications

### Nhóm 3: Thuốc
Bot nên ưu tiên format rõ:
- tên thuốc
- mã thuốc
- thành phần
- giá bán
- giá nhập
- số lượng tồn
- hướng dẫn sử dụng
- danh mục

### Nhóm 4: Gợi ý khoa/phòng
Bot chỉ được định hướng sơ bộ, không được chẩn đoán chắc chắn.

## 6. Tính năng bổ sung nên bật ngay
Tính năng tôi đề xuất là:
### Gợi ý bước tiếp theo
Ví dụ:
- đã đặt lịch rồi thì làm gì
- đã có xét nghiệm rồi thì làm gì
- đã có đơn thuốc rồi thì làm gì
- quên mật khẩu thì làm gì

Tính năng này rất hợp chatbot bệnh viện vì người dùng hỏi theo tình huống rất nhiều.

## 7. Điều tôi thấy còn thiếu nếu muốn bot mạnh hơn nữa
Hiện bộ này đã dùng được ngay, nhưng để tốt hơn bạn nên bổ sung thêm tài liệu thật của bệnh viện nếu có:
- bảng giờ làm việc
- quy định BHYT thật
- quy định giá khám thật
- sơ đồ tòa nhà
- số hotline từng bộ phận
- danh sách câu hỏi thường gặp từ người dùng thật

## 8. Gợi ý lộ trình sau khi bot chạy ổn
Giai đoạn 1:
- chạy bot FAQ + tra cứu thuốc + hướng dẫn cổng bệnh nhân

Giai đoạn 2:
- nối API HIPS để bot tra cứu thời gian thực như lịch khám, hồ sơ cá nhân, thanh toán

Giai đoạn 3:
- nhúng bot vào public portal hoặc patient portal

## 9. Kết luận
Nếu mục tiêu là làm nhanh, ít tốn và có sản phẩm thật sớm, thì bộ tài liệu này đủ để bạn bắt đầu ngay trên Dify Cloud.
