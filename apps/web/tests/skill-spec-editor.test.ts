import test from "node:test";
import assert from "node:assert/strict";
import { ensureFieldRules, linesToList, listToLines } from "../lib/skill-spec-editor";

test("listToLines and linesToList keep user-authored hints stable", () => {
  const raw = ["身份证正反面", "学籍证明", "  "];
  assert.equal(listToLines(raw), "身份证正反面\n学籍证明");
  assert.deepEqual(linesToList("身份证正反面\n\n学籍证明\n"), ["身份证正反面", "学籍证明"]);
});

test("ensureFieldRules keeps existing hints and backfills missing fields", () => {
  const next = ensureFieldRules(
    [
      { fieldKey: "student_id", label: "学号" },
      { fieldKey: "mobile", label: "手机号" }
    ],
    [{ fieldKey: "student_id", hints: ["学号", "student id"] }]
  );

  assert.deepEqual(next, [
    { fieldKey: "student_id", hints: ["学号", "student id"] },
    { fieldKey: "mobile", hints: ["手机号"] }
  ]);
});
