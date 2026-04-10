# 填鸭Skill

把网站流程，蒸馏成可复用的 skill！

`填鸭Skill` 是一个把网站填报流程沉淀成平台内 Skill，再交给使用者复用执行的本地 MCP 产品。它不局限于政务网站，而是面向“有固定填报流程的网站”这一类更广的场景。

## 角色

- `驯鸭师`
  负责接入浏览器录制插件“鸭哨”，录制目标网站流程、校正结构，并发布可复用的 Skill。
- `放鸭员`
  负责选择已发布 Skill、上传或补充资料、保存资料模板，并发起自动执行。

## 四个核心模块

### 1. 录鸭棚
驯鸭师使用。  
接入浏览器插件“鸭哨”，创建训练会话并录制完整的网站填报流程。

子卡片：
- `鸭哨接入`
- `流程录制`

### 2. 炼技炉
驯鸭师使用。  
把录制得到的动作解析成结构化 Skill 草稿，人工校正字段、附件、资料识别规则和备注后发布。

子卡片：
- `动作解析`
- `Skill 校正`

### 3. 喂料仓
放鸭员使用。  
选择已发布 Skill，唤起资料模板骨架，上传资料文档或手工补充字段，最终保存资料模板。

子卡片：
- `模板唤起`
- `资料回填`

### 4. 放鸭场
放鸭员使用。  
基于已确认的 Skill 和资料模板发起自动执行，并在必要时清空任务队列。

子卡片：
- `开始放鸭`
- `清空队列`

## 当前主链路

### 驯鸭师链路
1. 在 `录鸭棚` 创建训练会话。
2. 用 `鸭哨` 绑定训练会话 ID 并录制目标网站流程。
3. 回到 `炼技炉` 生成 Skill 草稿。
4. 校正字段、附件、资料识别提示词和备注。
5. 发布为平台内 Skill。

### 放鸭员链路
1. 在 `喂料仓` 选择已发布 Skill。
2. 唤起一条资料模板。
3. 手动填写字段，或上传一份资料文档自动回填。
4. 为附件字段上传本地文件。
5. 保存资料模板。
6. 在 `放鸭场` 发起自动执行并在高风险节点人工接管。

## 本地地址

- 管理台：[http://localhost:3000](http://localhost:3000)
- 示例网站：[http://localhost:3000/demo-site](http://localhost:3000/demo-site)
- API：[http://localhost:4001](http://localhost:4001)

`demo-site` 仅用于本地录制、Skill 生成和自动代填演示，不代表真实业务站点。

## 当前能力边界

当前版本已经支持：
- 创建训练会话并录制网站操作
- 生成 Skill 草稿并人工校正
- 发布平台内 Skill
- 保存多份资料模板
- 上传一份资料文档并自动回填字段
- 为附件字段上传本地文件
- 基于 Skill + 资料模板执行自动代填
- 在高风险节点进入人工接管
- 记录执行日志和历史任务

当前明确不做：
- 验证码绕过
- 短信验证码代收
- CA / UKey 代操作
- 法律声明自动确认
- 无人工确认的高风险最终提交

## 一键启动

在仓库根目录可以直接使用：
- `start-local.cmd`
- `start-local-all.cmd`

或者执行：

```powershell
pnpm start:local
pnpm start:local:all
```

启动后会自动打开：
- [http://localhost:3000](http://localhost:3000)
- [http://localhost:3000/demo-site](http://localhost:3000/demo-site)

## 常规开发启动

```powershell
pnpm install
pnpm db:generate
pnpm db:push
pnpm db:seed
pnpm start:dev:all
```

## 浏览器插件：鸭哨

在 Edge 开发人员模式下加载：

`apps/extension/build/chrome-mv3-prod`

标准流程：
1. 在 `录鸭棚` 创建训练会话。
2. 点击 `复制 ID`。
3. 打开 `鸭哨`，粘贴训练会话 ID。
4. 进入目标网站开始录制。
5. 录制结束后回到 `炼技炉` 生成 Skill 草稿。

## 模块 4 执行浏览器配置

默认情况下，执行器会优先尝试使用本机 Edge；如果未找到可用 Edge，会自动回退到 Playwright Chromium。

可用环境变量：
- `EXECUTOR_HEADLESS=false`
  控制是否使用无头浏览器。
- `EXECUTOR_BROWSER=auto`
  - `auto`：优先本机 Edge，失败时回退 Chromium
  - `chromium`：直接使用 Playwright Chromium
- `EXECUTOR_BROWSER_PATH=`
  可显式指定浏览器可执行文件路径。

推荐方式：
- 本地人工接管执行：`EXECUTOR_BROWSER=auto`
- 稳定回归测试：`EXECUTOR_BROWSER=chromium`
- 企业定制浏览器：设置 `EXECUTOR_BROWSER_PATH`

## 仓库结构

- `apps/web`
  Next.js 管理台与示例网站
- `apps/api`
  Express API、资料接口、执行接口、执行 worker
- `apps/extension`
  浏览器录制插件“鸭哨”
- `packages/shared`
  Zod schema 与共享类型
- `packages/skill-engine`
  Skill 归一化、草稿生成与映射逻辑
- `packages/agent`
  对 `skill-engine` 的聚合导出
- `packages/automation`
  轻量任务轮询器
- `packages/storage`
  本地文件存储抽象
- `prisma`
  Prisma schema 与 SQLite 数据
- `docs`
  架构、接口、运行手册与开发记录

## 相关文档

- [AGENTS.md](./AGENTS.md)
- [docs/architecture.md](./docs/architecture.md)
- [docs/api_contract.md](./docs/api_contract.md)
- [docs/runbook.md](./docs/runbook.md)
- [docs/development_memory.md](./docs/development_memory.md)

## 一句话总结

`填鸭Skill` 不是让 AI 临场猜网站该怎么填，而是先把网站流程训练成 Skill，再让使用者带着资料模板稳定复用这份能力。
