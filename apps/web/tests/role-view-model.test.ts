import test from "node:test";
import assert from "node:assert/strict";
import { getRoleSummary, getVisibleModules } from "../lib/role-view-model";

test("trainer only sees 录鸭棚 and 炼技炉", () => {
  assert.deepEqual(getVisibleModules("trainer"), ["录鸭棚", "炼技炉"]);
});

test("operator only sees 喂料仓 and 放鸭场", () => {
  assert.deepEqual(getVisibleModules("operator"), ["喂料仓", "放鸭场"]);
});

test("role summary uses Tianya Skill naming", () => {
  const trainer = getRoleSummary("trainer");
  const operator = getRoleSummary("operator");

  assert.equal(trainer.title, "驯鸭师");
  assert.match(trainer.subtitle, /训练网站流程/);
  assert.equal(operator.title, "放鸭员");
  assert.match(operator.subtitle, /选择 Skill/);
});
