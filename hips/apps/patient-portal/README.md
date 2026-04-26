# HIPS Patient Portal

Patient Portal là website dành cho bệnh nhân. Bệnh nhân đăng nhập để xem hồ sơ cá nhân, lịch hẹn, kết quả xét nghiệm, đơn thuốc, thanh toán, thông báo và dùng chatbot HIPS.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\patient-portal
npm install
npm run dev -- --port 5174
```

Mở `http://localhost:5174`.

## Biến Môi Trường

```env
VITE_API_BASE=http://localhost:4000/api
VITE_TENANT_ID=
VITE_PUBLIC_PORTAL_URL=http://localhost:5173
VITE_PATIENT_PORTAL_URL=http://localhost:5174
VITE_SSO_PORTAL_URL=http://localhost:5178
VITE_HOTLINE=0971 129 058
VITE_CONTACT_EMAIL=example@gmail.com
```

## Luồng Hoạt Động

1. Người dùng chưa đăng nhập sẽ được đưa về `/auth/login`.
2. Bệnh nhân có thể đăng nhập, đăng ký hoặc quên mật khẩu.
3. Sau khi đăng nhập, app gọi `/api/auth/me` để kiểm tra token.
4. Dashboard `/` tổng hợp thông tin hồ sơ bệnh nhân.
5. `/profile` xem và cập nhật hồ sơ cá nhân.
6. `/appointments` hiển thị lịch hẹn và trạng thái chờ.
7. `/booking` tạo lịch khám mới.
8. `/reschedule` đổi lịch khám.
9. `/records` xem hồ sơ khám.
10. `/labs` xem kết quả xét nghiệm.
11. `/prescriptions` xem đơn thuốc.
12. `/payments` xem và xử lý thanh toán.
13. `/notifications` xem thông báo.
14. Chatbot HIPS nổi ở góc phải, gọi `POST /api/chatbot/ask` qua backend.

## API Chính

- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/patient/profile`
- `PUT /api/patient/profile`
- `GET /api/patient/appointments`
- `POST /api/patient/appointments`
- `GET /api/patient/records`
- `GET /api/patient/labs`
- `GET /api/patient/prescriptions`
- `GET /api/patient/payments`
- `GET /api/patient/notifications`
- `POST /api/chatbot/ask`

## Điểm Cần Nắm Khi Trình Bày

- Patient Portal là nơi bệnh nhân theo dõi toàn bộ quá trình khám.
- Token đăng nhập được lưu ở localStorage hoặc cookie.
- Chatbot giúp bệnh nhân hỏi nhanh các câu như xem đơn thuốc, xem xét nghiệm, quên mật khẩu, quy trình khám.
