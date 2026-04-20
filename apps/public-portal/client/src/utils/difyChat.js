const DEFAULT_SUGGESTIONS = [
  "Quy trinh kham lan dau nhu the nao?",
  "Toi can mang nhung giay to gi khi di kham?",
  "Cach dang nhap cong benh nhan HIPS?",
  "Toi nen kham khoa nao khi dau da day?",
  "Thuoc nao co thanh phan paracetamol?",
];

function normalizeBaseUrl(value) {
  return String(value || "https://udify.app").trim().replace(/\/+$/, "");
}

function parseSuggestions(rawValue) {
  const suggestions = String(rawValue || "")
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);

  return suggestions.length ? suggestions : DEFAULT_SUGGESTIONS;
}

function getStorageKey() {
  return String(import.meta.env.VITE_DIFY_CHATBOT_USER_STORAGE_KEY || "hips_bot_user_id").trim() || "hips_bot_user_id";
}

export function getOrCreateChatbotUserId() {
  const storageKey = getStorageKey();
  let userId = window.localStorage.getItem(storageKey);

  if (!userId) {
    userId = `hips_user_${window.crypto.randomUUID()}`;
    window.localStorage.setItem(storageKey, userId);
  }

  return userId;
}

export function createConversationId() {
  return window.crypto.randomUUID();
}

export function getDifyAssistantConfig() {
  const token = String(import.meta.env.VITE_DIFY_CHATBOT_TOKEN || "MxTEhF2uWL7pFDCY").trim();
  const directUrl = String(import.meta.env.VITE_DIFY_CHATBOT_URL || "").trim();
  const baseUrl = normalizeBaseUrl(import.meta.env.VITE_DIFY_CHATBOT_BASE_URL);
  const assistantUrl = directUrl || (token ? `${baseUrl}/chatbot/${token}` : "");

  return {
    enabled: Boolean(token || directUrl),
    token,
    baseUrl,
    assistantUrl,
    embedScriptUrl: `${baseUrl}/embed.min.js`,
    inputs: {},
    title: String(import.meta.env.VITE_DIFY_CHATBOT_TITLE || "Tro ly HIPS").trim() || "Tro ly HIPS",
    subtitle:
      String(
        import.meta.env.VITE_DIFY_CHATBOT_SUBTITLE ||
          "Hoi dap quy trinh kham, ho so can mang, khoa phong va huong dan cong benh nhan."
      ).trim() ||
      "Hoi dap quy trinh kham, ho so can mang, khoa phong va huong dan cong benh nhan.",
    botName: String(import.meta.env.VITE_DIFY_CHATBOT_NAME || "HIPS-BOT").trim() || "HIPS-BOT",
    avatarUrl:
      String(import.meta.env.VITE_DIFY_CHATBOT_AVATAR_URL || "https://i.ibb.co/bM5ZW21q/HIPS-BOT.png").trim() ||
      "https://i.ibb.co/bM5ZW21q/HIPS-BOT.png",
    suggestions: parseSuggestions(import.meta.env.VITE_DIFY_CHATBOT_SUGGESTIONS),
    buttonColor: String(import.meta.env.VITE_DIFY_CHATBOT_BUTTON_COLOR || "#1C64F2").trim() || "#1C64F2",
    buttonShadow:
      String(import.meta.env.VITE_DIFY_CHATBOT_BUTTON_SHADOW || "0 8px 24px rgba(28, 100, 242, 0.35)").trim() ||
      "0 8px 24px rgba(28, 100, 242, 0.35)",
    windowWidth: String(import.meta.env.VITE_DIFY_CHATBOT_WINDOW_WIDTH || "26rem").trim() || "26rem",
    windowHeight: String(import.meta.env.VITE_DIFY_CHATBOT_WINDOW_HEIGHT || "42rem").trim() || "42rem",
    windowRadius: String(import.meta.env.VITE_DIFY_CHATBOT_WINDOW_RADIUS || "18px").trim() || "18px",
    setupHint:
      "Bot dang dung ma nhung Dify. Ban co the doi token, avatar va mau sac bang cac bien VITE_DIFY_CHATBOT_* trong file env.",
    getOrCreateUserId: getOrCreateChatbotUserId,
    createConversationId,
  };
}
