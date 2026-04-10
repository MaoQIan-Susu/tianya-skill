import { Router } from "express";
import { enqueueExecutionInputSchema } from "@tianya-skill/shared";
import type { Router as ExpressRouter } from "express";
import { DraftStatus, ExecutionRunStatus } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { writeAuditLog } from "../lib/audit";

export const executionsRouter: ExpressRouter = Router();

executionsRouter.get("/", async (_req, res) => {
  const runs = await prisma.executionRun.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      logEvents: { orderBy: { createdAt: "desc" } },
      draft: true
    }
  });
  res.json(runs);
});

executionsRouter.post("/", async (req, res, next) => {
  try {
    const input = enqueueExecutionInputSchema.parse(req.body);
    const draft = await prisma.draft.findUniqueOrThrow({ where: { id: input.draftId } });
    if (draft.status !== DraftStatus.APPROVED) {
      res.status(400).json({ message: "Draft must be approved before queueing execution." });
      return;
    }

    const created = await prisma.executionRun.create({
      data: { draftId: input.draftId, status: ExecutionRunStatus.QUEUED }
    });
    await writeAuditLog({
      actorType: "USER",
      action: "execution.queued",
      entityType: "ExecutionRun",
      entityId: created.id,
      executionRunId: created.id,
      draftId: input.draftId
    });
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

executionsRouter.delete("/", async (_req, res, next) => {
  try {
    await prisma.executionRun.deleteMany({});
    await writeAuditLog({
      actorType: "USER",
      action: "execution.history_cleared",
      entityType: "ExecutionRun",
      entityId: "all"
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
