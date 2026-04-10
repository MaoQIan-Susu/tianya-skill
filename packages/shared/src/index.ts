import { z } from "zod";

export const riskLevelSchema = z.enum(["low", "medium", "high", "manual_required"]);
export type RiskLevel = z.infer<typeof riskLevelSchema>;

export const trainingEventTypeSchema = z.enum([
  "page_view",
  "click",
  "input",
  "change",
  "upload",
  "validation_message",
  "note",
  "manual_checkpoint"
]);
export type TrainingEventType = z.infer<typeof trainingEventTypeSchema>;

export const fieldValueTypeSchema = z.enum([
  "text",
  "textarea",
  "select",
  "radio",
  "checkbox",
  "date",
  "number",
  "id_number",
  "mobile",
  "email",
  "file"
]);
export type FieldValueType = z.infer<typeof fieldValueTypeSchema>;

export const executionStatusSchema = z.enum([
  "draft",
  "awaiting_confirmation",
  "queued",
  "running",
  "paused_manual",
  "completed",
  "failed",
  "cancelled"
]);
export type ExecutionStatus = z.infer<typeof executionStatusSchema>;

export const locatorCandidateSchema = z.object({
  strategy: z.enum(["css", "label", "placeholder", "text", "testid", "xpath"]),
  value: z.string().min(1)
});
export type LocatorCandidate = z.infer<typeof locatorCandidateSchema>;

export const validationRuleSchema = z.object({
  kind: z.enum(["required", "regex", "length", "enum", "custom"]),
  expression: z.string().optional(),
  message: z.string().optional()
});
export type ValidationRule = z.infer<typeof validationRuleSchema>;

export const fieldDefinitionSchema = z.object({
  fieldKey: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  valueType: fieldValueTypeSchema,
  required: z.boolean().default(false),
  aliases: z.array(z.string()).default([]),
  locatorCandidates: z.array(locatorCandidateSchema).default([]),
  validationRules: z.array(validationRuleSchema).default([]),
  sourceHints: z.array(z.string()).default([]),
  exampleValue: z.string().optional(),
  manualReviewRequired: z.boolean().default(false)
});
export type FieldDefinition = z.infer<typeof fieldDefinitionSchema>;

export const attachmentDefinitionSchema = z.object({
  attachmentKey: z.string().min(1),
  label: z.string().min(1),
  required: z.boolean().default(false),
  allowedExtensions: z.array(z.string()).default([]),
  maxSizeMb: z.number().optional(),
  locatorCandidates: z.array(locatorCandidateSchema).default([]),
  notes: z.string().optional(),
  manualReviewRequired: z.boolean().default(false)
});
export type AttachmentDefinition = z.infer<typeof attachmentDefinitionSchema>;

export const skillIntakeFieldRuleSchema = z.object({
  fieldKey: z.string().min(1),
  hints: z.array(z.string()).default([]),
  extractionPrompt: z.string().optional(),
  manualFallbackLabel: z.string().optional()
});
export type SkillIntakeFieldRule = z.infer<typeof skillIntakeFieldRuleSchema>;

export const skillIntakeAttachmentRuleSchema = z.object({
  attachmentKey: z.string().min(1),
  hints: z.array(z.string()).default([]),
  acceptedFromUploads: z.boolean().default(true)
});
export type SkillIntakeAttachmentRule = z.infer<typeof skillIntakeAttachmentRuleSchema>;

export const skillIntakeSchema = z.object({
  documentPrompts: z.array(z.string()).default([]),
  fieldRules: z.array(skillIntakeFieldRuleSchema).default([]),
  attachmentRules: z.array(skillIntakeAttachmentRuleSchema).default([])
});
export type SkillIntake = z.infer<typeof skillIntakeSchema>;

export const skillGuideSchema = z.object({
  summary: z.string().default(""),
  preparationChecklist: z.array(z.string()).default([]),
  operatorTips: z.array(z.string()).default([]),
  manualReviewNotes: z.array(z.string()).default([]),
  operatorNotes: z.string().default("")
});
export type SkillGuide = z.infer<typeof skillGuideSchema>;

export const siteStepSchema = z.object({
  stepId: z.string().min(1),
  title: z.string().min(1),
  pageUrlPattern: z.string().min(1),
  actionType: z.enum([
    "navigate",
    "click",
    "fill",
    "select",
    "upload",
    "wait_for",
    "assert_text",
    "pause_manual"
  ]),
  targetFieldKey: z.string().optional(),
  locator: locatorCandidateSchema.optional(),
  waitForMs: z.number().optional(),
  notes: z.string().optional(),
  riskLevel: riskLevelSchema.default("low")
});
export type SiteStep = z.infer<typeof siteStepSchema>;

