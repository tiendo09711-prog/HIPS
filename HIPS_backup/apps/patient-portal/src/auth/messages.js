const MESSAGE_MAP = new Map([
  ["invalid credentials", "Tài khoản hoặc mật khẩu không đúng."],
  ["missing authentication token", "Phiên đăng nhập chưa hợp lệ."],
  ["invalid or expired token", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."],
  ["request failed", "Yêu cầu không thành công."],
  ["dang nhap that bai", "Đăng nhập thất bại."],
  ["tai khoan nay khong dung cho cong benh nhan", "Tài khoản này không dùng cho cổng bệnh nhân."],
  ["tai khoan noi bo khong dang nhap tai cong benh nhan", "Tài khoản nội bộ không đăng nhập tại cổng bệnh nhân."],
  ["email already exists", "Email đã tồn tại."],
  ["email da ton tai", "Email đã tồn tại."],
  ["ten dang nhap da ton tai", "Tên đăng nhập đã tồn tại."],
  ["ten dang nhap chi duoc dung 4-32 ky tu gom chu thuong, so, dau cham, gach duoi hoac gach ngang", "Tên đăng nhập chỉ được dùng 4-32 ký tự gồm chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang."],
  ["ten dang nhap co the su dung", "Tên đăng nhập có thể sử dụng."],
  ["so dien thoai hoac cccd da duoc su dung boi ho so khac", "Số điện thoại hoặc CCCD đã được sử dụng bởi hồ sơ khác."],
  ["so dien thoai hoac cccd da co tai khoan benh nhan", "Số điện thoại hoặc CCCD đã có tài khoản bệnh nhân."],
  ["so dien thoai da co tai khoan benh nhan", "Số điện thoại đã có tài khoản bệnh nhân."],
  ["cccd da co tai khoan benh nhan", "CCCD đã có tài khoản bệnh nhân."],
  ["so dien thoai hoac cccd khong hop le.", "Số điện thoại hoặc CCCD không hợp lệ."],
  ["thong tin dang ky khong hop le.", "Thông tin đăng ký không hợp lệ."],
  ["dang kiem tra ten dang nhap...", "Đang kiểm tra tên đăng nhập..."],
  ["khong kiem tra duoc ten dang nhap", "Không kiểm tra được tên đăng nhập."],
  ["khong kiem tra duoc so dien thoai va cccd", "Không kiểm tra được số điện thoại và CCCD."],
  ["ten dang nhap chua san sang de su dung.", "Tên đăng nhập chưa sẵn sàng để sử dụng."],
  ["khong kiem tra duoc thong tin dang ky", "Không kiểm tra được thông tin đăng ký."],
  ["khong tao duoc otp xac thuc", "Không tạo được OTP xác thực."],
  ["otp chua duoc tao. vui long gui otp moi.", "OTP chưa được tạo. Vui lòng gửi OTP mới."],
  ["otp da het han. vui long gui otp moi.", "OTP đã hết hạn. Vui lòng gửi OTP mới."],
  ["otp has expired", "OTP đã hết hạn. Vui lòng gửi OTP mới."],
  ["otp is invalid", "Mã OTP không đúng."],
  ["otp has already been used", "Mã OTP này đã được sử dụng."],
  ["otp has already been consumed", "Mã OTP này đã được sử dụng."],
  ["otp has not been verified", "OTP chưa được xác thực."],
  ["verified otp not found", "Không tìm thấy OTP đã xác thực."],
  ["vui long nhap day du 6 so otp.", "Vui lòng nhập đầy đủ 6 số OTP."],
  ["khong the hoan tat dang ky", "Không thể hoàn tất đăng ký."],
  ["khong the cap nhat mat khau", "Không thể cập nhật mật khẩu."],
  ["khong tim thay tai khoan phu hop", "Không tìm thấy tài khoản phù hợp."],
  ["password must contain at least 6 characters", "Mật khẩu phải có ít nhất 6 ký tự."],
]);

export function translateAuthMessage(message, fallback = "") {
  const normalizedMessage = String(message || "").trim();
  if (!normalizedMessage) {
    return fallback;
  }

  const translated = MESSAGE_MAP.get(normalizedMessage.toLowerCase());
  if (translated) {
    return translated;
  }

  return normalizedMessage;
}
