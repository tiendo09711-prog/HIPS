# Hướng dẫn sử dụng cổng bệnh nhân HIPS

## Các chức năng chính có trong source code
- Đăng ký tài khoản bệnh nhân
- Đăng nhập
- Quên mật khẩu
- Hồ sơ cá nhân
- Lịch hẹn khám
- Đặt lịch
- Thanh toán
- Hồ sơ khám
- Kết quả xét nghiệm
- Đơn thuốc
- Thông báo

## 1. Đăng ký tài khoản
Thông tin tối thiểu hệ thống đang yêu cầu:
- Họ và tên
- Số điện thoại
- Email
- Địa chỉ
- Số giấy tờ tùy thân identityNo
- Tên đăng nhập username
- Mật khẩu
- Số thẻ bảo hiểm y tế healthInsurance.cardNumber

Thông tin có thể kèm thêm:
- Giới tính
- Ngày sinh
- Tài liệu định danh
- Nơi ở hiện tại
- Thông tin bảo hiểm mở rộng
- Mã xác thực OTP nếu quy trình yêu cầu

## 2. Đăng nhập
- Người bệnh đăng nhập ở endpoint riêng cho patient.
- Chỉ tài khoản role PATIENT mới dùng được cổng bệnh nhân.
- Có thể đăng nhập bằng identifier và password.
- Identifier thường là username, email hoặc thông tin định danh được hệ thống cho phép.

## 3. Quên mật khẩu
Hệ thống có luồng reset password.
Thông tin tối thiểu cần có:
- phone
- identityNo
- password mới

## 4. Hồ sơ cá nhân
Người bệnh có thể:
- xem hồ sơ
- cập nhật hồ sơ

Các nhóm trường quan trọng:
- thông tin cơ bản
- giấy tờ tùy thân
- thông tin BHYT
- người liên hệ khẩn cấp

## 5. Đặt lịch khám
Có hai khả năng:
- đặt từ public portal
- đặt từ patient portal

Các dữ liệu liên quan:
- khoa
- bác sĩ
- lịch mở
- khung giờ
- lý do khám

## 6. Theo dõi lịch hẹn
Người bệnh có thể:
- xem danh sách lịch hẹn
- đổi lịch
- hủy lịch
- xem thông tin thanh toán gắn với lịch hẹn
- xem lại dữ liệu khám phát sinh sau buổi khám

## 7. Xem hồ sơ khám
Trong patient portal có mục records.
Đây là nơi xem lại hồ sơ khám đã được staff tạo.

## 8. Xem kết quả xét nghiệm
Trong patient portal có mục labs.
Người bệnh có thể xem:
- ngày chỉ định
- ngày hoàn tất
- ngày xác minh
- ngày có kết quả
- timeline các bước

## 9. Xem đơn thuốc
Trong patient portal có mục prescriptions.
Người bệnh có thể xem:
- đơn thuốc
- người kê đơn
- người duyệt
- người phát thuốc
- thời điểm phát thuốc
- xác nhận đã được hướng dẫn dùng thuốc

## 10. Thanh toán
Trong patient portal có mục payments.
Người bệnh có thể xem:
- số tiền phải cọc
- số dư cần thanh toán
- số tiền đã trả
- số tiền hoàn
- tình trạng thanh toán

## 11. Thông báo
Trong patient portal có mục notifications.
Người bệnh có thể:
- xem thông báo
- đánh dấu đã đọc
- đánh dấu tất cả đã đọc
