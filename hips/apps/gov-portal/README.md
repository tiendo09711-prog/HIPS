# HIPS Gov Portal

Gov Portal là website dành cho cơ quan quản lý hoặc vai trò báo cáo. Web này dùng để xem dashboard, báo cáo, tín hiệu dịch tễ, xuất dữ liệu và audit.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\gov-portal
npm install
npm run dev -- --port 5177
```

Mở `http://localhost:5177`.

## Biến Môi Trường

```env
VITE_API_BASE=http://localhost:4000/api
VITE_TENANT_ID=
VITE_PUBLIC_PORTAL_URL=http://localhost:5173
VITE_GOV_PORTAL_URL=http://localhost:5177
VITE_SSO_PORTAL_URL=http://localhost:5178
```

## Luồng Hoạt Động

1. Người dùng Gov đăng nhập qua SSO.
2. App kiểm tra token và role `GOV` hoặc `ADMIN`.
3. Dashboard `/` hiển thị tổng quan dữ liệu báo cáo.
4. `/reports` xem và tạo snapshot báo cáo.
5. `/epidemic` xem tín hiệu dịch tễ.
6. `/exports` xuất hoặc gửi dataset.
7. `/audit` xem log đồng bộ, retry khi cần.

## API Chính

- `GET /api/gov/dashboard`
- `GET /api/gov/reports`
- `POST /api/gov/reports/generate`
- `GET /api/gov/epidemic-signals`
- `GET /api/gov/export-summary`
- `GET /api/gov/exports/:dataset`
- `POST /api/gov/exports/:dataset/send`
- `GET /api/gov/audit-logs`

## Điểm Cần Nắm Khi Trình Bày

- Gov Portal dùng cho báo cáo và giám sát.
- Dữ liệu được tổng hợp từ lịch hẹn, hồ sơ khám, xét nghiệm, thanh toán.
- Có phân quyền `REPORT_VIEW` và `EPIDEMIC_REPORT_VIEW` ở backend.
