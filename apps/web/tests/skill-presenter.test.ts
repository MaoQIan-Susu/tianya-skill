import test from "node:test";
import assert from "node:assert/strict";
import { buildOperatorOverview, dashboardCopy, presentOperatorGuide } from "../lib/skill-presenter";

test("trainer copy uses Tianya Skill naming", () => {
  assert.equal(dashboardCopy.trainer.module1.title, "录鸭棚");
  assert.equal(dashboardCopy.trainer.module2.title, "炼技炉");
  assert.match(dashboardCopy.trainer.module1.setupCard.title, /鸭哨/);
});

test("operator copy uses feed and execution metaphors", () => {
  assert.equal(dashboardCopy.operator.module3.title, "喂料仓");
  assert.equal(dashboardCopy.operator.module4.title, "放鸭场");
  assert.match(dashboardCopy.operator.module4.clearCard.title, /清空队列/);
});

test("buildOperatorOverview summarizes field and attachment structure", () => {
  const overview = buildOperatorOverview({
    fields: [
      { fieldKey: "applicant_name", label: "姓名", valueType: "text", required: true },
      { fieldKey: "student_id", label: "学号", valueType: "text", required: true }
    ],
    attachments: [{ attachmentKey: "id_scan", label: "身份证扫描件", required: true }]
  });

  assert.match(overview, /2 个资料字段/);
  assert.match(overview, /必填 2 个/);
  assert.match(overview, /姓名、学号/);
  assert.match(overview, /1 个附件字段/);
});

test("operator guide falls back cleanly for legacy skills without guide block", () => {
  const guide = presentOperatorGuide({
    site: {
      siteName: "示例站点",
      matterName: "报名申请"
    },
    fields: [{ fieldKey: "student_id", label: "学号", valueType: "text", required: true }],
    attachments: [],
    intake: undefined,
    guide: undefined
  });

  assert.match(guide.overview, /1 个资料字段/);
  assert.equal(guide.siteLabel, "示例站点 / 报名申请");
  assert.equal(guide.requiredFieldCount, 1);
  assert.equal(guide.attachmentFieldCount, 0);
  assert.equal(guide.notes, "");
  assert.deepEqual(guide.recommendedUploads, []);
});

test("operator guide preserves trainer notes and recommended uploads", () => {
  const guide = presentOperatorGuide({
    site: {
      siteName: "示例站点",
      matterName: "报名申请"
    },
    fields: [{ fieldKey: "student_id", label: "学号", valueType: "text", required: true }],
    attachments: [{ attachmentKey: "photo", label: "证件照", required: true }],
    intake: {
      documentPrompts: ["请先上传报名表"]
    },
    guide: {
      operatorNotes: "学号：也可能写成考生号"
    }
  });

  assert.equal(guide.notes, "学号：也可能写成考生号");
  assert.deepEqual(guide.recommendedUploads, ["请先上传报名表"]);
});
