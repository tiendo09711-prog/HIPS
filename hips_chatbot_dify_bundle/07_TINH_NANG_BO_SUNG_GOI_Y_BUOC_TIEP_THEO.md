# Tính năng bổ sung đề xuất cho chatbot

## Tên tính năng
Gợi ý bước tiếp theo cho bệnh nhân

## Vì sao nên có
Nhiều người không chỉ hỏi thông tin tĩnh, mà hỏi theo tình huống:
- Tôi đã đặt lịch rồi thì làm gì tiếp?
- Tôi có kết quả xét nghiệm rồi thì xem ở đâu?
- Tôi thấy đơn thuốc rồi thì nhận thuốc như thế nào?
- Tôi quên mật khẩu cổng bệnh nhân thì xử lý ra sao?

## Cách bot trả lời
Bot nên xác định người dùng đang ở giai đoạn nào:
1. Chưa có tài khoản
2. Đã có tài khoản nhưng chưa đặt lịch
3. Đã đặt lịch nhưng chưa đi khám
4. Đang chờ khám
5. Đã khám xong
6. Đã có xét nghiệm
7. Đã có đơn thuốc
8. Cần thanh toán

Sau đó bot trả lời theo checklist bước tiếp theo.

## Ví dụ
### Câu hỏi
Tôi đã đặt lịch rồi, giờ cần làm gì?

### Trả lời mẫu
Bạn nên làm theo thứ tự:
1. Kiểm tra lại ngày giờ khám và khoa/bác sĩ.
2. Chuẩn bị CCCD, BHYT, giấy tờ liên quan.
3. Đến sớm khoảng 15 đến 30 phút.
4. Theo dõi thông báo và số thứ tự nếu có.
5. Sau khi khám xong, vào patient portal để xem hồ sơ, xét nghiệm, đơn thuốc và thanh toán.

## Tính năng phụ an toàn
Gợi ý khoa/phòng sơ bộ theo triệu chứng, nhưng phải luôn nói rõ:
- chỉ là định hướng ban đầu
- không thay thế bác sĩ
- nếu có dấu hiệu nguy hiểm thì đi cấp cứu
