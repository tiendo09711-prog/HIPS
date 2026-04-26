import React from "react";
import Card from "../components/Card.jsx";

export default function About({ tenant }) {
  const hospitalName = tenant?.name || "Bệnh viện Đa khoa PTIT";
  const hotlineNumber = tenant?.phone || "0971129058";
  const address = tenant?.address || "Đang cập nhật";

  return (
    <Card title="Giới thiệu bệnh viện">
      <div className="muted" style={{ lineHeight: 1.8 }}>
        <p>
          {hospitalName} là đơn vị y tế định hướng phát triển theo mô hình hiện đại, lấy người bệnh làm trung tâm
          trong mọi hoạt động khám, chữa bệnh và chăm sóc sức khỏe. Với mục tiêu xây dựng môi trường y tế chuyên
          nghiệp, tận tâm và thuận tiện, bệnh viện không ngừng nâng cao chất lượng chuyên môn, cải tiến quy trình
          tiếp đón và ứng dụng công nghệ thông tin nhằm mang đến cho người dân trải nghiệm khám chữa bệnh nhanh
          chóng, an toàn và hiệu quả.
        </p>

        <p>
          Tại {hospitalName}, chúng tôi tin rằng một cơ sở y tế chất lượng không chỉ đến từ năng lực chuyên môn mà
          còn đến từ sự tận tình trong phục vụ, sự minh bạch trong thông tin và khả năng đồng hành cùng người bệnh
          trong suốt quá trình chăm sóc sức khỏe. Đội ngũ y bác sĩ, điều dưỡng và nhân viên y tế luôn hướng đến tác
          phong chuyên nghiệp, trách nhiệm và thân thiện, giúp người bệnh an tâm hơn khi thăm khám và điều trị.
        </p>

        <p>
          Bên cạnh công tác khám chữa bệnh, {hospitalName} còn chú trọng xây dựng hệ thống thông tin bệnh viện hiện
          đại, hỗ trợ người dùng tiếp cận dễ dàng các dịch vụ như tìm hiểu thông tin bệnh viện, theo dõi tin tức,
          tra cứu khoa phòng, bác sĩ, lịch khám và đăng ký khám trực tuyến. Đây cũng là định hướng phát triển lâu dài
          nhằm nâng cao chất lượng phục vụ và tối ưu trải nghiệm cho bệnh nhân cũng như người nhà bệnh nhân.
        </p>

        <p>
          Với định hướng phục vụ cộng đồng, {hospitalName} mong muốn trở thành địa chỉ chăm sóc sức khỏe đáng tin cậy
          cho người dân trong khu vực và các vùng lân cận. Trong thời gian tới, bệnh viện sẽ tiếp tục hoàn thiện dịch
          vụ, mở rộng tiện ích và nâng cao chất lượng chăm sóc để đáp ứng ngày càng tốt hơn nhu cầu khám chữa bệnh của
          cộng đồng.
        </p>
      </div>

      <ul className="muted" style={{ marginTop: 16, lineHeight: 1.8 }}>
        <li>
          <strong>Giờ làm việc:</strong> 7:30 - 16:30 (Thứ 2 - Thứ 6), sáng Thứ 7 theo lịch
        </li>
        <li>
          <strong>Hotline:</strong> {hotlineNumber}
        </li>
        <li>
          <strong>Địa chỉ:</strong> {address}
        </li>
      </ul>
    </Card>
  );
}
