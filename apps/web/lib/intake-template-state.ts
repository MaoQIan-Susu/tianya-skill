type AttachmentUploadLike = {
  originalName: string;
};

type AttachmentUploadMap = Record<string, AttachmentUploadLike[]>;

type IntakeTemplateSkill = {
  fields: Array<{
    fieldKey: string;
    required: boolean;
  }>;
  attachments: Array<{
    attachmentKey: string;
  }>;
  intake?: {
    documentPrompts: string[];
  };
};

export function createEmptyTemplateState(spec: IntakeTemplateSkill) {
  return {
    fieldInputs: Object.fromEntries((spec.fields || []).map((field) => [field.fieldKey, ""])),
    attachmentSlots: Object.fromEntries(
      (spec.attachments || []).map((attachment) => [attachment.attachmentKey, [] as AttachmentUploadLike[]])
    ),
    requiredFieldCount: (spec.fields || []).filter((field) => field.required).length,
    recommendedUploads: spec.intake?.documentPrompts || []
  };
}

export function describeOperatorExecution(
  spec: IntakeTemplateSkill | null,
  fieldInputs: Record<string, string>,
  attachmentUploads: AttachmentUploadMap
) {
  if (!spec) {
    return "请先选择一个已发布 Skill，再生成资料模板并补全资料。";
  }

  const filledFields = spec.fields.filter((field) => {
    const value = fieldInputs[field.fieldKey];
    return typeof value === "string" && value.trim().length > 0;
  });

  const readyAttachments = spec.attachments
    .map((attachment) => ({
      attachment,
      uploads: attachmentUploads[attachment.attachmentKey] || []
    }))
    .filter((item) => item.uploads.length > 0);

  const attachmentNames = readyAttachments.flatMap((item) =>
    item.uploads.map((upload) => upload.originalName)
  );

  return [
    `本次将填写 ${filledFields.length}/${spec.fields.length} 个字段`,
    `将上传 ${readyAttachments.length}/${spec.attachments.length} 个附件`,
    attachmentNames.length
      ? `已就绪附件：${attachmentNames.join("、")}`
      : "当前还没有可执行的附件上传文件。"
  ].join("；");
}
