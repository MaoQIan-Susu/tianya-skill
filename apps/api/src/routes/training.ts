import { Router } from "express";
import { createTrainingSessionInputSchema, trainingEventSchema } from "@tianya-skill/shared";
import type { Router as ExpressRouter } from "express";
import { TrainingSessionStatus } from "@prisma/client";
import { compileSiteSkillSpecFromEvents } from "@tianya-skill/agent";
import { prisma } from "../lib/prisma";
import { writeAuditLog } from "../lib/audit";

export const trainingRouter: ExpressRouter = Router();

trainingRouter.post("/sessions", async (req, res, next) => {
  try {
    const input = createTrainingSessionInputSchema.parse(req.body);
    const session = await prisma.trainingSession.create({ data: input });
    await writeAuditLog({
      actorType: "USER",
      action: "training_session.created",
      entityType: "TrainingSession",
      entityId: session.id,
      trainingSessionId: session.id,
      payloadJson: input
    });
    res.status(201).json(session);
  } catch (error) {
    next(error);
  }
});

trainingRouter.patch("/sessions/:sessionId/status", async (req, res, next) => {
  try {
    const nextStatus =
      req.body?.status === TrainingSessionStatus.RECORDING
        ? TrainingSessionStatus.RECORDING
        : req.body?.status === TrainingSessionStatus.REVIEW
          ? TrainingSessionStatus.REVIEW
          : null;

    if (!nextStatus) {
      res.status(400).json({ message: "Unsupported training session status" });
      return;
    }

    const updated = await prisma.trainingSession.update({
      where: { id: req.params.sessionId },
      data: { status: nextStatus }
    });

    await writeAuditLog({
      actorType: "SYSTEM",
      action: "training_session.status_updated",
      entityType: "TrainingSession",
      entityId: updated.id,
      trainingSessionId: updated.id,
      payloadJson: { status: nextStatus }
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

trainingRouter.get("/sessions", async (_req, res) => {
  const sessions = await prisma.trainingSession.findMany({
    orderBy: { createdAt: "desc" },
    include: { events: { orderBy: { sequence: "asc" } } }
  });

  res.json(
    sessions.map((session) => {
      const lastEvent = session.events[session.events.length - 1];

      if (lastEvent?.eventType === "note" && lastEvent.message === "Recording stopped") {
        return {
          ...session,
          status: TrainingSessionStatus.REVIEW
        };
      }

      if (lastEvent?.eventType === "page_view" && lastEvent.message === "Recording started") {
        return {
          ...session,
          status: TrainingSessionStatus.RECORDING
        };
      }

      return session;
    })
  );
});

trainingRouter.delete("/sessions/:sessionId", async (req, res, next) => {
  try {
    await prisma.trainingSession.delete({
      where: { id: req.params.sessionId }
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

trainingRouter.post("/sessions/:sessionId/events", async (req, res, next) => {
  try {
    const normalizedBody = { ...req.body } as Record<string, unknown>;

    if (normalizedBody.locator == null) {
      delete normalizedBody.locator;
    }

    if (normalizedBody.fieldLabel == null) {
      delete normalizedBody.fieldLabel;
    }

    if (normalizedBody.fieldValuePreview == null) {
      delete normalizedBody.fieldValuePreview;
    }

    if (normalizedBody.message == null) {
      delete normalizedBody.message;
    }

    const input = trainingEventSchema.parse({
      ...normalizedBody,
      sessionId: req.params.sessionId
    });
    const created = await prisma.trainingEvent.create({
      data: {
        trainingSessionId: input.sessionId,
        sequence: input.sequence,
        eventType: input.eventType,
        pageUrl: input.pageUrl,
        pageTitle: input.pageTitle,
        locatorJson: input.locator,
        fieldLabel: input.fieldLabel,
        fieldValuePreview: input.fieldValuePreview,
        message: input.message,
        screenshotPath: input.screenshotPath,
        metadataJson: input.metadata
      }
    });

    if (input.eventType === "page_view" && input.message === "Recording started") {
      await prisma.trainingSession.update({
        where: { id: input.sessionId },
        data: { status: TrainingSessionStatus.RECORDING }
      });
    }

    if (input.eventType === "note" && input.message === "Recording stopped") {
      await prisma.trainingSession.update({
        where: { id: input.sessionId },
        data: { status: TrainingSessionStatus.REVIEW }
      });
    }

    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

trainingRouter.post("/sessions/:sessionId/compile", async (req, res, next) => {
  try {
    const session = await prisma.trainingSession.findUniqueOrThrow({
      where: { id: req.params.sessionId },
      include: { events: { orderBy: { sequence: "asc" } } }
    });

    const spec = compileSiteSkillSpecFromEvents({
      siteName: session.siteName,
      hostname: session.hostname,
      startUrl: session.startUrl,
      matterName: session.matterName,
      events: session.events.map((event) => ({
        sessionId: session.id,
        sequence: event.sequence,
        eventType: event.eventType as any,
        pageUrl: event.pageUrl,
        pageTitle: event.pageTitle ?? undefined,
        locator: event.locatorJson ? (event.locatorJson as any) : undefined,
        fieldLabel: event.fieldLabel ?? undefined,
        fieldValuePreview: event.fieldValuePreview ?? undefined,
        message: event.message ?? undefined,
        screenshotPath: event.screenshotPath ?? undefined,
        metadata: (event.metadataJson as Record<string, unknown>) || {}
      }))
    });

    await prisma.trainingSession.update({
      where: { id: session.id },
      data: {
        compiledSpecJson: spec,
        status: TrainingSessionStatus.REVIEW
      }
    });
    res.json(spec);
  } catch (error) {
    next(error);
  }
});
