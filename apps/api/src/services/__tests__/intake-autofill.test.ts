import test from "node:test";
import assert from "node:assert/strict";
import { deriveSuggestedAnswersFromText } from "../intake-autofill";

test("deriveSuggestedAnswersFromText fills text fields from colon-separated lines", () => {
  const answers = deriveSuggestedAnswersFromText(
    {
      fields: [
        { fieldKey: "applicant_name", label: "申请人姓名", valueType: "text" },
        { fieldKey: "id_number", label: "身份证号", valueType: "text" }
      ],
      intake: {
        fieldRules: [
          { fieldKey: "applicant_name", hints: ["申请人姓名", "姓名"] },
          { fieldKey: "id_number", hints: ["身份证号", "证件号码"] }
        ]
      }
    },
    "身份证号：1234568\n申请人姓名：张三",
    []
  );

  assert.deepEqual(
    answers.map((answer) => [answer.fieldKey, answer.value]),
    [
      ["applicant_name", "张三"],
      ["id_number", "1234568"]
    ]
  );
});

test("deriveSuggestedAnswersFromText uses trainer notes as alias hints", () => {
  const answers = deriveSuggestedAnswersFromText(
    {
      fields: [
        { fieldKey: "applicantName", label: "applicantName", valueType: "text" },
        { fieldKey: "idNumber", label: "idNumber", valueType: "text" },
        { fieldKey: "idCardScan", label: "idCardScan", valueType: "file" }
      ],
      intake: {
        fieldRules: [
          { fieldKey: "applicantName", hints: ["applicantName"] },
          { fieldKey: "idNumber", hints: ["idNumber"] }
        ]
      },
      guide: {
        operatorNotes:
          "这个 applicantName 是申请人姓名，idNumber 是身份证号，另有 1 个附件字段：idCardScan 是上传身份证扫描件"
      }
    },
    "身份证号：1234568\n申请人姓名：1548449494\n身份证扫描件：【图片】",
    []
  );

  assert.deepEqual(
    answers.map((answer) => [answer.fieldKey, answer.value]),
    [
      ["applicantName", "1548449494"],
      ["idNumber", "1234568"]
    ]
  );
});

test("deriveSuggestedAnswersFromText supports alias lists written directly in trainer notes", () => {
  const answers = deriveSuggestedAnswersFromText(
    {
      fields: [
        { fieldKey: "applicantName", label: "applicantName", valueType: "text" },
        { fieldKey: "idNumber", label: "idNumber", valueType: "text" }
      ],
      intake: {
        fieldRules: []
      },
      guide: {
        operatorNotes: "applicantName：申请人姓名、姓名\nidNumber：身份证号、证件号码"
      }
    },
    "姓名：李四\n证件号码：A1234567",
    []
  );

  assert.deepEqual(
    answers.map((answer) => [answer.fieldKey, answer.value]),
    [
      ["applicantName", "李四"],
      ["idNumber", "A1234567"]
    ]
  );
});

test("deriveSuggestedAnswersFromText preserves existing manual answers when replacing reference document", () => {
  const answers = deriveSuggestedAnswersFromText(
    {
      fields: [{ fieldKey: "mobile", label: "手机号", valueType: "text" }],
      intake: {
        fieldRules: [{ fieldKey: "mobile", hints: ["手机号", "联系电话"] }]
      }
    },
    "手机号：13800138000",
    [{ fieldKey: "mobile", value: "13900001111", source: "manual_override", confidence: 1 }]
  );

  assert.equal(answers[0]?.value, "13900001111");
  assert.equal(answers[0]?.source, "manual_override");
});
