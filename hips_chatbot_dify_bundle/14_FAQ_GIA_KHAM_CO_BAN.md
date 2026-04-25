# Giá khám và chi phí cơ bản - bản chatbot khởi tạo

Lưu ý rất quan trọng:
Tài liệu này là bản khởi tạo để chatbot xử lý câu hỏi về chi phí. Nếu chưa có bảng giá chính thức được bệnh viện xác nhận, chatbot không được tự bịa giá khám, giá dịch vụ hay mức thanh toán cụ thể.

## Nguyên tắc trả lời về giá

1. Chỉ báo giá khi knowledge base có số liệu cụ thể và được xác nhận.
2. Nếu chưa có bảng giá chính thức, phải trả lời trung thực rằng hiện chatbot chưa có dữ liệu giá chính xác.
3. Không suy đoán giá khám theo khoa, bác sĩ, loại bảo hiểm hoặc thời điểm.
4. Nếu người dùng hỏi chi phí tổng buổi khám, nhắc rằng chi phí thực tế có thể phụ thuộc vào:
   - loại khám
   - bác sĩ hoặc khoa khám
   - xét nghiệm hoặc cận lâm sàng phát sinh
   - thuốc được kê
   - quyền lợi BHYT hoặc chính sách thanh toán áp dụng
5. Nếu hệ thống đã có mục payments thì chatbot có thể hướng người dùng vào patient portal để xem trạng thái thanh toán của hồ sơ cụ thể.

## Câu hỏi thường gặp

### Câu hỏi: Giá khám là bao nhiêu?

Trả lời:
Hiện tôi chưa thấy bảng giá khám chính thức trong dữ liệu chatbot đang được nạp. Chi phí khám có thể thay đổi theo loại khám, khoa, bác sĩ và các dịch vụ phát sinh. Bạn nên liên hệ quầy tiếp nhận hoặc bộ phận hỗ trợ để được báo giá chính xác.

### Câu hỏi: Khám với bác sĩ chuyên khoa có đắt hơn không?

Trả lời:
Hiện chatbot chưa có bảng giá chi tiết theo từng bác sĩ hoặc từng loại khám trong dữ liệu đang được nạp. Bạn nên liên hệ quầy tiếp nhận để được xác nhận mức phí chính xác.

### Câu hỏi: Tôi có BHYT thì chi phí còn bao nhiêu?

Trả lời:
Hiện chatbot chưa có đủ dữ liệu chính thức để khẳng định mức chi trả cụ thể sau BHYT. Mức thanh toán thực tế có thể phụ thuộc vào quyền lợi BHYT, giấy chuyển tuyến và loại dịch vụ phát sinh. Bạn nên liên hệ quầy tiếp nhận hoặc bộ phận hỗ trợ BHYT để được xác nhận.

### Câu hỏi: Tôi có thể xem tiền phải trả ở đâu?

Trả lời:
Nếu bạn đã có hồ sơ trong patient portal, bạn có thể vào mục payments để xem:

- số tiền phải cọc
- số dư cần thanh toán
- số tiền đã trả
- số tiền hoàn
- tình trạng thanh toán

### Câu hỏi: Tôi có thể biết tổng chi phí buổi khám trước khi đi không?

Trả lời:
Chatbot chỉ có thể cung cấp thông tin chi phí khi dữ liệu giá đã được nạp đầy đủ. Trong thực tế, tổng chi phí có thể thay đổi theo chỉ định khám, xét nghiệm, thuốc và hình thức thanh toán. Nếu bạn cần con số chính xác, nên liên hệ trực tiếp bệnh viện.

### Câu hỏi: Thuốc có giá không?

Trả lời:
Có. Nếu dữ liệu thuốc đã được nạp, chatbot có thể tra cứu giá bán, giá nhập, thành phần, số lượng tồn và hướng dẫn sử dụng của từng thuốc theo tên thuốc hoặc mã thuốc.

## Mẫu trả lời an toàn khi chưa có bảng giá

Sử dụng mẫu này:
"Hiện tôi chưa thấy bảng giá chính thức của dịch vụ đó trong dữ liệu chatbot đang được nạp. Để tránh cung cấp sai thông tin, bạn nên liên hệ quầy tiếp nhận hoặc bộ phận hỗ trợ của bệnh viện để được báo giá chính xác."

## Mẫu trả lời khi có dữ liệu thuốc

Sử dụng mẫu:

- Tên thuốc:
- Mã thuốc:
- Thành phần:
- Giá bán:
- Giá nhập:
- Số lượng tồn:
- Hướng dẫn sử dụng:
- Danh mục:

## Lưu ý cho chatbot

1. Được phép trả lời giá thuốc nếu knowledge base có dữ liệu cụ thể.
2. Không được tự suy ra giá khám từ giá thuốc hoặc ngược lại.
3. Không được tự hứa hẹn mức thanh toán sau BHYT khi chưa có dữ liệu xác nhận.
4. Nếu người dùng hỏi về hồ sơ thanh toán cá nhân, nên hướng họ vào patient portal hoặc bộ phận hỗ trợ.
