# HIPS SSO Portal

HIPSSSO là website đăng nhập tập trung cho người dùng nội bộ như staff, admin và gov. Sau khi đăng nhập thành công, hệ thống điều hướng người dùng về đúng portal theo role.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\HIPSSSO
npm install
npm run dev -- --port 5178
```

Mở `http://localhost:5178`.

## Biến Môi Trường

```env
VITE_API_BASE=http://localhost:4000/api
VITE_PUBLIC_PORTAL_URL=http://localhost:5173
VITE_PATIENT_PORTAL_URL=http://localhost:5174
VITE_STAFF_PORTAL_URL=http://localhost:5175
VITE_ADMIN_PORTAL_URL=http://localhost:5176
VITE_GOV_PORTAL_URL=http://localhost:5177
VITE_SSO_PORTAL_URL=http://localhost:5178
```

## Luồng Hoạt Động

1. Người dùng truy cập `/login`.
2. Nhập username/email và mật khẩu.
3. Frontend gọi API đăng nhập nội bộ ở backend.
4. Backend xác thực tài khoản và trả JWT.
5. SSO xác định role của user.
6. Role `STAFF` chuyển sang Staff Portal.
7. Role `ADMIN` chuyển sang Admin Portal.
8. Role `GOV` chuyển sang Gov Portal.
9. Patient không đăng nhập ở SSO nội bộ; bệnh nhân dùng Patient Portal.

## Điểm Cần Nắm Khi Trình Bày

- SSO gom đăng nhập nội bộ vào một màn hình.
- Điều hướng theo role giúp tách giao diện và quyền nghiệp vụ.
- Token được truyền về portal đích để portal tiếp tục gọi API backend.
