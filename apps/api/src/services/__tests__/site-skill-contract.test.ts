import test from "node:test";
import assert from "node:assert/strict";
import { siteSkillSpecSchema } from "../../../../../packages/shared/src/index";

test("site skill spec supports intake rules and operator guide blocks", () => {
  const parsed = siteSkillSpecSchema.parse({
    version: "1.0",
    site: {
      siteKey: "demo_apply",
      siteName: "示例站点",
      hostname: "example.com",
      startUrl: "https://example.com/apply",
      matterName: "报名申请"
    },
    steps: [],
    fields: [],
    attachments: [],
    manualCheckpoints: [],
    knownErrors: [],
    intake: {
      documentPrompts: ["请上传报名表"],
      fieldRules: [{ fieldKey: "student_id", hints: ["学号", "student id"] }],
      attachmentRules: [{ attachmentKey: "photo", hints: ["证件照"] }]
    },
    guide: {
      summary: "先上传材料，再逐项确认。",
      preparationChecklist: ["身份证", "报名表"],
      operatorTips: ["手机号请人工确认"]
    }
  });

  assert.equal(parsed.intake.fieldRules[0]?.fieldKey, "student_id");
  assert.equal(parsed.guide.summary, "先上传材料，再逐项确认。");
});
