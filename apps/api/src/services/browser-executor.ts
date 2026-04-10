import fs from "fs";
import os from "os";
import path from "path";
import { chromium } from "playwright";
import {
  AttachmentDefinition,
  Draft,
  ExecutionLogEvent,
  FieldDefinition,
  LocatorCandidate,
  SiteSkillSpec
} from "@tianya-skill/shared";
import { normalizeSiteSkillSpec } from "@tianya-skill/skill-engine";
import { env } from "../lib/env";

export interface BrowserExecutionUploadedFile {
  id: string;
  attachmentKey?: string | null;
  storagePath: string;
  originalName: string;
}

export interface BrowserExecutionHooks {
  onLog(event: ExecutionLogEvent): Promise<void> | void;
  onPause(args: { stepId?: string; reason: string }): Promise<void> | void;
  onReceipt(path: string): Promise<void> | void;
  storageRoot: string;
  headless?: boolean;
  uploadedFiles?: BrowserExecutionUploadedFile[];
}

function resolveEdgeExecutablePath() {
  const platform = os.platform();
  const candidates =
    platform === "win32"
      ? [
          path.join(process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe"),
          path.join(process.env.PROGRAMFILES || "C:\\Program Files", "Microsoft", "Edge", "Application", "msedge.exe"),
          path.join(process.env.LOCALAPPDATA || "", "Microsoft", "Edge", "Application", "msedge.exe")
        ]
      : platform === "darwin"
        ? [
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            path.join(os.homedir(), "Applications", "Microsoft Edge.app", "Contents", "MacOS", "Microsoft Edge")
          ]
        : [
            "/usr/bin/microsoft-edge",
            "/usr/bin/microsoft-edge-stable",
            "/opt/microsoft/msedge/msedge",
            "/snap/bin/microsoft-edge"
          ];

  return candidates.find((candidate) => Boolean(candidate) && fs.existsSync(candidate));
}

function buildInteractiveLaunchAttempts() {
  const launchBase = {
    headless: false,
    viewport: null as null,
    args: ["--start-maximized"]
  };

  if (env.executorBrowserPath) {
    if (!fs.existsSync(env.executorBrowserPath)) {
      throw new Error(
        `配置的浏览器路径不存在：${env.executorBrowserPath}。请修正 EXECUTOR_BROWSER_PATH，或清空它以自动回退到 Playwright Chromium。`
      );
    }

    return [
      {
        label: `configured browser path (${env.executorBrowserPath})`,
        options: { ...launchBase, executablePath: env.executorBrowserPath }
      }
    ];
  }

  const attempts: Array<{ label: string; options: Record<string, unknown> }> = [];
  const edgeExecutablePath = resolveEdgeExecutablePath();

  if (env.executorBrowser !== "chromium") {
    if (edgeExecutablePath) {
      attempts.push({
        label: `system Edge (${edgeExecutablePath})`,
        options: { ...launchBase, executablePath: edgeExecutablePath }
      });
    }

    attempts.push({
      label: "Playwright Edge channel",
      options: { ...launchBase, channel: "msedge" }
    });
  }

  attempts.push({
    label: "Playwright Chromium fallback",
    options: launchBase
  });

  return attempts;
}

function isWeakCssSelector(locator?: LocatorCandidate) {
  if (!locator || locator.strategy !== "css") {
    return false;
  }

  const value = locator.value.trim().toLowerCase();
  return [
    "div",
    "span",
    "label",
    "a",
    "p",
    "li",
    "ul",
    "ol",
    "td",
    "tr",
    "tbody",
    "table",
    "form",
    "section",
    "article",
    "input",
    "button",
    "textarea",
    "select"
  ].includes(value);
}

async function waitForKnownBlockingOverlays(page: any) {
  const selectors = [
    "#loadbox",
    ".loading",
    ".loading-mask",
    ".modal-backdrop",
    ".layui-layer-shade",
    ".v-modal",
    ".el-loading-mask",
    ".ant-spin-spinning"
  ];

  for (const selector of selectors) {
    try {
      const locator = page.locator(selector);
      if ((await locator.count()) > 0) {
        await locator.first().waitFor({ state: "hidden", timeout: 1500 }).catch(() => undefined);
      }
    } catch {
      // best-effort overlay wait only
    }
  }
}

function locatorForStrategy(page: any, locator: LocatorCandidate) {
  switch (locator.strategy) {
    case "css":
      return page.locator(locator.value);
    case "label":
      return page.getByLabel(locator.value, { exact: false });
    case "placeholder":
      return page.getByPlaceholder(locator.value, { exact: false });
    case "text":
      return page.getByText(locator.value, { exact: false });
    case "testid":
      return page.getByTestId(locator.value);
    case "xpath":
      return page.locator(`xpath=${locator.value}`);
    default:
      return page.locator(locator.value);
  }
}

async function pickVisibleTarget(page: any, locator: LocatorCandidate) {
  const candidateLocator = locatorForStrategy(page, locator);
  const count = Math.min(await candidateLocator.count(), 20);

  for (let index = 0; index < count; index += 1) {
    const candidate = candidateLocator.nth(index);
    try {
      await candidate.scrollIntoViewIfNeeded().catch(() => undefined);
      if (await candidate.isVisible()) {
        return candidate;
      }
    } catch {
      // keep scanning
    }
  }

  if (count > 0) {
    const first = candidateLocator.first();
    await first.scrollIntoViewIfNeeded().catch(() => undefined);
    return first;
  }

  return null;
}

async function progressiveScrollSearch(page: any, candidates: LocatorCandidate[], maxPasses = 2) {
  const seen = new Set<string>();
  const normalizedCandidates = candidates.filter((candidate) => {
    const key = `${candidate.strategy}:${candidate.value}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });

  for (const candidate of normalizedCandidates) {
    const directTarget = await pickVisibleTarget(page, candidate);
    if (directTarget) {
      return { target: directTarget, matchedLocator: candidate };
    }
  }

  const scrollHeight = await page.evaluate(
    () => document.documentElement.scrollHeight || document.body.scrollHeight || 0
  );
  const viewportHeight = await page.evaluate(
    () => window.innerHeight || document.documentElement.clientHeight || 900
  );
  const stepSize = Math.max(Math.floor(viewportHeight * 0.8), 320);
  const positions: number[] = [];

  for (let y = 0; y <= scrollHeight + stepSize; y += stepSize) {
    positions.push(y);
  }

  for (let pass = 0; pass < maxPasses; pass += 1) {
    for (const y of positions) {
      await page.evaluate((top: number) => {
        window.scrollTo(0, top);
      }, y);
      await page.waitForTimeout(180);
      await waitForKnownBlockingOverlays(page);

      for (const candidate of normalizedCandidates) {
        const target = await pickVisibleTarget(page, candidate);
        if (target) {
          return { target, matchedLocator: candidate };
        }
      }
    }
  }

  return { target: null, matchedLocator: undefined };
}

function buildLocatorCandidates(step: SiteSkillSpec["steps"][number], spec: SiteSkillSpec): LocatorCandidate[] {
  const candidates: LocatorCandidate[] = [];
  if (step.locator) {
    candidates.push(step.locator);
  }

  const field: FieldDefinition | undefined = step.targetFieldKey
    ? spec.fields.find((item) => item.fieldKey === step.targetFieldKey)
    : undefined;
  const attachment: AttachmentDefinition | undefined = step.targetFieldKey
    ? spec.attachments.find((item) => item.attachmentKey === step.targetFieldKey)
    : undefined;

  if (field?.locatorCandidates?.length) {
    candidates.push(...field.locatorCandidates);
  }

  if (attachment?.locatorCandidates?.length) {
    candidates.push(...attachment.locatorCandidates);
  }

  if (step.targetFieldKey) {
    candidates.push(
      { strategy: "css", value: `#${step.targetFieldKey}` },
      { strategy: "css", value: `[name="${step.targetFieldKey}"]` }
    );
  }

  const semanticTexts = [
    field?.label,
    ...(field?.aliases || []),
    attachment?.label,
    step.title,
    step.notes
  ].filter((value): value is string => Boolean(value && value.trim()));

  for (const text of semanticTexts) {
    const normalizedText = text.trim();
    if (normalizedText.length <= 60) {
      candidates.push(
        { strategy: "label", value: normalizedText },
        { strategy: "placeholder", value: normalizedText },
        { strategy: "text", value: normalizedText }
      );
    }
  }

  return candidates;
}

async function resolveTarget(page: any, candidates: LocatorCandidate[], actionLabel: string) {
  await waitForKnownBlockingOverlays(page);
  const { target, matchedLocator } = await progressiveScrollSearch(page, candidates);

  if (!target) {
    const tried = candidates.map((candidate) => `${candidate.strategy}:${candidate.value}`).join(" | ");
    throw new Error(`未找到可用于${actionLabel}的元素。已尝试：${tried}`);
  }

  await target.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(120);
  await waitForKnownBlockingOverlays(page);
  return { target, matchedLocator };
}

async function performClick(page: any, spec: SiteSkillSpec, step: SiteSkillSpec["steps"][number]) {
  const candidates = buildLocatorCandidates(step, spec);
  const { target, matchedLocator } = await resolveTarget(page, candidates, "点击");

  const tagName = ((await target.evaluate((node: Element) => node.tagName)) as string).toLowerCase();
  const inputType =
    tagName === "input"
      ? (((await target.evaluate((node: HTMLInputElement) => node.type || "")) as string).toLowerCase())
      : "";

  try {
    if (tagName === "input" && (inputType === "checkbox" || inputType === "radio")) {
      await target.check({ timeout: 10000, force: true });
    } else {
      await target.click({ timeout: 10000 });
    }
  } catch {
    try {
      await target.click({ timeout: 10000, force: true });
    } catch {
      await target.evaluate((node: HTMLElement) => node.click());
    }
  }

  return matchedLocator;
}

async function performFill(
  page: any,
  spec: SiteSkillSpec,
  step: SiteSkillSpec["steps"][number],
  value: string
) {
  const candidates = buildLocatorCandidates(step, spec);
  const { target, matchedLocator } = await resolveTarget(page, candidates, "填写");
  const tagName = ((await target.evaluate((node: Element) => node.tagName)) as string).toLowerCase();
  const inputType =
    tagName === "input"
      ? (((await target.evaluate((node: HTMLInputElement) => node.type || "")) as string).toLowerCase())
      : "";

  if (tagName === "input" && (inputType === "checkbox" || inputType === "radio")) {
    if (!value) {
      return matchedLocator;
    }

    const truthy = ["true", "1", "yes", "on", "checked", "是", "已同意"].includes(
      value.trim().toLowerCase()
    );

    if (truthy) {
      await target.check({ timeout: 10000, force: true });
    } else {
      await target.uncheck({ timeout: 10000, force: true }).catch(() => undefined);
    }

    return matchedLocator;
  }

  await target.fill(value);
  return matchedLocator;
}

async function performUpload(
  page: any,
  spec: SiteSkillSpec,
  step: SiteSkillSpec["steps"][number],
  absoluteFilePath: string
) {
  const candidates = buildLocatorCandidates(step, spec);
  const { target, matchedLocator } = await resolveTarget(page, candidates, "上传");
  await target.setInputFiles(absoluteFilePath);
  return matchedLocator;
}

async function resetScrollPosition(page: any) {
  await page
    .evaluate(() => {
      window.scrollTo(0, 0);
    })
    .catch(() => undefined);
}

async function logLocatorResolution(
  hooks: BrowserExecutionHooks,
  stepId: string,
  action: string,
  locator?: LocatorCandidate
) {
  if (!locator) {
    return;
  }

  await hooks.onLog({
    timestamp: new Date().toISOString(),
    level: "info",
    code: "LOCATOR_MATCHED",
    message: `${action}使用定位器 ${locator.strategy}:${locator.value}`,
    stepId,
    metadata: { strategy: locator.strategy, value: locator.value }
  });
}

function shouldSkipWeakClick(
  step: SiteSkillSpec["steps"][number],
  nextStep?: SiteSkillSpec["steps"][number]
) {
  return (
    step.actionType === "click" &&
    Boolean(step.locator) &&
    isWeakCssSelector(step.locator) &&
    nextStep?.pageUrlPattern === step.pageUrlPattern &&
    ["click", "fill", "upload", "select"].includes(nextStep.actionType) &&
    Boolean(nextStep.locator) &&
    !isWeakCssSelector(nextStep.locator)
  );
}

async function afterNavigation(page: any) {
  await page.waitForTimeout(250);
  await waitForKnownBlockingOverlays(page);
}

async function createExecutionContext(headless: boolean) {
  if (headless) {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await context.newPage();
    return { browser, context, page };
  }

  const userDataDir = path.join(os.tmpdir(), `tianya-skill-browser-${Date.now()}`);
  let lastError: unknown;

  for (const attempt of buildInteractiveLaunchAttempts()) {
    try {
      const context = await chromium.launchPersistentContext(userDataDir, attempt.options);
      const page = context.pages()[0] ?? (await context.newPage());
      return { browser: null, context, page };
    } catch (error) {
      lastError = error;
    }
  }

  const platformHint =
    os.platform() === "darwin"
      ? "可安装 Microsoft Edge，或直接使用 Playwright 自带 Chromium。"
      : os.platform() === "linux"
        ? "可安装 Microsoft Edge Stable，或执行 `pnpm exec playwright install chromium`。"
        : "可安装 Microsoft Edge，或执行 `pnpm exec playwright install chromium`。";

  const reason = lastError instanceof Error ? lastError.message : "Unknown browser launch error.";

  throw new Error(
    `无法启动自动代填浏览器。已尝试系统 Edge 与 Playwright Chromium。${platformHint} 原因：${reason}`
  );
}

export async function executeSiteSkillWithVisibleBrowser(
  spec: SiteSkillSpec,
  draft: Draft,
  hooks: BrowserExecutionHooks
) {
  const normalizedSpec = normalizeSiteSkillSpec(spec);
  const headless = hooks.headless ?? true;
  const { browser, context, page } = await createExecutionContext(headless);

  try {
    for (let index = 0; index < normalizedSpec.steps.length; index += 1) {
      const step = normalizedSpec.steps[index];
      const nextStep = normalizedSpec.steps[index + 1];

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
        if (!headless) {
          await page.waitForEvent("close");
        }
        return;
      }

      if (step.actionType === "navigate") {
        await resetScrollPosition(page);
        await page.goto(step.pageUrlPattern, { waitUntil: "domcontentloaded" });
        await afterNavigation(page);
      }

      if (step.actionType === "click" && step.locator) {
        if (shouldSkipWeakClick(step, nextStep)) {
          await hooks.onLog({
            timestamp: new Date().toISOString(),
            level: "warn",
            code: "STEP_SKIPPED",
            message: `Skipped weak click locator ${step.locator.value} because a more specific step follows.`,
            stepId: step.stepId,
            metadata: { locator: step.locator.value, nextStepId: nextStep?.stepId }
          });
        } else {
          const matchedLocator = await performClick(page, normalizedSpec, step);
          await logLocatorResolution(hooks, step.stepId, "点击", matchedLocator);
        }
      }

      if (step.actionType === "fill" && step.locator && step.targetFieldKey) {
        const value = draft.values.find((item) => item.fieldKey === step.targetFieldKey)?.proposedValue ?? "";
        const matchedLocator = await performFill(page, normalizedSpec, step, value);
        await logLocatorResolution(hooks, step.stepId, "填写", matchedLocator);
      }

      if (step.actionType === "upload" && step.locator && step.targetFieldKey) {
        const mappedFileId = draft.attachmentMappings.find(
          (mapping) => mapping.attachmentKey === step.targetFieldKey
        )?.fileId;
        const uploadedFile =
          hooks.uploadedFiles?.find((file) => file.id === mappedFileId) ||
          hooks.uploadedFiles?.find((file) => file.attachmentKey === step.targetFieldKey);

        if (!uploadedFile) {
          throw new Error(`未找到附件字段 ${step.targetFieldKey} 对应的已上传文件。`);
        }

        const absoluteFilePath = path.resolve(hooks.storageRoot, uploadedFile.storagePath);
        if (!fs.existsSync(absoluteFilePath)) {
          throw new Error(`附件文件不存在：${absoluteFilePath}`);
        }

        const matchedLocator = await performUpload(page, normalizedSpec, step, absoluteFilePath);
        await logLocatorResolution(hooks, step.stepId, "上传", matchedLocator);
      }

      if (step.actionType === "wait_for") {
        await waitForKnownBlockingOverlays(page);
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
        stepId: normalizedSpec.steps[normalizedSpec.steps.length - 1]?.stepId,
        reason: "自动代填已完成，浏览器窗口将保留，等待人工继续检查、修改或提交。"
      });
      await page.waitForEvent("close");
    }
  } finally {
    if (headless) {
      await context.close();
      await browser?.close();
    }
  }
}
