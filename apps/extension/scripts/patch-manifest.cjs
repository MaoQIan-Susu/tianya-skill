const fs = require("fs")
const path = require("path")

const extensionName = "鸭哨"
const extensionDescription = "填鸭Skill 的浏览器录制插件，用于录制网站流程并生成训练事件。"
const targets = [
  path.resolve(__dirname, "..", "build", "chrome-mv3-dev", "manifest.json"),
  path.resolve(__dirname, "..", "build", "chrome-mv3-prod", "manifest.json")
]

for (const filePath of targets) {
  if (!fs.existsSync(filePath)) {
    continue
  }

  const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "")
  const manifest = JSON.parse(raw)
  manifest.name = extensionName
  manifest.description = extensionDescription
  manifest.permissions = Array.from(
    new Set([...(manifest.permissions || []), "storage", "activeTab", "tabs", "scripting"])
  )
  manifest.host_permissions = Array.from(
    new Set([...(manifest.host_permissions || []), "<all_urls>"])
  )
  fs.writeFileSync(filePath, JSON.stringify(manifest, null, 2), "utf8")
  console.log(`Patched manifest: ${filePath}`)
}
