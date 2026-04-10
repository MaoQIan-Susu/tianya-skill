import { AuditActorType } from "@prisma/client";
import { prisma } from "./prisma";

export async function writeAuditLog(input: {
  actorType: AuditActorType;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  payloadJson?: unknown;
  trainingSessionId?: string;
  siteSkillId?: string;
  intakeSessionId?: string;
  draftId?: string;
  executionRunId?: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorType: input.actorType,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      payloadJson: input.payloadJson ?? {},
      trainingSessionId: input.trainingSessionId,
      siteSkillId: input.siteSkillId,
      intakeSessionId: input.intakeSessionId,
      draftId: input.draftId,
      executionRunId: input.executionRunId
    }
  });
}
