import crypto from "crypto";
import { Router } from "express";
import multer from "multer";
import type { Router as ExpressRouter } from "express";
import { createIntakeSessionInputSchema, confirmDraftInputSchema } from "@tianya-skill/shared";
import { DraftStatus, IntakeSessionStatus } from "@prisma/client";
import { generateDraft } from "@tianya-skill/agent";
import { storage } from "../lib/storage";
import { prisma } from "../lib/prisma";
import { extractTextFromFile } from "../services/text-extraction";
import { deriveSuggestedAnswersFromText } from "../services/intake-autofill";
import { writeAuditLog } from "../lib/audit";

const upload = multer();

export const intakeRouter: ExpressRouter = Router();

intakeRouter.get("/sessions", async (req, res) => {
  const where = req.query.siteSkillId
    ? { siteSkillId: String(req.query.siteSkillId) }
    : undefined;
  const sessions = await prisma.intakeSession.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      uploads: true,
      drafts: { orderBy: { createdAt: "desc" } },
      siteSkill: true
    }
  });
  res.json(sessions);
});

intakeRouter.post("/sessions", async (req, res, next) => {
  try {
    const input = createIntakeSessionInputSchema.parse(req.body);
    const created = await prisma.intakeSession.create({
      data: {
        siteSkillId: input.siteSkillId,
        applicantName: input.applicantName
      }
    });
    await writeAuditLog({
      actorType: "USER",
      action: "intake.created",
      entityType: "IntakeSession",
      entityId: created.id,
      intakeSessionId: created.id,
      siteSkillId: input.siteSkillId
    });
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

intakeRouter.delete("/sessions/:id", async (req, res, next) => {
  try {
    await prisma.intakeSession.delete({
      where: { id: req.params.id }
    });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

intakeRouter.get("/sessions/:id", async (req, res) => {
  const session = await prisma.intakeSession.findUniqueOrThrow({
    where: { id: req.params.id },
    include: {
      siteSkill: true,
      uploads: true,
      drafts: { orderBy: { createdAt: "desc" } }
    }
  });
  res.json(session);
});

intakeRouter.post("/sessions/:id/answers", async (req, res, next) => {
  try {
    const session = await prisma.intakeSession.update({
      where: { id: req.params.id },
      data: { answersJson: Array.isArray(req.body.answers) ? req.body.answers : [] }
    });
    res.json(session);
  } catch (error) {
    next(error);
  }
});

intakeRouter.post("/sessions/:id/files", upload.single("file"), async (req, res, next) => {
  try {
    const sessionId = String(req.params.id);
    if (!req.file) {
      res.status(400).json({ message: "file is required" });
      return;
    }

    const rawAttachmentKey = Array.isArray(req.body.attachmentKey)
      ? req.body.attachmentKey[0]
      : req.body.attachmentKey;
    const attachmentKey =
      typeof rawAttachmentKey === "string" && rawAttachmentKey.trim()
        ? rawAttachmentKey.trim()
        : undefined;

    if (attachmentKey) {
      await prisma.uploadedFile.deleteMany({
        where: {
          intakeSessionId: sessionId,
          attachmentKey
        }
      });
    }

    const saved = await storage.saveBuffer(`uploads/${sessionId}`, req.file.originalname, req.file.buffer);
    const extraction = await extractTextFromFile(req.file.buffer, req.file.mimetype, req.file.originalname);

    const fileRecord = await prisma.uploadedFile.create({
      data: {
        intakeSessionId: sessionId,
        attachmentKey,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype || "application/octet-stream",
        size: req.file.size,
        sha256: saved.sha256,
        storagePath: saved.relativePath,
        extractedText: extraction.text,
        extractionStatus: extraction.status
      }
    });
    res.status(201).json(fileRecord);
  } catch (error) {
    next(error);
  }
});

intakeRouter.post("/sessions/:id/documents", upload.single("file"), async (req, res, next) => {
  try {
    const sessionId = String(req.params.id);
    const file = req.file;
    if (!file) {
      res.status(400).json({ message: "file is required" });
      return;
    }

    const session = await prisma.intakeSession.findUniqueOrThrow({
      where: { id: sessionId },
      include: {
        siteSkill: true,
        uploads: true,
        drafts: { orderBy: { createdAt: "desc" } }
      }
    });

    await prisma.uploadedFile.deleteMany({
      where: {
        intakeSessionId: sessionId,
        attachmentKey: null
      }
    });

    const saved = await storage.saveBuffer(`uploads/${sessionId}/documents`, file.originalname, file.buffer);
    const extraction = await extractTextFromFile(file.buffer, file.mimetype, file.originalname);

    await prisma.uploadedFile.create({
      data: {
        intakeSessionId: sessionId,
        originalName: file.originalname,
        mimeType: file.mimetype || "application/octet-stream",
        size: file.size,
        sha256: saved.sha256,
        storagePath: saved.relativePath,
        extractedText: extraction.text,
        extractionStatus: extraction.status
      }
    });

    const preservedAnswers = (((session.answersJson as any[]) || []) as any).filter(
      (answer: { source?: string }) => answer.source !== "file_extraction"
    );

    const mergedAnswers = deriveSuggestedAnswersFromText(
      (session as typeof session & { siteSkill: { specJson: unknown } }).siteSkill.specJson as any,
      extraction.text || "",
      preservedAnswers
    );

    await prisma.intakeSession.update({
      where: { id: sessionId },
      data: {
        answersJson: mergedAnswers
      }
    });

    const updatedSession = await prisma.intakeSession.findUniqueOrThrow({
      where: { id: sessionId },
      include: {
        siteSkill: true,
        uploads: true,
        drafts: { orderBy: { createdAt: "desc" } }
      }
    });

    res.status(201).json(updatedSession);
  } catch (error) {
    next(error);
  }
});

intakeRouter.post("/sessions/:id/generate-draft", async (req, res, next) => {
  try {
    const session = await prisma.intakeSession.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { siteSkill: true, uploads: true }
    });

    const generatedDraft = generateDraft({
      draftId: crypto.randomUUID(),
      siteSkillId: session.siteSkillId,
      intakeSessionId: session.id,
      spec: session.siteSkill.specJson as any,
      answers: ((session.answersJson as any[]) || []) as any,
      files: session.uploads.map((file) => ({
        fileId: file.id,
        attachmentKey: file.attachmentKey ?? undefined,
        storagePath: file.storagePath,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
        sha256: file.sha256,
        extractedText: file.extractedText ?? undefined,
        extractionStatus: file.extractionStatus as any
      }))
    });

    const draft = {
      ...generatedDraft,
      attachmentMappings: generatedDraft.attachmentMappings.map((mapping) => {
        const matchedUpload = session.uploads.find(
          (file) => file.id === mapping.fileId || (file.attachmentKey && file.attachmentKey === mapping.attachmentKey)
        );

        if (!matchedUpload) {
          return mapping;
        }

        return {
          ...mapping,
          fileId: matchedUpload.id,
          ready: true,
          notes: undefined
        };
      })
    };

    const savedDraft = await prisma.draft.create({
      data: {
        id: draft.draftId,
        siteSkillId: draft.siteSkillId,
        intakeSessionId: draft.intakeSessionId,
        draftJson: draft
      }
    });

    await prisma.intakeSession.update({
      where: { id: session.id },
      data: { status: IntakeSessionStatus.DRAFT_READY }
    });

    res.status(201).json(savedDraft);
  } catch (error) {
    next(error);
  }
});

intakeRouter.post("/drafts/:draftId/confirm", async (req, res, next) => {
  try {
    const input = confirmDraftInputSchema.parse(req.body);
    const updated = await prisma.draft.update({
      where: { id: req.params.draftId },
      data: {
        status: input.approved ? DraftStatus.APPROVED : DraftStatus.REJECTED,
        reviewerNotes: input.notes
      }
    });

    if (input.approved) {
      await prisma.intakeSession.update({
        where: { id: updated.intakeSessionId },
        data: { status: IntakeSessionStatus.CONFIRMED }
      });
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
});
