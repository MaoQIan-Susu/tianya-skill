# API Contract

以下为当前 MVP 已实现并仍在使用的主要接口。

## Health

- `GET /api/health`

## Training

- `GET /api/training/sessions`
- `POST /api/training/sessions`
- `GET /api/training/sessions/:id`
- `DELETE /api/training/sessions/:id`
- `POST /api/training/sessions/:id/events`
- `POST /api/training/sessions/:id/compile`

## Site skills

- `GET /api/site-skills`
- `GET /api/site-skills?source=training`
- `POST /api/site-skills`
- `PATCH /api/site-skills/:id`

## Intake

- `GET /api/intake/sessions`
- `POST /api/intake/sessions`
- `GET /api/intake/sessions/:id`
- `DELETE /api/intake/sessions/:id`
- `POST /api/intake/sessions/:id/answers`
- `POST /api/intake/sessions/:id/files`
- `POST /api/intake/sessions/:id/generate-draft`
- `POST /api/intake/drafts/:draftId/confirm`

## Executions

- `GET /api/executions`
- `POST /api/executions`
- `DELETE /api/executions`

## Notes

### Training compile result

训练编译后不会直接提交网站，而是生成结构化技能模板草稿并进入模块 2。

### Intake file upload

`POST /api/intake/sessions/:id/files` 当前支持通过 `attachmentKey` 绑定附件字段。

同一资料模板下，如果对同一个 `attachmentKey` 再次上传，后端会替换旧的数据库记录。

### Execution behavior

执行任务在有界面模式下会：

- 使用本机 Edge
- 自动完成可安全执行的步骤
- 完成后进入人工接管状态
- 保留浏览器窗口
