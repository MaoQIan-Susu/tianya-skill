# Data Contracts

本文档描述当前 MVP 里真正稳定使用的核心实体。

## 1. TrainingSession

用途：

- 表示一次训练录制任务

关键字段：

- `id`
- `siteName`
- `hostname`
- `matterName`
- `startUrl`
- `status`
- `compiledSpecJson`

## 2. TrainingEvent

用途：

- 表示训练过程中的单个录制事件

关键字段：

- `trainingSessionId`
- `sequence`
- `eventType`
- `pageUrl`
- `locatorJson`
- `fieldLabel`
- `fieldValuePreview`
- `message`

## 3. SiteSkill

用途：

- 表示一份可复用的技能模板

关键字段：

- `id`
- `name`
- `trainingSessionId`
- `specJson`
- `version`

## 4. IntakeSession

用途：

- 表示一条资料模板 / 申报资料会话

关键字段：

- `id`
- `siteSkillId`
- `applicantName`
- `answersJson`
- `status`

## 5. UploadedFile

用途：

- 表示资料模板下已上传的附件

关键字段：

- `id`
- `intakeSessionId`
- `attachmentKey`
- `originalName`
- `storagePath`
- `extractedText`
- `extractionStatus`

## 6. Draft

用途：

- 表示自动代填前的草稿

关键字段：

- `id`
- `siteSkillId`
- `intakeSessionId`
- `status`
- `draftJson`

`draftJson` 内重点包含：

- `values`
- `attachmentMappings`
- `summary`

## 7. ExecutionRun

用途：

- 表示一次自动代填执行任务

关键字段：

- `id`
- `draftId`
- `status`
- `currentStepId`
- `receiptPath`
- `errorMessage`
- `startedAt`
- `finishedAt`

## 8. ExecutionLog

用途：

- 记录执行过程中的步骤日志

关键字段：

- `executionRunId`
- `level`
- `code`
- `message`
- `stepId`
- `screenshotPath`

## 9. AuditLog

用途：

- 保存用户操作、执行动作、关键状态变化的审计痕迹

关键字段：

- `actorType`
- `action`
- `entityType`
- `entityId`
- `payloadJson`

## Contract note

当前 MVP 的主链已经稳定围绕以下三份结构运转：

1. `SiteSkillSpec`
2. `Draft`
3. `ExecutionRun`

继续扩展时，建议优先保持这三份结构向后兼容。
