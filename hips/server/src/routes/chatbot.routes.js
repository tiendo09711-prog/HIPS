const express = require("express");

const router = express.Router();

const DEFAULT_RAG_ASK_URL = "http://localhost:8001/ask";
const RAG_TIMEOUT_MS = Number(process.env.HIPS_RAG_TIMEOUT_MS || 120000);

router.post("/ask", async (req, res) => {
  const question = String(req.body?.question || "").trim();

  if (!question) {
    return res.status(400).json({
      answer: "Bạn vui lòng nhập câu hỏi.",
      contexts: [],
    });
  }

  const ragAskUrl = process.env.HIPS_RAG_ASK_URL || DEFAULT_RAG_ASK_URL;

  try {
    const response = await fetch(ragAskUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(RAG_TIMEOUT_MS),
    });

    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      data = null;
    }

    if (!response.ok) {
      return res.status(502).json({
        answer: "Chatbot đang gặp lỗi từ RAG service.",
        contexts: [],
        details: data?.detail || data?.message || `RAG service returned ${response.status}`,
      });
    }

    return res.json(data);
  } catch (error) {
    console.error("Chatbot proxy error:", error);

    return res.status(502).json({
      answer: "Chatbot đang gặp lỗi kết nối tới RAG service.",
      contexts: [],
    });
  }
});

module.exports = router;
