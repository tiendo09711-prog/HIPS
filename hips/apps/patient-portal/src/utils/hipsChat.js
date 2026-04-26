import { getStoredAccessToken } from "../auth/tokenStorage.js";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:4000/api";

export async function askHipsChat(question) {
  const accessToken = getStoredAccessToken();
  const response = await fetch(`${API_BASE_URL}/chatbot/ask`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "x-auth-scope": "patient",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ question }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.answer || data.message || data.detail || "Chatbot đang tạm thời không phản hồi.");
  }

  return data;
}

