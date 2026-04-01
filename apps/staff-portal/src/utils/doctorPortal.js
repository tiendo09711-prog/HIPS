export function getDoctorPortalLabel() {
  return "Bác sĩ";
}

export function getDoctorNavItems() {
  return [
    { to: "/", label: "Tổng quan" },
    { to: "/profile", label: "Hồ sơ bác sĩ" },
    { to: "/schedules", label: "Lịch làm việc" },
    { to: "/appointments", label: "Khám bệnh" },
    { to: "/records", label: "Bệnh án & chẩn đoán" },
    { to: "/labs", label: "Xét nghiệm" },
    { to: "/prescriptions", label: "Kê đơn thuốc" },
  ];
}
