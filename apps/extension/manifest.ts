import type { PlasmoManifest } from "plasmo";

const manifest: PlasmoManifest = {
  name: "鸭哨",
  description: "填鸭Skill 的浏览器录制插件，用于录制网站流程并生成训练事件。",
  permissions: ["storage", "activeTab", "tabs", "scripting"],
  host_permissions: ["<all_urls>"]
};

export default manifest;
