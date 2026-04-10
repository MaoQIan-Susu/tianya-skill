# 填鸭Skill 本地运行手册

## 推荐模式

当前推荐直接使用 SQLite 本地运行，不依赖 Docker 也能体验完整主链路。

## 前置要求

- Node.js 20+
- pnpm 10+
- Microsoft Edge

## 一键启动

在仓库根目录执行：
- `start-local.cmd`
- `start-local-all.cmd`

或者：

```powershell
pnpm start:local
pnpm start:local:all
```

## 常规启动

```powershell
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm start:dev:all
```

## 本地地址

- 管理台：`http://localhost:3000`
- 示例网站：`http://localhost:3000/demo-site`
- API：`http://localhost:4001`

## 鸭哨插件接入

在 Edge 开发人员模式下加载：

`apps/extension/build/chrome-mv3-prod`

标准流程：
1. 在 `录鸭棚` 创建训练会话。
2. 点击 `复制 ID`。
3. 打开 `鸭哨`，粘贴训练会话 ID。
4. 进入目标网站开始录制。
5. 录制结束后回到 `炼技炉` 生成 Skill 草稿。

## 放鸭员最小验证清单

1. 进入管理台并切换到 `放鸭员`。
2. 在 `喂料仓` 选择一个已发布 Skill。
3. 唤起一条资料模板。
4. 填写字段并上传附件，或上传资料文档自动回填。
5. 保存资料模板。
6. 在 `放鸭场` 点击 `开始放鸭`。
7. 确认任务进入执行或人工接管状态。

## 驯鸭师最小验证清单

1. 进入管理台并切换到 `驯鸭师`。
2. 在 `录鸭棚` 创建训练会话。
3. 使用 `鸭哨` 完成录制。
4. 点击 `生成技能模板`。
5. 在 `炼技炉` 校正字段与备注。
6. 发布为 Skill。

## 执行浏览器配置

默认情况下，执行器会优先尝试使用本机 Edge；如果未找到可用 Edge，会自动回退到 Playwright Chromium。

可用环境变量：
- `EXECUTOR_HEADLESS=false`
- `EXECUTOR_BROWSER=auto`
- `EXECUTOR_BROWSER_PATH=`

推荐用法：
- 本地人工接管执行：`EXECUTOR_BROWSER=auto`
- 稳定回归：`EXECUTOR_BROWSER=chromium`
- 指定企业浏览器：设置 `EXECUTOR_BROWSER_PATH`

## 维护注意事项

如果页面突然变空、按钮无响应，优先检查：

- `3000` 的 web dev 进程是否仍在
- `4001` 的 api dev 进程是否仍在

开发过程中可能出现“前端还在，API 已掉线”的情况，这会让页面看起来像“没有数据”。遇到这种情况优先重启本地服务。
