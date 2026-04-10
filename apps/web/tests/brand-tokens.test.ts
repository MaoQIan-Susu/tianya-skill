import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const globalsCss = fs.readFileSync(path.join(process.cwd(), "app", "globals.css"), "utf8");

test("brand tokens use light yellow foundations instead of dark cyber palette", () => {
  assert.match(globalsCss, /--bg:\s*#f6efcf/i);
  assert.match(globalsCss, /--accent:\s*#f0b63f/i);
  assert.match(globalsCss, /--text:\s*#2f2414/i);
});
