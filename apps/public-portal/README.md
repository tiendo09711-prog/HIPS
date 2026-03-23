# HIPS — Public Portal (Giai đoạn 2)

Zip này gồm:
- `client/`: React (Vite) Public Portal (list + detail + đặt lịch online)
- `server-addon/`: các file backend (MVC + REST) để bạn copy vào `server/src/` hiện tại

## 1) Chạy Frontend (Public Portal)

```bash
cd client
npm i
# tạo file .env (hoặc sửa trực tiếp)
cp .env.example .env
npm run dev
```

Mặc định FE gọi API: `VITE_API_BASE=http://localhost:4000/api`

⚠️ Backend của bạn đang yêu cầu multi-tenant bằng query `tenantId`, nên FE sẽ tự đính kèm `tenantId` vào mọi request.
Bạn cần set thêm trong `client/.env`:

```env
VITE_TENANT_ID=<TENANT_OBJECT_ID>
```

Lấy `<TENANT_OBJECT_ID>` bằng MongoDB Compass: collection `tenants` → tìm `code=BV001` (hoặc code bạn seed) → copy `_id`.

## 2) Tích hợp Backend (server-addon)

### 2.1. Copy file
Copy toàn bộ thư mục `server-addon/src/` vào đúng `server/src/` repo của bạn (merge theo cây thư mục).

Ví dụ:
- `server-addon/src/models/*`  -> `server/src/models/*`
- `server-addon/src/controllers/*` -> `server/src/controllers/*`
- `server-addon/src/routes/*` -> `server/src/routes/*`
- `server-addon/src/middlewares/*` -> `server/src/middlewares/*`
- `server-addon/src/seeds/seedPublicPortal.js` -> `server/src/seeds/seedPublicPortal.js`

### 2.2. Mount routes trong app.js
Trong file `server/src/app.js` (hoặc nơi bạn mount routes), thêm:

```js
import publicPortalRoutes from "./routes/publicPortal.routes.js";
import adminPortalRoutes from "./routes/adminPortal.routes.js";

app.use("/api/public", publicPortalRoutes);
app.use("/api/admin", adminPortalRoutes);
```

> Nếu bạn đã có middleware auth riêng, bạn có thể **thay** `server-addon/src/middlewares/*` bằng middleware của bạn.
> Hiện tại middleware trong zip dùng JWT Bearer đơn giản để bảo vệ `/api/admin/*`.

### 2.3. Seed dữ liệu mẫu cho Public Portal
```bash
cd server
node src/seeds/seedPublicPortal.js
```

Seed sẽ tìm tenant code `HOSP1` (nếu không có sẽ tự tạo) và tạo:
- departments, doctors (staffProfiles), newsPosts, schedules 3 ngày gần nhất.

## 3) API có sẵn

Public:
- GET  `/api/public/news`
- GET  `/api/public/news/:slug`
- GET  `/api/public/departments`
- GET  `/api/public/departments/:id`
- GET  `/api/public/doctors`
- GET  `/api/public/doctors/:id`
- GET  `/api/public/schedules`
- POST `/api/public/appointments`
- GET  `/api/public/appointments/:bookingCode`

Admin (CRUD đơn giản — cần token ADMIN):
- /api/admin/news
- /api/admin/departments
- /api/admin/doctors
- /api/admin/schedules

## 4) Ghi chú
- Collections/fields bám theo nguồn dự án: `newsPosts`, `departments`, `staffProfiles`, `schedules`, `appointments`, `patientProfiles`, `tenants`, `users`.
- Port backend theo giai đoạn trước: 4000.
