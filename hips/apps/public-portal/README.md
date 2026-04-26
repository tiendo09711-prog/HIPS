# HIPS Public Portal

Public Portal là website dành cho người dân hoặc bệnh nhân chưa đăng nhập. Web này hiển thị thông tin bệnh viện, tin tức, khoa phòng, bác sĩ, lịch khám, đặt lịch và chatbot HIPS.

## Chạy Local

```powershell
cd C:\Users\tiend\Desktop\hips\hips\apps\public-portal\client
npm install
npm run dev -- --port 5173
```

Mở `http://localhost:5173`.

## Biến Môi Trường

Tạo `client/.env` nếu cần:

```env
VITE_API_BASE=http://localhost:4000/api
VITE_TENANT_ID=
VITE_PATIENT_PORTAL_URL=http://localhost:5174
VITE_SSO_PORTAL_URL=http://localhost:5178
VITE_HOTLINE=0971 129 058
VITE_CONTACT_EMAIL=example@gmail.com
```

## Luồng Hoạt Động

1. Trang chủ hiển thị giới thiệu bệnh viện.
2. `/news` và `/news/:slug` hiển thị tin tức.
3. `/departments` và `/departments/:id` hiển thị khoa phòng.
4. `/doctors` và `/doctors/:id` hiển thị bác sĩ.
5. `/schedule` tra cứu lịch khám.
6. `/appointment` điều hướng sang Patient Portal khi cần đặt lịch.
7. `/appointment/success/:bookingCode` hiển thị kết quả đặt lịch.
8. `/results` tra cứu kết quả.
9. Chatbot HIPS nổi ở góc phải, gọi `POST /api/chatbot/ask` qua backend.

## API Chính

- `GET /api/public/settings`
- `GET /api/public/news`
- `GET /api/public/departments`
- `GET /api/public/doctors`
- `GET /api/public/schedules`
- `POST /api/public/appointments`
- `GET /api/public/appointments/:bookingCode`
- `POST /api/chatbot/ask`

## Điểm Cần Nắm Khi Trình Bày

- Đây là cổng công khai, không yêu cầu đăng nhập cho phần xem thông tin.
- Public Portal hỗ trợ người dân tìm thông tin trước khi đặt lịch.
- Chatbot không còn dùng Dify; giao diện chatbot là component React local và dữ liệu trả lời lấy từ RAG service.
