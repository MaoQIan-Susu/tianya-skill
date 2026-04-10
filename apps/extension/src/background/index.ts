type RecorderState = {
  ok: boolean;
  recording: boolean;
  sessionId: string;
  sequence: number;
  message: string;
};

type ActiveRecording = {
  sessionId: string;
};

const API_BASE = "http://localhost:4001";
const activeRecordings = new Map<number, ActiveRecording>();

async function updateTrainingSessionStatus(sessionId: string, status: "RECORDING" | "REVIEW") {
  try {
    await fetch(`${API_BASE}/api/training/sessions/${sessionId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
  } catch (error) {
    console.warn("failed to update training session status", error);
  }
}

function getRecorderBootstrap(apiBase: string) {
  const overlayId = "tianya-skill-duck-whistle-overlay";
  const stateKey = "__tianyaSkillDuckWhistleState__";
  const handlersKey = "__tianyaSkillDuckWhistleHandlers__";
  const toggleWindowMs = 1500;

  const globalScope = window as typeof window & Record<string, any>;

  if (globalScope[handlersKey]) {
    return;
  }

  const state =
    globalScope[stateKey] ||
    (globalScope[stateKey] = {
      recording: false,
      sessionId: "",
      sequence: 0,
      message: "尚未开始录制",
      starKeyTimes: [] as number[]
    });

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
    let overlay = document.getElementById(overlayId);

    if (!state.recording) {
      overlay?.remove();
      return;
    }

    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = overlayId;
      overlay.setAttribute(
        "style",
        [
          "position:fixed",
          "right:16px",
          "bottom:16px",
          "z-index:2147483647",
          "padding:10px 14px",
          "border-radius:12px",
          "background:#f0ac2f",
          "color:#2f200d",
          "font:13px/1.4 'Segoe UI',sans-serif",
          "box-shadow:0 10px 24px rgba(0,0,0,0.18)"
        ].join(";")
      );
      document.documentElement.appendChild(overlay);
    }

    overlay.textContent = `鸭哨录制中 | 会话 ${state.sessionId.slice(0, 8)}... | 事件 ${state.sequence}`;
  }

  async function sendEvent(payload: Record<string, unknown>) {
    if (!state.recording || !state.sessionId) {
      return;
    }

    state.sequence += 1;
    updateOverlay();

    const response = await fetch(`${apiBase}/api/training/sessions/${state.sessionId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId: state.sessionId,
        sequence: state.sequence,
        pageUrl: window.location.href,
        pageTitle: document.title,
        metadata: {},
        ...payload
      })
    });

    if (!response.ok) {
      state.sequence -= 1;
      updateOverlay();
      const message = await response.text();
      throw new Error(message || "上报录制事件失败");
    }
  }

  function isEditableTarget(target: EventTarget | null) {
    const node = target as HTMLElement | null;
    if (!node) {
      return false;
    }

    return Boolean(node.closest("input, textarea, [contenteditable='true'], [contenteditable=''], select"));
  }

  async function startRecording(nextSessionId: string, initialSequence = 0, emitPageView = true) {
    const trimmedSessionId = nextSessionId.trim();
    if (!trimmedSessionId) {
      throw new Error("训练会话 ID 不能为空");
    }

    state.recording = true;
    state.sessionId = trimmedSessionId;
    state.sequence = initialSequence;
    state.message = "正在录制当前页面";
    updateOverlay();

    if (emitPageView) {
      await sendEvent({
        eventType: "page_view",
        message: "Recording started"
      });
    }

    return {
      ok: true,
      recording: state.recording,
      sessionId: state.sessionId,
      sequence: state.sequence,
      message: state.message
    };
  }

  async function stopRecording() {
    if (state.recording) {
      try {
        await sendEvent({
          eventType: "note",
          message: "Recording stopped"
        });
      } catch {
        // 忽略最后一次上报失败，允许用户正常停止。
      }
    }

    state.recording = false;
    state.message = "已停止录制";
    updateOverlay();

    return {
      ok: true,
      recording: state.recording,
      sessionId: state.sessionId,
      sequence: state.sequence,
      message: state.message
    };
  }

  async function toggleRecordingByShortcut() {
    if (state.recording) {
      await stopRecording();
      return;
    }

    if (!state.sessionId) {
      state.message = "请先在扩展弹窗中填写训练会话 ID";
      return;
    }

    await startRecording(state.sessionId, state.sequence, true);
  }

  const clickHandler = (event: Event) => {
    const target = event.target as HTMLElement | null;
    void sendEvent({
      eventType: "click",
      locator: locatorFromElement(target),
      fieldLabel: target?.innerText?.trim()?.slice(0, 40),
      message: `Clicked ${target?.tagName?.toLowerCase() || "element"}`
    }).catch((error) => {
      state.message = error instanceof Error ? error.message : "点击事件记录失败";
    });
  };

  const changeHandler = (event: Event) => {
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
      state.message = error instanceof Error ? error.message : "字段变更记录失败";
    });
  };

  const keydownHandler = (event: KeyboardEvent) => {
    if (event.repeat || isEditableTarget(event.target) || event.key !== "*") {
      return;
    }

    const now = Date.now();
    state.starKeyTimes = [
      ...state.starKeyTimes.filter((time: number) => now - time <= toggleWindowMs),
      now
    ];

    if (state.starKeyTimes.length < 3) {
      return;
    }

    state.starKeyTimes = [];
    void toggleRecordingByShortcut().catch((error) => {
      state.message = error instanceof Error ? error.message : "快捷切换录制失败";
    });
  };

  document.addEventListener("click", clickHandler, true);
  document.addEventListener("change", changeHandler, true);
  document.addEventListener("keydown", keydownHandler, true);

  globalScope[handlersKey] = {
    startRecording,
    stopRecording,
    getState: () => ({
      ok: true,
      recording: Boolean(state.recording),
      sessionId: String(state.sessionId || ""),
      sequence: Number(state.sequence || 0),
      message: String(state.message || "尚未开始录制")
    }),
    setSessionId: (nextSessionId: string) => {
      state.sessionId = nextSessionId.trim();
      updateOverlay();
    }
  };
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    throw new Error("未找到当前标签页");
  }

  if (!tab.url || !/^https?:\/\//.test(tab.url)) {
    throw new Error("请先切换到可录制的网页，再启动扩展");
  }

  return tab.id;
}

