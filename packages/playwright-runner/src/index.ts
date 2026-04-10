import { chromium } from "playwright";
import { Draft, ExecutionLogEvent, SiteSkillSpec } from "@tianya-skill/shared";

export interface ExecutionHooks {
  onLog(event: ExecutionLogEvent): Promise<void> | void;
  onPause(args: { stepId?: string; reason: string }): Promise<void> | void;
  onReceipt(path: string): Promise<void> | void;
  storageRoot: string;
  headless?: boolean;
}

export async function executeSiteSkill(spec: SiteSkillSpec, draft: Draft, hooks: ExecutionHooks) {
  const headless = hooks.headless ?? true;
  const browser = await chromium.launch({
    headless,
    channel: headless ? undefined : "msedge",
    args: headless ? [] : ["--start-maximized"]
  });
  const context = await browser.newContext({
    viewport: headless ? { width: 1440, height: 960 } : null
  });
  const page = await context.newPage();

  try {
    for (const step of spec.steps) {
      await hooks.onLog({
        timestamp: new Date().toISOString(),
        level: "info",
        code: "STEP_START",
        message: `Executing ${step.title}`,
        stepId: step.stepId,
        metadata: { actionType: step.actionType }
      });

      if (step.riskLevel === "manual_required" || step.actionType === "pause_manual") {
        await hooks.onPause({
          stepId: step.stepId,
          reason: step.notes || `Manual checkpoint reached at ${step.title}`
        });
        return;
      }

      if (step.actionType === "navigate") {
        await page.goto(step.pageUrlPattern, { waitUntil: "domcontentloaded" });
      }

      if (step.actionType === "click" && step.locator) {
        await page.locator(step.locator.value).first().click();
      }

      if (step.actionType === "fill" && step.locator && step.targetFieldKey) {
        const value =
          draft.values.find((item) => item.fieldKey === step.targetFieldKey)?.proposedValue ?? "";
        await page.locator(step.locator.value).first().fill(value);
      }

      if (step.actionType === "wait_for") {
        await page.waitForTimeout(step.waitForMs ?? 1000);
      }

      let screenshotPath: string | undefined;
      if (headless) {
        screenshotPath = `${hooks.storageRoot}/executor-${Date.now()}-${step.stepId}.png`;
        await page.screenshot({ path: screenshotPath, fullPage: true });
      }

      await hooks.onLog({
        timestamp: new Date().toISOString(),
        level: "info",
        code: "STEP_DONE",
        message: `Completed ${step.title}`,
        stepId: step.stepId,
        screenshotPath,
        metadata: {}
      });
    }

    const receiptPath = `${hooks.storageRoot}/receipt-${Date.now()}.png`;
    if (headless) {
      await page.screenshot({ path: receiptPath, fullPage: true });
    }
    await hooks.onReceipt(receiptPath);

    if (!headless) {
      await hooks.onPause({
        stepId: spec.steps[spec.steps.length - 1]?.stepId,
        reason: "自动代填已完成，浏览器窗口将保留，等待人工继续检查、修改或提交。"
      });
      await page.waitForEvent("close");
    }
  } finally {
    if (headless) {
      await browser.close();
    }
  }
}
