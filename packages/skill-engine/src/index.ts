import {
  Draft,
  FieldDefinition,
  FileAsset,
  IntakeAnswer,
  SiteSkillSpec,
  draftSchema,
  siteSkillSpecSchema,
  trainingEventSchema,
  type TrainingEvent
} from "@tianya-skill/shared";

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function compileSiteSkillSpecFromEvents(args: {
  siteName: string;
  hostname: string;
  startUrl: string;
  matterName: string;
  events: TrainingEvent[];
}): SiteSkillSpec {
  const validatedEvents = args.events.map((event) => trainingEventSchema.parse(event));
  const fieldMap = new Map<string, FieldDefinition>();
  const steps = validatedEvents.map((event) => {
    const inferredFieldKey = event.fieldLabel ? slugify(event.fieldLabel) : undefined;
    if (event.fieldLabel && inferredFieldKey && !fieldMap.has(inferredFieldKey)) {
      fieldMap.set(inferredFieldKey, {
        fieldKey: inferredFieldKey,
        label: event.fieldLabel,
        valueType: event.eventType === "upload" ? "file" : "text",
        required: event.eventType === "input" || event.eventType === "upload",
        aliases: [],
        locatorCandidates: event.locator ? [event.locator] : [],
        validationRules: [],
        sourceHints: [],
        manualReviewRequired: false
      });
    }

    return {
      stepId: `step_${event.sequence}`,
      title: event.message || event.fieldLabel || event.eventType,
      pageUrlPattern: event.pageUrl,
      actionType:
        event.eventType === "click"
          ? "click"
          : event.eventType === "upload"
            ? "upload"
            : event.eventType === "page_view"
              ? "navigate"
              : event.eventType === "manual_checkpoint"
                ? "pause_manual"
                : "fill",
      targetFieldKey: inferredFieldKey,
      locator: event.locator,
      notes: event.message,
      riskLevel: event.eventType === "manual_checkpoint" ? "manual_required" : "low"
    } as const;
  });

  const knownErrors = validatedEvents
    .filter((event) => event.eventType === "validation_message" && event.message)
    .map((event) => ({
      message: event.message!,
      pageUrlPattern: event.pageUrl,
      relatedFieldKey: event.fieldLabel ? slugify(event.fieldLabel) : undefined
    }));

  return siteSkillSpecSchema.parse({
    version: "1.0",
    site: {
      siteKey: slugify(`${args.hostname}_${args.matterName}`),
      siteName: args.siteName,
      hostname: args.hostname,
      startUrl: args.startUrl,
      matterName: args.matterName
    },
    steps,
    fields: Array.from(fieldMap.values()),
    attachments: Array.from(fieldMap.values())
      .filter((field) => field.valueType === "file")
      .map((field) => ({
        attachmentKey: field.fieldKey,
        label: field.label,
        required: field.required,
        allowedExtensions: [".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx"],
        locatorCandidates: field.locatorCandidates,
        manualReviewRequired: true
      })),
    manualCheckpoints: validatedEvents
      .filter((event) => event.eventType === "manual_checkpoint")
      .map((event) => ({
        checkpointId: `checkpoint_${event.sequence}`,
        title: event.message || "Manual checkpoint",
        reason: event.message || "Human confirmation required",
        stepId: `step_${event.sequence}`,
        riskLevel: "manual_required"
      })),
    knownErrors
  });
}


export function generateDraft(args: {
  draftId: string;
  siteSkillId: string;
  intakeSessionId: string;
  spec: SiteSkillSpec;
  answers: IntakeAnswer[];
  files: FileAsset[];
}): Draft {
  const answerMap = new Map(args.answers.map((answer) => [answer.fieldKey, answer]));

  const values = args.spec.fields.map((field) => {
    const directAnswer = answerMap.get(field.fieldKey);
    if (directAnswer?.value) {
      return {
        fieldKey: field.fieldKey,
        proposedValue: directAnswer.value,
        confidence: directAnswer.confidence,
        sourceSummary: [directAnswer.source],
        manualReviewRequired: field.manualReviewRequired || directAnswer.confidence < 0.6
      };
    }

    const extractedHit = args.files.find((file) => {
      const haystack = `${file.originalName}\n${file.extractedText || ""}`.toLowerCase();
      return [field.label, ...field.aliases, field.fieldKey].some((needle) =>
        haystack.includes(needle.toLowerCase())
      );
    });

    if (extractedHit) {
      return {
        fieldKey: field.fieldKey,
        proposedValue: extractedHit.extractedText?.slice(0, 80),
        confidence: extractedHit.extractionStatus === "completed" ? 0.45 : 0.2,
        sourceSummary: [`file:${extractedHit.originalName}`],
        manualReviewRequired: true
      };
    }

    return {
      fieldKey: field.fieldKey,
      proposedValue: undefined,
      confidence: 0,
      sourceSummary: [],
      manualReviewRequired: true
    };
  });

  const attachmentMappings = args.spec.attachments.map((attachment) => {
    const matchedFile = args.files.find((file) => {
      if (file.attachmentKey && file.attachmentKey === attachment.attachmentKey) {
        return true;
      }
      const lowerName = file.originalName.toLowerCase();
      return lowerName.includes(attachment.label.toLowerCase()) || lowerName.includes(attachment.attachmentKey.toLowerCase());
    });

    return {
      attachmentKey: attachment.attachmentKey,
      fileId: matchedFile?.fileId,
      ready: Boolean(matchedFile),
      notes: matchedFile ? undefined : "No confidently matched file. Human review required."
    };
  });

  return draftSchema.parse({
    draftId: args.draftId,
    siteSkillId: args.siteSkillId,
    intakeSessionId: args.intakeSessionId,
    values,
    attachmentMappings,
    summary: values.some((value) => value.manualReviewRequired)
      ? "Some fields need manual review before execution."
      : "Draft is ready for confirmation.",
    status: "awaiting_confirmation"
  });
}

export function normalizeSiteSkillSpec(input: unknown): SiteSkillSpec {
  return siteSkillSpecSchema.parse(input);
}
