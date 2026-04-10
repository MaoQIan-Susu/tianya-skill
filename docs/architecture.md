# Architecture

## Current MVP architecture

`tianya-skill` 当前采用 TypeScript monorepo，目标是把“训练一个网站事项，再复用它做代填”这条链路跑通，而不是做通用浏览器智能体。

## Runtime components

### `apps/web`

用途：
- 管理台首页
- 训练会话管理
- Skill 校正与发布
- 资料模板录入
- 自动代填任务发起
- 本地 demo 示例站点

### `apps/api`

用途：
- REST API
- Prisma 数据访问
- 资料上传与草稿生成
- 执行任务入队
- 轮询式执行 worker
- 本地浏览器执行器

说明：
- 当前真正执行自动代填的是 `apps/api/src/services/browser-executor.ts`
- 浏览器执行逻辑当前以内置在 API 中的本地执行器为准

### `apps/extension`

用途：
- 浏览器训练录制
- 记录页面访问、点击、输入、上传等事件
- 把训练事件发回 API

### `packages/shared`

用途：
- Zod schema
- TypeScript 共享类型
- `SiteSkillSpec`
- `Draft`
- 执行日志契约

### `packages/skill-engine`

用途：
- 把训练事件编译成 Skill 草稿
- 根据答案和附件生成草稿

### `packages/agent`

用途：
- 对 `skill-engine` 做聚合导出

### `packages/automation`

用途：
- 执行队列的轮询器

### `packages/storage`

用途：
- 本地文件存储抽象
- 上传文件、回执、截图等落盘

## Core flow

### 1. Training

1. 在管理台创建训练会话
2. 扩展绑定训练会话 ID
3. 在目标网站开始录制
4. API 保存训练事件
5. 管理台把结果编译成 `SiteSkillSpec`
6. 在模块 2 中做人工纠错并保存

### 2. Intake

1. 在模块 3 选择技能模板
2. 按模板填写字段
3. 为附件字段上传本地文件
4. 保存为资料模板

### 3. Draft

1. API 读取技能模板、答案和上传文件
2. 生成结构化草稿
3. 为附件字段建立上传映射

### 4. Execution

1. 确认草稿
2. 创建执行任务
3. Worker 轮询并取出任务
4. 本地执行器使用 Edge 或 Chromium 打开目标页面
5. 回放已训练步骤，包括文本填写和文件上传
6. 自动完成后进入人工接管状态并保留浏览器

## Safety boundaries

系统不会自动处理下列高风险动作：

- 登录
- 验证码
- 短信验证
- CA / UKey
- 法律确认
- 最终提交确认

## Current cleanup notes

以下内容已经从当前主链中淡出：

- 前端“安装执行浏览器”入口
- `/api/executions/install-browser` 不再属于主要使用路径
- `packages/playwright-runner` 当前不是主执行入口，而是保留的历史实现包

后续如果继续整理仓库，优先建议：

1. 统一工作区包的构建方式，避免 `src` 与 `dist` 混用
2. 逐步明确哪些文档是当前事实，哪些只是历史记录
3. 视情况决定是否彻底移除旧执行包
