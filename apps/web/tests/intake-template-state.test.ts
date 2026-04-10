import test from "node:test";
import assert from "node:assert/strict";
import { createEmptyTemplateState, describeOperatorExecution } from "../lib/intake-template-state";
import type { SiteSkillSpec } from "@tianya-skill/shared";

const demoSpec: SiteSkillSpec = {
  version: "1.0",
  site: {
    siteKey: "demo_apply",
    siteName: "示例站点",
    hostname: "example.com",
    startUrl: "https://example.com/apply",
    matterName: "报名申请"
  },
  steps: [],
  fields: [
    {
      fieldKey: "student_id",
      label: "学号",
      valueType: "text",
      required: true,
      aliases: [],
      locatorCandidates: [],
      validationRules: [],
      sourceHints: [],
      manualReviewRequired: false
    },
    {
      fieldKey: "mobile",
      label: "手机号",
      valueType: "mobile",
      required: false,
      aliases: [],
      locatorCandidates: [],
      validationRules: [],
      sourceHints: [],
      manualReviewRequired: false
    }
  ],
  attachments: [
    {
      attachmentKey: "photo",
      label: "证件照",
      required: true,
      allowedExtensions: [],
      locatorCandidates: [],
      manualReviewRequired: false
    }
  ],
  manualCheckpoints: [],
  knownErrors: [],
  intake: {
    documentPrompts: ["请先上传报名表", "再补充身份证照片"],
    fieldRules: [{ fieldKey: "student_id", hints: ["学号"] }],
    attachmentRules: [{ attachmentKey: "photo", hints: ["证件照"], acceptedFromUploads: true }]
  },
  guide: {
    summary: "先上传资料，再逐项核对。",
    preparationChecklist: ["身份证", "报名表"],
    operatorTips: ["手机号建议人工确认"],
    manualReviewNotes: [],
    operatorNotes: ""
  }
};

test("createEmptyTemplateState builds empty inputs and attachment slots from skill", () => {
  const next = createEmptyTemplateState(demoSpec);

  assert.deepEqual(next.fieldInputs, {
    student_id: "",
    mobile: ""
  });
  assert.deepEqual(next.attachmentSlots, {
    photo: []
  });
  assert.equal(next.requiredFieldCount, 1);
  assert.equal(next.recommendedUploads[0], "请先上传报名表");
});

test("describeOperatorExecution summarizes fill and upload scope for operator", () => {
  const summary = describeOperatorExecution(
    demoSpec,
    {
      student_id: "2026001",
      mobile: ""
    },
    {
      photo: [{ originalName: "photo.png" }]
    }
  );

  assert.match(summary, /本次将填写 1\/2 个字段/);
  assert.match(summary, /将上传 1\/1 个附件/);
  assert.match(summary, /photo\.png/);
});

test("createEmptyTemplateState tolerates legacy skills without intake block", () => {
  const next = createEmptyTemplateState({
    fields: [{ fieldKey: "legacy_name", required: true }],
    attachments: []
  });

  assert.deepEqual(next.fieldInputs, { legacy_name: "" });
  assert.deepEqual(next.attachmentSlots, {});
  assert.equal(next.requiredFieldCount, 1);
  assert.deepEqual(next.recommendedUploads, []);
});
