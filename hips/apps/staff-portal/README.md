# HIPS Staff Portal

Staff Portal là website dành cho nhân viên bệnh viện. Tùy loại nhân viên, hệ thống hỗ trợ điều phối lịch hẹn, khám bệnh, xét nghiệm, kê đơn, phát thuốc, thanh toán và xem doanh thu.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\staff-portal
npm install
npm run dev -- --port 5175
```

Mở `http://localhost:5175`.

## Biến Môi Trường

```env
VITE_API_BASE=http://localhost:4000/api
VITE_TENANT_ID=
VITE_PUBLIC_PORTAL_URL=http://localhost:5173
VITE_PATIENT_PORTAL_URL=http://localhost:5174
VITE_STAFF_PORTAL_URL=http://localhost:5175
VITE_SSO_PORTAL_URL=http://localhost:5178
```

## Luồng Hoạt Động

1. Nhân viên đăng nhập qua SSO.
2. App kiểm tra session và role `STAFF`.
3. Dashboard `/` hiển thị dữ liệu công việc theo vai trò.
4. `/profile` xem thông tin nhân viên.
5. `/schedules` xem lịch làm việc và lịch khám.
6. `/appointments` xử lý lịch hẹn.
7. `/records` cập nhật hồ sơ khám.
8. `/labs` xử lý chỉ định và kết quả xét nghiệm.
9. `/prescriptions` kê đơn, duyệt đơn hoặc phát thuốc tùy loại nhân viên.
10. `/inventory` xem tồn kho thuốc.
11. `/payments` xử lý thanh toán.
12. `/revenue` xem doanh thu.

## Vai Trò Nhân Viên

- Doctor: khám bệnh, hồ sơ, kê đơn.
- Nurse: hỗ trợ quy trình khám và xét nghiệm.
- Cashier: thanh toán.
- Pharmacist: thuốc, tồn kho, phát thuốc.

## Điểm Cần Nắm Khi Trình Bày

- Staff Portal mô phỏng luồng vận hành nội bộ của bệnh viện.
- Dữ liệu lịch hẹn từ Public/Patient Portal sẽ được staff xử lý tiếp.
- Hệ thống phân quyền theo role và loại nhân viên.
