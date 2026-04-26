const MESSAGE_MAP = new Map([
  ["invalid credentials", "Tài khoản hoặc mật khẩu không đúng."],
  ["request failed", "Yêu cầu không thành công."],
  ["dang nhap that bai", "Đăng nhập thất bại."],
  ["tai khoan benh nhan khong dang nhap tai cong sso noi bo", "Tài khoản bệnh nhân không đăng nhập tại cổng SSO nội bộ."],
  ["tai khoan nay khong co quyen truy cap cong sso noi bo", "Tài khoản này không có quyền truy cập cổng SSO nội bộ."],
  ["missing authentication token", "Phiên đăng nhập nội bộ chưa hợp lệ."],
  ["invalid or expired token", "Phiên đăng nhập nội bộ đã hết hạn. Vui lòng đăng nhập lại."],
  ["user is not active", "Tài khoản hiện không hoạt động."],
]);

export function translateInternalAuthMessage(message, fallback = "") {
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