export const manualCheckpointSchema = z.object({
  checkpointId: z.string().min(1),
  title: z.string().min(1),
  reason: z.string().min(1),
  stepId: z.string().optional(),
  riskLevel: riskLevelSchema.default("manual_required")
});
export type ManualCheckpoint = z.infer<typeof manualCheckpointSchema>;

export const knownErrorSchema = z.object({
  code: z.string().optional(),
  message: z.string().min(1),
  pageUrlPattern: z.string().optional(),
  relatedFieldKey: z.string().optional()
});
export type KnownError = z.infer<typeof knownErrorSchema>;

export const siteSkillSpecSchema = z.object({
  version: z.literal("1.0"),
  site: z.object({
    siteKey: z.string().min(1),
    siteName: z.string().min(1),
    hostname: z.string().min(1),
    startUrl: z.string().url(),
    matterName: z.string().min(1)
  }),
  steps: z.array(siteStepSchema).default([]),
  fields: z.array(fieldDefinitionSchema).default([]),
  attachments: z.array(attachmentDefinitionSchema).default([]),
  manualCheckpoints: z.array(manualCheckpointSchema).default([]),
  knownErrors: z.array(knownErrorSchema).default([]),
  intake: skillIntakeSchema.default({}),
  guide: skillGuideSchema.default({})
});
export type SiteSkillSpec = z.infer<typeof siteSkillSpecSchema>;

export const trainingEventSchema = z.object({
  sessionId: z.string().min(1),
  sequence: z.number().int().nonnegative(),
  eventType: trainingEventTypeSchema,
  pageUrl: z.string().url(),
  pageTitle: z.string().optional(),
  locator: locatorCandidateSchema.optional(),
  fieldLabel: z.string().optional(),
  fieldValuePreview: z.string().optional(),
  message: z.string().optional(),
  screenshotPath: z.string().optional(),
  metadata: z.record(z.any()).default({})
});
export type TrainingEvent = z.infer<typeof trainingEventSchema>;

export const intakeAnswerSchema = z.object({
  fieldKey: z.string().min(1),
  value: z.string().optional(),
  source: z.enum(["user_input", "file_extraction", "manual_override"]).default("user_input"),
  confidence: z.number().min(0).max(1).default(1),
  notes: z.string().optional()
});
export type IntakeAnswer = z.infer<typeof intakeAnswerSchema>;

export const fileAssetSchema = z.object({
  fileId: z.string().min(1),
  attachmentKey: z.string().optional(),
  storagePath: z.string().min(1),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().nonnegative(),
  sha256: z.string().min(1),
  extractedText: z.string().optional(),
  extractionStatus: z.enum(["pending", "completed", "manual_review"]).default("pending")
});
export type FileAsset = z.infer<typeof fileAssetSchema>;

export const draftFieldValueSchema = z.object({
  fieldKey: z.string().min(1),
  proposedValue: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0),
  sourceSummary: z.array(z.string()).default([]),
  manualReviewRequired: z.boolean().default(false)
});
export type DraftFieldValue = z.infer<typeof draftFieldValueSchema>;

export const draftSchema = z.object({
  draftId: z.string().min(1),
  siteSkillId: z.string().min(1),
  intakeSessionId: z.string().min(1),
  values: z.array(draftFieldValueSchema).default([]),
  attachmentMappings: z.array(
    z.object({
      attachmentKey: z.string().min(1),
      fileId: z.string().optional(),
      ready: z.boolean().default(false),
      notes: z.string().optional()
    })
  ).default([]),
  summary: z.string().default(""),
  status: executionStatusSchema.default("awaiting_confirmation")
});
export type Draft = z.infer<typeof draftSchema>;

export const executionLogEventSchema = z.object({
  timestamp: z.string().min(1),
  level: z.enum(["info", "warn", "error"]),
  code: z.string().min(1),
  message: z.string().min(1),
  stepId: z.string().optional(),
  screenshotPath: z.string().optional(),
  metadata: z.record(z.any()).default({})
});
export type ExecutionLogEvent = z.infer<typeof executionLogEventSchema>;

export const createTrainingSessionInputSchema = z.object({
  siteName: z.string().min(1),
  hostname: z.string().min(1),
  matterName: z.string().min(1),
  startUrl: z.string().url(),
  notes: z.string().optional()
});

export const createSiteSkillInputSchema = z.object({
  name: z.string().min(1),
  spec: siteSkillSpecSchema,
  trainingSessionId: z.string().optional()
});

export const updateSiteSkillInputSchema = z.object({
  name: z.string().min(1).optional(),
  spec: siteSkillSpecSchema.optional(),
  status: z.enum(["draft", "published", "archived"]).optional()
});

export const createIntakeSessionInputSchema = z.object({
  siteSkillId: z.string().min(1),
  applicantName: z.string().optional()
});

export const confirmDraftInputSchema = z.object({
  approved: z.boolean(),
  notes: z.string().optional()
});

export const enqueueExecutionInputSchema = z.object({
  draftId: z.string().min(1)
});
