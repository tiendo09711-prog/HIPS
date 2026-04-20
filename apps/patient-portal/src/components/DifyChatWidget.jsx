import { useEffect } from "react";
import { getDifyAssistantConfig } from "../utils/difyChat.js";

function getBubbleButton() {
  return document.getElementById("dify-chatbot-bubble-button");
}

function getBubbleWindow() {
  return document.getElementById("dify-chatbot-bubble-window");
}

function removeWidgetArtifacts(token) {
  document.getElementById(token)?.remove();
  document.getElementById(`dify-embed-script-${token}`)?.remove();
  getBubbleButton()?.remove();
  getBubbleWindow()?.remove();
}

function ensureWidgetStyle(config) {
  const styleId = `dify-embed-style-${config.token}`;
  let styleTag = document.getElementById(styleId);

  if (!styleTag) {
    styleTag = document.createElement("style");
    styleTag.id = styleId;
    document.head.appendChild(styleTag);
  }

  styleTag.textContent = `
    #dify-chatbot-bubble-button {
      background-color: ${config.buttonColor} !important;
      box-shadow: ${config.buttonShadow} !important;
    }

    #dify-chatbot-bubble-window {
      width: ${config.windowWidth} !important;
      height: ${config.windowHeight} !important;
      border-radius: ${config.windowRadius} !important;
      overflow: hidden !important;
    }
  `;
}

function assignWidgetConfig(config) {
  window.difyChatbotConfig = {
    token: config.token,
    inputs: config.inputs,
    systemVariables: {
      user_id: config.getOrCreateUserId(),
      conversation_id: config.createConversationId(),
    },
    userVariables: {
      avatar_url: config.avatarUrl,
      name: config.botName,
    },
  };
}

export default function DifyChatWidget() {
  useEffect(() => {
    const config = getDifyAssistantConfig();

    if (!config.enabled || !config.token) return undefined;

    let retryTimeoutId = null;
    let cancelled = false;

    const mountWidget = (forceReload = false) => {
      if (cancelled) return;

      assignWidgetConfig(config);
      ensureWidgetStyle(config);

      if (forceReload) {
        removeWidgetArtifacts(config.token);
      }

      const existingScript = document.getElementById(config.token);
      if (!existingScript) {
        const scriptTag = document.createElement("script");
        scriptTag.src = config.embedScriptUrl;
        scriptTag.id = config.token;
        scriptTag.async = true;
        document.body.appendChild(scriptTag);
      }
    };

    mountWidget(false);

    retryTimeoutId = window.setTimeout(() => {
      if (!getBubbleButton() && !getBubbleWindow()) {
        mountWidget(true);
      }
    }, 1800);

    return () => {
      cancelled = true;
      if (retryTimeoutId) {
        window.clearTimeout(retryTimeoutId);
      }
    };
  }, []);

  return null;
}