async function executeOnTab<T>(tabId: number, func: (...args: any[]) => T, args: any[] = []) {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func,
    args
  });

  return result?.result as T;
}

async function ensureRecorderInjected(tabId: number) {
  await executeOnTab(tabId, getRecorderBootstrap, [API_BASE]);
}

async function fetchExistingSequence(sessionId: string) {
  const response = await fetch(`${API_BASE}/api/training/sessions`);
  if (!response.ok) {
    return 0;
  }

  const sessions = (await response.json()) as Array<{ id: string; events?: unknown[] }>;
  const session = sessions.find((item) => item.id === sessionId);
  return Array.isArray(session?.events) ? session.events.length : 0;
}

async function startRecordingOnTab(sessionId: string) {
  const tabId = await getActiveTabId();
  const initialSequence = await fetchExistingSequence(sessionId);

  if (initialSequence > 0) {
    throw new Error("当前训练会话已经录制过，MVP 仅支持单次录制。请新建一条训练会话。");
  }

  await ensureRecorderInjected(tabId);

  const state = await executeOnTab<RecorderState>(
    tabId,
    (nextSessionId: string, nextSequence: number) => {
      const globalScope = window as typeof window & Record<string, any>;
      return globalScope.__tianyaSkillDuckWhistleHandlers__.startRecording(
        nextSessionId,
        nextSequence,
        true
      );
    },
    [sessionId, initialSequence]
  );

  activeRecordings.set(tabId, { sessionId });
  await chrome.storage.local.set({ recorderSessionId: sessionId });
  await updateTrainingSessionStatus(sessionId, "RECORDING");

  return state;
}

async function stopRecordingOnTab() {
  const tabId = await getActiveTabId();
  await ensureRecorderInjected(tabId);

  const state = await executeOnTab<RecorderState>(tabId, () => {
    const globalScope = window as typeof window & Record<string, any>;
    return globalScope.__tianyaSkillDuckWhistleHandlers__.stopRecording();
  });

  if (state.sessionId) {
    await updateTrainingSessionStatus(state.sessionId, "REVIEW");
  }

  activeRecordings.delete(tabId);
  await chrome.storage.local.remove(["recorderSessionId"]);
  return state;
}

async function getRecordingStateForActiveTab() {
  const tabId = await getActiveTabId();
  await ensureRecorderInjected(tabId);

  const state = await executeOnTab<RecorderState>(tabId, () => {
    const globalScope = window as typeof window & Record<string, any>;
    return globalScope.__tianyaSkillDuckWhistleHandlers__.getState();
  });

  const active = activeRecordings.get(tabId);
  if (active?.sessionId && !state.sessionId) {
    return {
      ...state,
      sessionId: active.sessionId
    };
  }

  return state;
}

chrome.runtime.onInstalled.addListener(() => {
  console.log("duck-whistle extension installed");
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  const active = activeRecordings.get(tabId);
  if (!active || changeInfo.status !== "complete" || !tab.url || !/^https?:\/\//.test(tab.url)) {
    return;
  }

  void ensureRecorderInjected(tabId)
    .then(async () => {
      const initialSequence = await fetchExistingSequence(active.sessionId);
      await executeOnTab(
        tabId,
        (sessionId: string, nextSequence: number) => {
          const globalScope = window as typeof window & Record<string, any>;
          globalScope.__tianyaSkillDuckWhistleHandlers__.setSessionId(sessionId);
          return globalScope.__tianyaSkillDuckWhistleHandlers__.startRecording(
            sessionId,
            nextSequence,
            true
          );
        },
        [active.sessionId, initialSequence]
      );
    })
    .catch((error) => {
      console.warn("failed to resume recorder after navigation", error);
    });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "START_RECORDING") {
    void startRecordingOnTab(String(message.sessionId || ""))
      .then((state) => sendResponse(state))
      .catch((error) => {
        sendResponse({
          ok: false,
          recording: false,
          sessionId: String(message.sessionId || ""),
          sequence: 0,
          message: error instanceof Error ? error.message : "开始录制失败"
        } satisfies RecorderState);
      });
    return true;
  }

  if (message?.type === "STOP_RECORDING") {
    void stopRecordingOnTab()
      .then((state) => sendResponse(state))
      .catch((error) => {
        sendResponse({
          ok: false,
          recording: false,
          sessionId: "",
          sequence: 0,
          message: error instanceof Error ? error.message : "停止录制失败"
        } satisfies RecorderState);
      });
    return true;
  }

  if (message?.type === "GET_RECORDING_STATE") {
    void getRecordingStateForActiveTab()
      .then((state) => sendResponse(state))
      .catch((error) => {
        sendResponse({
          ok: false,
          recording: false,
          sessionId: "",
          sequence: 0,
          message: error instanceof Error ? error.message : "读取录制状态失败"
        } satisfies RecorderState);
      });
    return true;
  }

  return false;
});
