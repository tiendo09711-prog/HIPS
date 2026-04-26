import React, { useEffect, useRef, useState } from "react";
import { askHipsChat } from "../utils/hipsChat.js";

const SUGGESTIONS = [
  "Tôi muốn xem đơn thuốc thì vào đâu?",
  "Tôi coi kết quả xét nghiệm chỗ nào?",
  "Sau khi khám xong tôi xem lại thông tin ở đâu?",
  "Tôi quên mật khẩu thì làm sao?",
];

const INITIAL_MESSAGES = [
  {
    role: "assistant",
    text: "Xin chào, tôi là trợ lý HIPS. Bạn cần hỗ trợ vấn đề gì?",
  },
];

function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hips-chat-fab-icon">
      <path
        d="M5 5.5A3.5 3.5 0 0 1 8.5 2h7A3.5 3.5 0 0 1 19 5.5v6A3.5 3.5 0 0 1 15.5 15H10l-4.65 3.2A.85.85 0 0 1 4 17.5v-12Z"
        fill="currentColor"
      />
      <path d="M8 7.5h8M8 10.5h5.7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="hips-chat-send-icon">
      <path d="M3.7 4.2 21 12 3.7 19.8l1.6-6.2L13 12 5.3 10.4 3.7 4.2Z" fill="currentColor" />
    </svg>
  );
}

function BrandMark({ compact = false }) {
  return (
    <span className={compact ? "hips-chat-brand-mark compact" : "hips-chat-brand-mark"} aria-hidden="true">
      <span>H</span>
    </span>
  );
}

export default function HipsChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [loading, setLoading] = useState(false);
  const messageEndRef = useRef(null);

  useEffect(() => {
    if (open) {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, loading, open]);

  async function submitQuestion(value) {
    const question = String(value || input).trim();
    if (!question || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setLoading(true);

    try {
      const result = await askHipsChat(question);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: result.answer || "Hiện tại tài liệu HIPS chưa có đủ thông tin để trả lời câu hỏi này.",
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: error.message || "Chatbot đang gặp lỗi kết nối. Bạn thử lại sau ít phút.",
          tone: "error",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitQuestion();
  }

  return (
    <div className={open ? "hips-chat-widget open" : "hips-chat-widget"}>
      {open ? (
        <section className="hips-chat-panel" role="dialog" aria-label="Trợ lý HIPS">
          <header className="hips-chat-header">
            <div className="hips-chat-header-main">
              <BrandMark />
              <div>
                <div className="hips-chat-kicker">HIPS Assistant</div>
                <h2>Trợ lý HIPS</h2>
                <p>Sẵn sàng hỗ trợ lịch hẹn, kết quả xét nghiệm, đơn thuốc và thông tin hồ sơ.</p>
              </div>
            </div>
            <button type="button" className="hips-chat-close" onClick={() => setOpen(false)} aria-label="Đóng chatbot">
              ×
            </button>
          </header>

          <div className="hips-chat-suggestions" aria-label="Câu hỏi gợi ý">
            {SUGGESTIONS.map((item) => (
              <button type="button" key={item} onClick={() => submitQuestion(item)} disabled={loading}>
                {item}
              </button>
            ))}
          </div>

          <div className="hips-chat-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div className={`hips-chat-message-row ${message.role}`} key={`${message.role}-${index}`}>
                {message.role === "assistant" ? <BrandMark compact /> : null}
                <div className={`hips-chat-message ${message.tone === "error" ? "error" : ""}`}>{message.text}</div>
              </div>
            ))}
            {loading ? (
              <div className="hips-chat-message-row assistant">
                <BrandMark compact />
                <div className="hips-chat-message loading">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            ) : null}
            <div ref={messageEndRef} />
          </div>

          <form className="hips-chat-composer" onSubmit={handleSubmit}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Nhập câu hỏi của bạn..."
              aria-label="Nhập câu hỏi cho trợ lý HIPS"
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Gửi câu hỏi">
              <SendIcon />
            </button>
          </form>
        </section>
      ) : null}

      <button type="button" className="hips-chat-fab" onClick={() => setOpen((value) => !value)} aria-label="Mở trợ lý HIPS">
        <BrandMark compact />
        <span className="hips-chat-fab-text">Trợ lý HIPS</span>
        <ChatIcon />
      </button>
    </div>
  );
}
