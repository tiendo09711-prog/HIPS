# HIPS Admin Portal

Admin Portal là website dành cho quản trị viên hệ thống bệnh viện. Admin quản lý tài khoản, khoa phòng, bác sĩ, lịch khám, tin tức, thuốc, doanh thu, audit và cấu hình tenant.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\admin-portal
npm install
npm run dev -- --port 5176
```

Mở `http://localhost:5176`.

## Biến Môi Trường

```env
VITE_API_BASE=http://localhost:4000/api
VITE_TENANT_ID=
VITE_PUBLIC_PORTAL_URL=http://localhost:5173
VITE_PATIENT_PORTAL_URL=http://localhost:5174
VITE_STAFF_PORTAL_URL=http://localhost:5175
VITE_ADMIN_PORTAL_URL=http://localhost:5176
VITE_SSO_PORTAL_URL=http://localhost:5178
```

## Luồng Hoạt Động

1. Admin đăng nhập qua SSO.
2. App kiểm tra token và role `ADMIN`.
3. Dashboard `/` xem thống kê tổng quan.
4. `/accounts/patients` quản lý tài khoản bệnh nhân.
5. `/accounts/staff` quản lý tài khoản nhân viên.
6. `/accounts/gov` quản lý tài khoản cơ quan quản lý.
7. `/departments` quản lý khoa phòng.
8. `/schedules` quản lý lịch khám.
9. `/schedules/chart` xem lịch theo biểu đồ.
10. `/inventory` quản lý tồn kho thuốc.
11. `/revenue` xem doanh thu.
12. `/news` quản lý tin tức public.
13. `/audit` xem log thao tác.
14. `/settings` cấu hình thông tin bệnh viện.

## Điểm Cần Nắm Khi Trình Bày

- Admin Portal là trung tâm cấu hình và quản trị dữ liệu.
- Admin có quyền cao nhất trong hệ thống.
- Dữ liệu public như khoa phòng, bác sĩ, tin tức, lịch khám đều có thể được quản lý từ Admin Portal.
