import React, { useMemo, useState } from "react";

const HOTLINE_NUMBER = import.meta.env.VITE_HOTLINE || "0971 129 058";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "tiendo09711@gmail.com";

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hotline-icon">
      <path
        d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.24c1.08.36 2.25.56 3.46.56a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.54 21 3 13.46 3 4a1 1 0 0 1 1-1h3.48a1 1 0 0 1 1 1c0 1.21.2 2.38.56 3.46a1 1 0 0 1-.24 1l-2.2 2.34Z"
        fill="currentColor"
      />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hotline-icon">
      <path
        d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4.8 3.6A.75.75 0 0 1 3 20V7a2 2 0 0 1 2-2Zm0 2v11.5L8.3 16H19V7H5Z"
        fill="currentColor"
      />
    </svg>
  );
}

const initialForm = {
  email: "",
  phone: "",
  message: "",
};

export default function HotlineWidget({ tenant }) {
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const hotlineNumber = tenant?.phone || HOTLINE_NUMBER;
  const hospitalName = tenant?.name || "bệnh viện";

  const hotlineHref = useMemo(
    () => `tel:${String(hotlineNumber).replace(/[^\d+]/g, "")}`,
    [hotlineNumber]
  );

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
  }

  function closeContactModal() {
    setContactOpen(false);
    setErrors({});
  }

  function handleSubmit(event) {
    event.preventDefault();

    const nextErrors = {};
    const normalizedEmail = form.email.trim();
    const normalizedPhone = form.phone.trim();
    const normalizedMessage = form.message.trim();

    if (!normalizedEmail) nextErrors.email = "Email là bắt buộc";
    if (!normalizedPhone) nextErrors.phone = "Số điện thoại là bắt buộc";
    if (!normalizedMessage) nextErrors.message = "Nội dung là bắt buộc";

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const subject = encodeURIComponent("Liên hệ hỗ trợ từ Public Portal");
    const body = encodeURIComponent(
      [
        `Email: ${normalizedEmail}`,
        `Số điện thoại: ${normalizedPhone}`,
        "",
        "Nội dung:",
        normalizedMessage,
      ].join("\n")
    );

    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setForm(initialForm);
    closeContactModal();
  }

  return (
    <>
      {contactOpen ? (
        <div className="contact-modal-backdrop" onClick={closeContactModal}>
          <div
            className="contact-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Liên hệ với chúng tôi"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="contact-modal-header">
              <h2>Liên hệ với chúng tôi</h2>
              <button
                type="button"
                className="contact-modal-close"
                onClick={closeContactModal}
                aria-label="Đóng biểu mẫu liên hệ"
              >
                ×
              </button>
            </div>

            <form className="contact-form" onSubmit={handleSubmit}>
              <div>
                <input
                  className={errors.email ? "field-error" : ""}
                  value={form.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder="Email"
                />
                {errors.email ? <div className="field-error-text">{errors.email}</div> : null}
              </div>

              <div>
                <input
                  className={errors.phone ? "field-error" : ""}
                  value={form.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder="Số điện thoại *"
                />
                {errors.phone ? <div className="field-error-text">{errors.phone}</div> : null}
              </div>

              <div>
                <label className="contact-form-label">Nội dung *</label>
                <textarea
                  rows="7"
                  className={errors.message ? "field-error" : ""}
                  value={form.message}
                  onChange={(event) => updateField("message", event.target.value)}
                />
                {errors.message ? <div className="field-error-text">{errors.message}</div> : null}
              </div>

              <button type="submit" className="btn primary contact-submit-btn">
                Gửi
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <div className="hotline-widget">
        {phoneOpen ? (
          <div className="hotline-card" role="dialog" aria-label="Hotline hỗ trợ đăng ký">
            <div className="hotline-card-top">
              <div>
                <div className="hotline-label">Hỗ trợ đăng ký tài khoản</div>
                <div className="hotline-number">{hotlineNumber}</div>
              </div>

              <button
                type="button"
                className="hotline-close"
                onClick={() => setPhoneOpen(false)}
                aria-label="Đóng hotline"
              >
                ×
              </button>
            </div>

            <div className="muted hotline-text">
              Nếu chưa rõ cách đăng ký tài khoản tại {hospitalName}, bạn có thể gọi hotline để được hướng dẫn nhanh.
            </div>

            <a className="btn primary hotline-call-btn" href={hotlineHref}>
              Gọi ngay
            </a>
          </div>
        ) : null}

        <button
          type="button"
          className="hotline-fab hotline-fab-message"
          onClick={() => setContactOpen(true)}
          aria-label="Mở form liên hệ qua email"
          title="Liên hệ qua email"
        >
          <MessageIcon />
        </button>

        <button
          type="button"
          className="hotline-fab"
          onClick={() => setPhoneOpen((value) => !value)}
          aria-label="Xem số hotline hỗ trợ"
          title="Xem số hotline hỗ trợ"
        >
          <PhoneIcon />
        </button>
      </div>
    </>
  );
}
