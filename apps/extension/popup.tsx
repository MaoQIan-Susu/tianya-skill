import { useEffect, useState } from "react";

type RecorderState = {
  ok: boolean;
  recording: boolean;
  sessionId: string;
  sequence: number;
  message?: string;
};

const popupStyles = {
  shell: {
    width: 352,
    padding: 18,
    fontFamily: "Segoe UI, sans-serif",
    color: "#3b2a15",
    background: "linear-gradient(180deg, #fff8ec 0%, #fff2d5 100%)"
  },
  brandRow: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 10
  },
  mark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #f7cf78 0%, #f0ac2f 100%)",
    color: "#3c2710",
    fontSize: 22,
    fontWeight: 800
  },
  titleWrap: {
    display: "grid",
    gap: 2
  },
  title: {
    margin: 0,
    fontSize: 21,
    fontWeight: 800
  },
  titleHint: {
    margin: 0,
    color: "#8a6e3f",
    fontSize: 12,
    lineHeight: 1.4
  },
  desc: {
    margin: "0 0 12px",
    color: "#6f5a35",
    fontSize: 14,
    lineHeight: 1.55
  },
  input: {
    width: "100%",
    padding: 11,
    borderRadius: 12,
    border: "1px solid #e0c98f",
    background: "#fffaf0",
    color: "#3b2a15"
  },
  row: {
    display: "flex",
    gap: 8,
    marginTop: 12
  },
  button: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    border: "none",
    cursor: "pointer",
    fontWeight: 700
  },
  primary: {
    background: "linear-gradient(135deg, #f4c457 0%, #e39a21 100%)",
    color: "#2f200d"
  },
  secondary: {
    background: "#f5ead0",
    color: "#5e4721"
  },
  statusBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    background: "rgba(255, 251, 240, 0.9)",
    border: "1px solid #ecd7a6"
  },
  statusTag: {
    display: "inline-block",
    marginBottom: 8,
    padding: "4px 10px",
    borderRadius: 999,
    background: "#f8e5a8",
    color: "#9a680f",
    fontWeight: 800,
    fontSize: 12
  },
  hint: {
    marginTop: 8,
    color: "#7a6644",
    fontSize: 12,
    lineHeight: 1.45
  }
} as const;

async function queryBackground(type: string, sessionId?: string) {
  return chrome.runtime.sendMessage({
    type,
    sessionId
  }) as Promise<RecorderState>;
}

function Popup() {
  const [sessionId, setSessionId] = useState("");
  const [message, setMessage] = useState("尚未开始录制");
  const [recording, setRecording] = useState(false);
  const [eventCount, setEventCount] = useState(0);

  useEffect(() => {
    void chrome.storage.local.get(["recorderSessionId"]).then((result) => {
      if (typeof result.recorderSessionId === "string") {
        setSessionId(result.recorderSessionId);
      }
    });
    void refreshStatus();
  }, []);

  async function refreshStatus() {
    try {
      const state = await queryBackground("GET_RECORDING_STATE");
      setRecording(Boolean(state.recording));
      setEventCount(state.sequence || 0);
      setMessage(state.message || (state.recording ? "正在录制当前页面" : "尚未开始录制"));
      if (state.sessionId) {
        setSessionId(state.sessionId);
      }
    } catch (error) {
      setRecording(false);
      setEventCount(0);
      setMessage(`无法读取录制状态：${error instanceof Error ? error.message : "未知错误"}`);
    }
  }

  async function startRecording() {
    const trimmedSessionId = sessionId.trim();
    if (!trimmedSessionId) {
      setMessage("请先填写训练会话 ID");
      return;
    }

    try {
      await chrome.storage.local.set({ recorderSessionId: trimmedSessionId });
      const result = await queryBackground("START_RECORDING", trimmedSessionId);

      if (!result?.ok) {
        throw new Error(result?.message || "开始录制失败");
      }

      setRecording(true);
      setEventCount(result.sequence || 0);
      setMessage(result.message || "正在录制当前页面");
    } catch (error) {
      setRecording(false);
      setMessage(`开始录制失败：${error instanceof Error ? error.message : "未知错误"}`);
    }
  }

  async function stopRecording() {
    try {
      const result = await queryBackground("STOP_RECORDING");
      setRecording(false);
      setEventCount(result?.sequence || 0);
      setSessionId("");
      setMessage(result?.message || "已停止录制");
    } catch (error) {
      setMessage(`停止录制失败：${error instanceof Error ? error.message : "未知错误"}`);
    }
  }

  return (
    <div style={popupStyles.shell}>
      <div style={popupStyles.brandRow}>
        <div style={popupStyles.mark}>鸭</div>
        <div style={popupStyles.titleWrap}>
          <h3 style={popupStyles.title}>鸭哨</h3>
          <p style={popupStyles.titleHint}>填鸭Skill 的浏览器录制插件</p>
        </div>
      </div>
      <p style={popupStyles.desc}>
        输入训练会话 ID 后点击开始。录制期间会采集页面访问、点击、输入和上传操作。
      </p>
      <input
        value={sessionId}
        onChange={(event) => setSessionId(event.target.value)}
        placeholder="请粘贴训练会话 ID"
        style={popupStyles.input}
      />
      <div style={popupStyles.row}>
        <button
          style={{ ...popupStyles.button, ...popupStyles.primary }}
          onClick={() => void startRecording()}>
          开始录制
        </button>
        <button
          style={{ ...popupStyles.button, ...popupStyles.secondary }}
          onClick={() => void stopRecording()}>
          停止录制
        </button>
      </div>
      <div style={popupStyles.statusBox}>
        <div style={popupStyles.statusTag}>{recording ? "录制中" : "未录制"}</div>
        <div>{message}</div>
        <div style={popupStyles.hint}>当前已记录事件数：{eventCount}</div>
        <div style={popupStyles.hint}>
          快捷录制：在网页空白区域连续按三次 <code>*</code> 可切换开始 / 停止。
        </div>
      </div>
    </div>
  );
}

export default Popup;
