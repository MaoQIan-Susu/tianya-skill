import { Router } from "express";
import { TrainingSessionStatus } from "@prisma/client";
import type { Router as ExpressRouter } from "express";
import {
  createSiteSkillInputSchema,
  siteSkillSpecSchema,
  updateSiteSkillInputSchema,
  type SiteSkillSpec
} from "@tianya-skill/shared";
import { prisma } from "../lib/prisma";
import { writeAuditLog } from "../lib/audit";

export const siteSkillsRouter: ExpressRouter = Router();

function normalizeSiteSkillSpec(input: unknown): SiteSkillSpec {
  return siteSkillSpecSchema.parse(input);
}

siteSkillsRouter.get("/", async (req, res) => {
  const source = typeof req.query.source === "string" ? req.query.source : "";

  const siteSkills = await prisma.siteSkill.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      trainingSession: true
    }
  });

  if (source !== "training") {
    res.json(
      siteSkills.map((skill) => ({
        ...skill,
        specJson: normalizeSiteSkillSpec(skill.specJson)
      }))
    );
    return;
  }

  const latestByTrainingSession = new Map<string, typeof siteSkills[number]>();

  for (const skill of siteSkills) {
    if (!skill.trainingSessionId) {
      continue;
    }

    if (skill.trainingSession?.status !== TrainingSessionStatus.PUBLISHED) {
      continue;
    }

    if (!latestByTrainingSession.has(skill.trainingSessionId)) {
      latestByTrainingSession.set(skill.trainingSessionId, skill);
    }
  }

  res.json(
    Array.from(latestByTrainingSession.values()).map((skill) => ({
      ...skill,
      specJson: normalizeSiteSkillSpec(skill.specJson)
    }))
  );
});

siteSkillsRouter.get("/:id", async (req, res) => {
  const siteSkill = await prisma.siteSkill.findUniqueOrThrow({
    where: { id: req.params.id }
  });
  res.json({
    ...siteSkill,
    specJson: normalizeSiteSkillSpec(siteSkill.specJson)
  });
});

siteSkillsRouter.post("/", async (req, res, next) => {
  try {
    const input = createSiteSkillInputSchema.parse(req.body);
    const created = await prisma.siteSkill.create({
      data: {
        name: input.name,
        specJson: input.spec,
        trainingSessionId: input.trainingSessionId
      }
    });

    if (input.trainingSessionId) {
      await prisma.trainingSession.update({
        where: { id: input.trainingSessionId },
        data: { status: TrainingSessionStatus.PUBLISHED }
      });
    }

    await writeAuditLog({
      actorType: "USER",
      action: "site_skill.created",
      entityType: "SiteSkill",
      entityId: created.id,
      siteSkillId: created.id,
      trainingSessionId: input.trainingSessionId,
      payloadJson: { name: input.name }
    });
    res.status(201).json(created);
  } catch (error) {
    next(error);
  }
});

siteSkillsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updateSiteSkillInputSchema.parse(req.body);
    const updated = await prisma.siteSkill.update({
      where: { id: req.params.id },
      data: {
        name: input.name,
        specJson: input.spec
      }
    });
    res.json({
      ...updated,
      specJson: normalizeSiteSkillSpec(updated.specJson)
    });
  } catch (error) {
    next(error);
  }
});
