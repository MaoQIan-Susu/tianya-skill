import { createIntervalPoller } from "@tianya-skill/automation";
import { DraftStatus, ExecutionRunStatus } from "@prisma/client";
import { env } from "../lib/env";
import { prisma } from "../lib/prisma";
import { writeAuditLog } from "../lib/audit";
import { executeSiteSkillWithVisibleBrowser } from "./browser-executor";

export const executionPoller = createIntervalPoller(runOnce, env.queuePollIntervalMs);

async function runOnce() {
  const run = await prisma.executionRun.findFirst({
    where: { status: ExecutionRunStatus.QUEUED },
    orderBy: { createdAt: "asc" }
  });
  if (!run) return;

  await prisma.executionRun.update({
    where: { id: run.id },
    data: { status: ExecutionRunStatus.RUNNING, startedAt: new Date() }
  });

  const draftRecord = await prisma.draft.findUniqueOrThrow({
    where: { id: run.draftId },
    include: {
      siteSkill: true,
      intakeSession: {
        include: { uploads: true }
      }
    }
  });

  try {
    if (draftRecord.status !== DraftStatus.APPROVED) {
      throw new Error("Draft is not approved.");
    }

    await executeSiteSkillWithVisibleBrowser(draftRecord.siteSkill.specJson as any, draftRecord.draftJson as any, {
      storageRoot: env.storageRoot,
      headless: env.headless,
      uploadedFiles: draftRecord.intakeSession.uploads.map((file) => ({
        id: file.id,
        attachmentKey: file.attachmentKey,
        storagePath: file.storagePath,
        originalName: file.originalName
      })),
      onLog: async (event) => {
        await prisma.executionLog.create({
          data: {
            executionRunId: run.id,
            level: event.level,
            code: event.code,
            message: event.message,
            stepId: event.stepId,
            screenshotPath: event.screenshotPath,
            metadataJson: event.metadata
          }
        });
      },
      onPause: async ({ stepId, reason }) => {
        await prisma.executionRun.update({
          where: { id: run.id },
          data: {
            status: ExecutionRunStatus.PAUSED_MANUAL,
            currentStepId: stepId,
            errorMessage: reason,
            finishedAt: null
          }
        });
        await writeAuditLog({
          actorType: "EXECUTOR",
          action: "execution.paused_manual",
          entityType: "ExecutionRun",
          entityId: run.id,
          executionRunId: run.id,
          draftId: draftRecord.id,
          payloadJson: { stepId, reason }
        });
      },
      onReceipt: async (receiptPath) => {
        await prisma.executionRun.update({
          where: { id: run.id },
          data: {
            receiptPath,
            ...(env.headless
              ? {
                  status: ExecutionRunStatus.COMPLETED,
                  finishedAt: new Date()
                }
              : {})
          }
        });
      }
    });

    const latestRun = await prisma.executionRun.findUniqueOrThrow({ where: { id: run.id } });
    if (latestRun.status === ExecutionRunStatus.RUNNING) {
      await prisma.executionRun.update({
        where: { id: run.id },
        data: { status: ExecutionRunStatus.COMPLETED, finishedAt: new Date() }
      });
    }
  } catch (error) {
    await prisma.executionRun.update({
      where: { id: run.id },
      data: {
        status: ExecutionRunStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : "Unknown execution error",
        finishedAt: new Date()
      }
    });
  }
}
