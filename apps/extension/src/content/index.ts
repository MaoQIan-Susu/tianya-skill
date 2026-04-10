import type { PlasmoCSConfig } from "plasmo";

export const config: PlasmoCSConfig = {
  matches: ["<all_urls>"]
};

const API_BASE = "http://localhost:4001";
const STAR_TRIGGER_WINDOW_MS = 1500;
const OVERLAY_ID = "tianya-skill-recorder-overlay";

let recording = false;
let sessionId = "";
let sequence = 0;
let statusMessage = "未开始录制";
let starKeyTimes: number[] = [];

function locatorFromElement(target: Element | null) {
  if (!(target instanceof HTMLElement)) {
    return undefined;
  }

  if (target.id) {
    return { strategy: "css", value: `#${target.id}` };
  }

  const name = target.getAttribute("name");
  if (name) {
    return { strategy: "css", value: `[name="${name}"]` };
  }

  return { strategy: "css", value: target.tagName.toLowerCase() };
}

function updateOverlay() {
  let overlay = document.getElementById(OVERLAY_ID);

  if (!recording) {
    overlay?.remove();
    return;
  }

  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute(
      "style",
      [
        "position:fixed",
        "right:16px",
        "bottom:16px",
        "z-index:2147483647",
        "padding:10px 14px",
        "border-radius:12px",
        "background:#127a56",
        "color:#ffffff",
        "font:13px/1.4 'Segoe UI',sans-serif",
        "box-shadow:0 10px 24px rgba(0,0,0,0.18)"
      ].join(";")
    );
    document.documentElement.appendChild(overlay);
  }

  overlay.textContent = `录制中 | 会话 ${sessionId.slice(0, 8)}... | 已记录 ${sequence} 条`;
}

async function sendEvent(payload: Record<string, unknown>) {
  if (!recording || !sessionId) {
    return;
  }

  sequence += 1;
  updateOverlay();

  const response = await fetch(`${API_BASE}/api/training/sessions/${sessionId}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId,
      sequence,
      pageUrl: window.location.href,
      pageTitle: document.title,
      metadata: {},
      ...payload
    })
  });

  if (!response.ok) {
    sequence -= 1;
    updateOverlay();
    const message = await response.text();
    throw new Error(message || "上报录制事件失败");
  }
}

async function startRecording(nextSessionId: string) {
  const trimmedSessionId = nextSessionId.trim();
  if (!trimmedSessionId) {
    throw new Error("训练会话 ID 不能为空");
  }

  recording = true;
  sessionId = trimmedSessionId;
  sequence = 0;
  statusMessage = "正在录制当前页面";
  await chrome.storage.local.set({ recorderSessionId: trimmedSessionId });
  updateOverlay();

  await sendEvent({
    eventType: "page_view",
    message: "Recording started"
  });
}

async function stopRecording() {
  if (recording) {
    try {
      await sendEvent({
        eventType: "note",
        message: "Recording stopped"
      });
    } catch {
      // Ignore final delivery errors to avoid trapping the user in recording mode.
    }
  }

  recording = false;
  statusMessage = "已停止录制";
  updateOverlay();
}

async function toggleRecordingByShortcut() {
  if (recording) {
    await stopRecording();
    return;
  }

  const stored = await chrome.storage.local.get(["recorderSessionId"]);
  const storedSessionId = typeof stored.recorderSessionId === "string" ? stored.recorderSessionId : "";
  if (!storedSessionId) {
    statusMessage = "请先在扩展弹窗中填写训练会话 ID";
    return;
  }

  await startRecording(storedSessionId);
}

function isEditableTarget(target: EventTarget | null) {
  const node = target as HTMLElement | null;
  if (!node) {
    return false;
  }

  return Boolean(
    node.closest("input, textarea, [contenteditable='true'], [contenteditable=''], select")
  );
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement | null;
  void sendEvent({
    eventType: "click",
    locator: locatorFromElement(target),
    fieldLabel: target?.innerText?.trim()?.slice(0, 40),
    message: `Clicked ${target?.tagName?.toLowerCase() || "element"}`
  }).catch((error) => {
    statusMessage = error instanceof Error ? error.message : "点击事件记录失败";
  });
});

document.addEventListener("change", (event) => {
  const target = event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
  if (!target) {
    return;
  }

  void sendEvent({
    eventType: target instanceof HTMLInputElement && target.type === "file" ? "upload" : "change",
    locator: locatorFromElement(target),
    fieldLabel: target.getAttribute("aria-label") || target.getAttribute("name") || target.id || undefined,
    fieldValuePreview: "value" in target ? String(target.value).slice(0, 80) : undefined
  }).catch((error) => {
    statusMessage = error instanceof Error ? error.message : "表单变更记录失败";
  });
});

document.addEventListener("keydown", (event) => {
  if (event.repeat || isEditableTarget(event.target) || event.key !== "*") {
    return;
  }

  const now = Date.now();
  starKeyTimes = [...starKeyTimes.filter((time) => now - time <= STAR_TRIGGER_WINDOW_MS), now];

  if (starKeyTimes.length < 3) {
    return;
  }

  starKeyTimes = [];
  void toggleRecordingByShortcut().catch((error) => {
    statusMessage = error instanceof Error ? error.message : "快捷录制切换失败";
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "START_RECORDING") {
    void startRecording(String(message.sessionId || ""))
      .then(() => {
        sendResponse({
          ok: true,
          recording,
          sessionId,
          sequence,
          message: statusMessage
        });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          recording,
          sessionId,
          sequence,
          message: error instanceof Error ? error.message : "开始录制失败"
        });
      });
    return true;
  }

  if (message?.type === "STOP_RECORDING") {
    void stopRecording()
      .then(() => {
        sendResponse({
          ok: true,
          recording,
          sessionId,
          sequence,
          message: statusMessage
        });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          recording,
          sessionId,
          sequence,
          message: error instanceof Error ? error.message : "停止录制失败"
        });
      });
    return true;
  }

  if (message?.type === "GET_RECORDING_STATE") {
    sendResponse({
      ok: true,
      recording,
      sessionId,
      sequence,
      message: statusMessage
    });
  }

  return false;
});
