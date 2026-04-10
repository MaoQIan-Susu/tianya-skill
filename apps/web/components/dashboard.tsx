"use client";

import { useEffect, useMemo, useState } from "react";
import { buildOperatorOverview, dashboardCopy, presentOperatorGuide } from "../lib/skill-presenter";
import { ensureFieldRules, linesToList, listToLines } from "../lib/skill-spec-editor";
import { createEmptyTemplateState, describeOperatorExecution } from "../lib/intake-template-state";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4001";

type SiteSkillSpec = {
  version: "1.0";
  site: {
    siteKey: string;
    siteName: string;
    hostname: string;
    startUrl: string;
    matterName: string;
  };
  steps: Array<{
    stepId: string;
    title: string;
    pageUrlPattern: string;
    actionType: string;
    targetFieldKey?: string;
    locator?: { strategy: string; value: string };
    waitForMs?: number;
    notes?: string;
    riskLevel: string;
  }>;
  fields: Array<{
    fieldKey: string;
    label: string;
    valueType: string;
    required: boolean;
  }>;
  attachments: Array<{ attachmentKey: string; label: string; required: boolean; notes?: string }>;
  manualCheckpoints: Array<{ checkpointId: string; title: string; reason: string; riskLevel: string }>;
  knownErrors: Array<{ message: string; relatedFieldKey?: string }>;
  intake: {
    documentPrompts: string[];
    fieldRules: Array<{ fieldKey: string; hints: string[]; extractionPrompt?: string; manualFallbackLabel?: string }>;
    attachmentRules: Array<{ attachmentKey: string; hints: string[]; acceptedFromUploads?: boolean }>;
  };
  guide: {
    summary: string;
    preparationChecklist: string[];
    operatorTips: string[];
    manualReviewNotes?: string[];
    operatorNotes?: string;
  };
};

type TrainingEvent = { eventType: string; message?: string | null };
type TrainingSession = {
  id: string;
  siteName: string;
  hostname: string;
  matterName: string;
  startUrl: string;
  status: string;
  events: TrainingEvent[];
  compiledSpecJson?: SiteSkillSpec | null;
};
type SiteSkill = { id: string; name: string; trainingSessionId?: string | null; specJson: SiteSkillSpec; updatedAt: string };
type IntakeAnswer = { fieldKey: string; value?: string; source: "user_input" | "file_extraction" | "manual_override"; confidence: number };
type UploadedFile = {
  id: string;
  attachmentKey?: string | null;
  originalName: string;
  extractionStatus: string;
  extractedText?: string | null;
  size: number;
};
type IntakeSession = {
  id: string;
  siteSkillId: string;
  applicantName?: string | null;
  answersJson: IntakeAnswer[];
  uploads: UploadedFile[];
  drafts: Array<{ id: string; status: string; draftJson: unknown }>;
};
type ExecutionRun = { id: string; status: string; draftId: string; errorMessage?: string | null };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {})
    }
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

function cloneSpec(spec: SiteSkillSpec | null) {
  return spec ? (JSON.parse(JSON.stringify(spec)) as SiteSkillSpec) : null;
}

function buildFieldInputMap(spec: SiteSkillSpec | null, answers?: IntakeAnswer[]) {
  const next: Record<string, string> = spec ? createEmptyTemplateState(spec).fieldInputs : {};
  for (const answer of answers || []) {
    if (answer.fieldKey in next) next[answer.fieldKey] = answer.value || "";
  }
  return next;
}

function normalizeSpecAttachments(spec: SiteSkillSpec): SiteSkillSpec {
  const next = cloneSpec(spec)!;
  const existing = new Map(next.attachments.map((attachment) => [attachment.attachmentKey, attachment]));
  next.attachments = next.fields
    .filter((field) => field.valueType === "file")
    .map((field) => ({
      attachmentKey: field.fieldKey,
      label: field.label,
      required: field.required,
      notes: existing.get(field.fieldKey)?.notes || "该字段在执行时会上传本地文件。"
    }));
  next.intake = {
    documentPrompts: next.intake?.documentPrompts || [],
    fieldRules: ensureFieldRules(next.fields, next.intake?.fieldRules || []),
    attachmentRules: next.attachments.map((attachment) => {
      const current = next.intake?.attachmentRules?.find((rule) => rule.attachmentKey === attachment.attachmentKey);
      return {
        attachmentKey: attachment.attachmentKey,
        hints: current?.hints?.length ? current.hints : [attachment.label],
        acceptedFromUploads: current?.acceptedFromUploads ?? true
      };
    })
  };
  next.guide = {
    summary: next.guide?.summary || "",
    preparationChecklist: next.guide?.preparationChecklist || [],
    operatorTips: next.guide?.operatorTips || [],
    manualReviewNotes: next.guide?.manualReviewNotes || [],
    operatorNotes:
      next.guide?.operatorNotes ||
      [
        next.guide?.summary?.trim(),
        ...(next.guide?.preparationChecklist || []),
        ...(next.guide?.operatorTips || []),
        ...(next.guide?.manualReviewNotes || [])
      ]
        .map((item) => item?.trim())
        .filter(Boolean)
        .join("\n")
  };
  return next;
}

function getAttachmentUploads(profile: IntakeSession | null, attachmentKey: string) {
  return (profile?.uploads || []).filter((upload) => upload.attachmentKey === attachmentKey);
}

function countFilledProfileFields(spec: SiteSkillSpec | null, profile: IntakeSession | null) {
  if (!spec || !profile) return 0;

  return spec.fields.filter((field) => {
    if (field.valueType === "file") {
      return getAttachmentUploads(profile, field.fieldKey).length > 0;
    }

    return (profile.answersJson || []).some((item) => item.fieldKey === field.fieldKey && Boolean(item.value));
  }).length;
}

function getReferenceDocumentUploads(profile: IntakeSession | null) {
  return (profile?.uploads || []).filter((upload) => !upload.attachmentKey);
}

function describeReferenceDocumentStatus(profile: IntakeSession | null) {
  const documentUploads = getReferenceDocumentUploads(profile);
  const latestDocument = documentUploads[0] || null;
  if (!documentUploads.length) {
    return {
      tone: "idle" as const,
      title: "未上传资料文档",
      detail: "上传一份资料文档后，系统会按“字段名：字段值”或“字段名是字段值”的规则尝试自动识别并回填字段。",
      fileName: "",
      extractedFieldCount: 0
    };
  }

  const extractedFieldCount = (profile?.answersJson || []).filter(
    (answer) => answer.source === "file_extraction" && Boolean(answer.value?.trim())
  ).length;
  const completedCount = documentUploads.filter((upload) => upload.extractionStatus === "completed").length;
  const reviewCount = documentUploads.filter((upload) => upload.extractionStatus !== "completed").length;

  if (extractedFieldCount > 0) {
    return {
      tone: "success" as const,
      title: "已上传并完成解析",
      detail: `当前资料文档已替换为最新上传版本，成功解析 ${extractedFieldCount} 个字段。${
        reviewCount ? `另有 ${reviewCount} 份文档需要人工查看。` : ""
      }`,
      fileName: latestDocument?.originalName || "",
      extractedFieldCount
    };
  }

  if (completedCount > 0) {
    return {
      tone: "warning" as const,
      title: "已上传，但未识别到字段",
      detail: "当前资料文档已上传，但暂未识别出可直接回填的字段。请优先使用“字段名：字段值”的写法，或补充驯鸭师备注中的字段别名。",
      fileName: latestDocument?.originalName || "",
      extractedFieldCount: 0
    };
  }

  return {
    tone: "warning" as const,
    title: "已上传，等待人工查看",
    detail: "当前资料文档已上传，但解析器暂时无法直接抽取文本，请人工查看并补充字段。",
    fileName: latestDocument?.originalName || "",
    extractedFieldCount: 0
  };
}

function translateStatus(status?: string) {
  const map: Record<string, string> = {
    RECORDING: "录制中",
    REVIEW: "录制结束",
    PUBLISHED: "已发布",
    OPEN: "录入中",
    DRAFT_READY: "草稿已生成",
    CONFIRMED: "已确认",
    AWAITING_CONFIRMATION: "待确认",
    APPROVED: "已批准",
    REJECTED: "已拒绝",
    QUEUED: "排队中",
    RUNNING: "执行中",
    PAUSED_MANUAL: "等待人工接管",
    COMPLETED: "已完成",
    FAILED: "失败",
    CANCELLED: "已取消"
  };
  return status ? map[status] || status : "未开始";
}

function getTrainingStage(session: TrainingSession) {
  const lastEvent = session.events[session.events.length - 1];
  if (session.status === "PUBLISHED") return "已发布";
  if (lastEvent?.eventType === "note" && lastEvent.message === "Recording stopped") return "录制结束";
  if (session.status === "REVIEW") return "录制结束";
  if (lastEvent?.eventType === "page_view" && lastEvent.message === "Recording started") return "录制中";
  if (session.events.length > 0) return "录制中";
  return "等待录制";
}

function buildSkillName(siteName: string, matterName: string) {
  return `${siteName} / ${matterName}`;
}

function formatExecutionError(errorMessage?: string | null) {
  if (!errorMessage) return "";
  return errorMessage;
}

export function Dashboard() {
  const [message, setMessage] = useState(dashboardCopy.statusMessage);
  const [toast, setToast] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [trainingForm, setTrainingForm] = useState({
    siteName: "示例电子税务局",
    hostname: "tax.example.gov.cn",
    matterName: "纳税证明申请",
    startUrl: "http://localhost:3000/demo-site"
  });
  const [trainingSessions, setTrainingSessions] = useState<TrainingSession[]>([]);
  const [siteSkills, setSiteSkills] = useState<SiteSkill[]>([]);
  const [savedProfiles, setSavedProfiles] = useState<IntakeSession[]>([]);
  const [runs, setRuns] = useState<ExecutionRun[]>([]);
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [selectedIntakeSkillId, setSelectedIntakeSkillId] = useState("");
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [activeIntakeSessionId, setActiveIntakeSessionId] = useState("");
  const [editingCompiledSessionId, setEditingCompiledSessionId] = useState("");
  const [editableSpec, setEditableSpec] = useState<SiteSkillSpec | null>(null);
  const [fieldInputs, setFieldInputs] = useState<Record<string, string>>({});

  const selectedSkill = useMemo(() => siteSkills.find((item) => item.id === selectedSkillId) ?? null, [siteSkills, selectedSkillId]);
  const selectedIntakeSkill = useMemo(() => siteSkills.find((item) => item.id === selectedIntakeSkillId) ?? null, [siteSkills, selectedIntakeSkillId]);
  const selectedProfile = useMemo(() => savedProfiles.find((item) => item.id === selectedProfileId) ?? null, [savedProfiles, selectedProfileId]);
  const editableSkillSpec = useMemo(
    () => (editableSpec ? normalizeSpecAttachments(editableSpec) : null),
    [editableSpec]
  );
  const currentSkillSpec = useMemo(
    () => (selectedIntakeSkill?.specJson ? normalizeSpecAttachments(selectedIntakeSkill.specJson) : null),
    [selectedIntakeSkill]
  );
  const operatorTemplateState = useMemo(
    () => (currentSkillSpec ? createEmptyTemplateState(currentSkillSpec) : null),
    [currentSkillSpec]
  );
  const operatorGuide = useMemo(
    () => (currentSkillSpec ? presentOperatorGuide(currentSkillSpec) : null),
    [currentSkillSpec]
  );
  const editableOperatorOverview = useMemo(
    () => (editableSkillSpec ? buildOperatorOverview(editableSkillSpec) : ""),
    [editableSkillSpec]
  );
  const attachmentUploadsByKey = useMemo(
    () =>
      Object.fromEntries(
        (currentSkillSpec?.attachments || []).map((attachment) => [attachment.attachmentKey, getAttachmentUploads(selectedProfile, attachment.attachmentKey)])
      ) as Record<string, UploadedFile[]>,
    [currentSkillSpec, selectedProfile]
  );
  const referenceDocumentStatus = useMemo(
    () => describeReferenceDocumentStatus(selectedProfile),
    [selectedProfile]
  );
  const latestRun = runs[0] ?? null;
  const trainerModule1 = dashboardCopy.trainer.module1;
  const trainerModule2 = dashboardCopy.trainer.module2;
  const operatorModule3 = dashboardCopy.operator.module3;
  const operatorModule4 = dashboardCopy.operator.module4;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(text: string, tone: "success" | "error" | "info" = "info") {
    setToast({ text, tone });
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadDashboard(selectedSkillId || undefined);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [selectedSkillId, editingCompiledSessionId, selectedIntakeSkillId]);

  useEffect(() => {
    if (!selectedSkill) return;
    setEditingCompiledSessionId("");
    setEditableSpec(normalizeSpecAttachments(cloneSpec(selectedSkill.specJson)!));
  }, [selectedSkillId]);

  useEffect(() => {
    if (!selectedIntakeSkill) {
      setSavedProfiles([]);
      setSelectedProfileId("");
      setActiveIntakeSessionId("");
      setFieldInputs({});
      return;
    }
    setFieldInputs(buildFieldInputMap(selectedIntakeSkill.specJson, selectedProfile?.answersJson) || operatorTemplateState?.fieldInputs || {});
    void loadProfiles(selectedIntakeSkill.id);
  }, [operatorTemplateState?.fieldInputs, selectedIntakeSkillId]);

  useEffect(() => {
    if (!selectedIntakeSkill) return;
    setFieldInputs(buildFieldInputMap(selectedIntakeSkill.specJson, selectedProfile?.answersJson));
  }, [selectedProfileId, selectedIntakeSkill?.updatedAt]);

  async function loadDashboard(preferredSkillId?: string) {
    try {
      const [trainingData, skillData, executionData] = await Promise.all([
        api<TrainingSession[]>("/api/training/sessions"),
        api<SiteSkill[]>("/api/site-skills?source=training"),
        api<ExecutionRun[]>("/api/executions")
      ]);
      setTrainingSessions(trainingData);
      setSiteSkills(
        skillData.map((skill) => ({
          ...skill,
          specJson: normalizeSpecAttachments(skill.specJson)
        }))
      );
      setRuns(executionData);

      if (editingCompiledSessionId && !preferredSkillId && !selectedSkillId) return;

      const nextSkillId =
        preferredSkillId && skillData.some((skill) => skill.id === preferredSkillId)
          ? preferredSkillId
          : selectedSkillId && skillData.some((skill) => skill.id === selectedSkillId)
            ? selectedSkillId
            : skillData[0]?.id || "";

      setSelectedSkillId(nextSkillId);
      setSelectedIntakeSkillId((current) =>
        current && skillData.some((skill) => skill.id === current) ? current : nextSkillId
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "加载数据失败");
    }
  }

  async function loadProfiles(skillId: string) {
    try {
      const data = await api<IntakeSession[]>(`/api/intake/sessions?siteSkillId=${skillId}`);
      setSavedProfiles(data);
      const nextProfileId =
        selectedProfileId && data.some((item) => item.id === selectedProfileId)
          ? selectedProfileId
          : data[0]?.id || "";
      setSelectedProfileId(nextProfileId);
      setActiveIntakeSessionId(nextProfileId);
    } catch (error) {
      setSavedProfiles([]);
      setSelectedProfileId("");
      setActiveIntakeSessionId("");
      setMessage(error instanceof Error ? error.message : "加载资料模板失败");
    }
  }

  async function createTrainingSession() {
    try {
      await api("/api/training/sessions", { method: "POST", body: JSON.stringify(trainingForm) });
      await loadDashboard();
      setMessage("训练会话已创建，请复制训练会话 ID 到浏览器扩展中开始录制。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "创建训练会话失败");
    }
  }

  async function deleteTrainingSession(session: TrainingSession) {
    const confirmed = window.confirm(
      session.status === "PUBLISHED"
        ? "这条训练会话已经发布过技能模板。确认删除吗？"
        : `确认删除训练会话“${session.siteName} / ${session.matterName}”吗？`
    );
    if (!confirmed) return;

    try {
      await api(`/api/training/sessions/${session.id}`, { method: "DELETE" });
      if (editingCompiledSessionId === session.id) {
        setEditingCompiledSessionId("");
        setEditableSpec(null);
      }
      await loadDashboard(selectedSkillId || undefined);
      setMessage("训练会话已删除。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "删除训练会话失败");
    }
  }

  async function copyTrainingSessionId(sessionId: string) {
    try {
      await navigator.clipboard.writeText(sessionId);
      setMessage("训练会话 ID 已复制。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "复制训练会话 ID 失败");
    }
  }

  async function compileTrainingSession(sessionId: string) {
    try {
      const compiled = await api<SiteSkillSpec>(`/api/training/sessions/${sessionId}/compile`, { method: "POST" });
      setEditingCompiledSessionId(sessionId);
      setSelectedSkillId("");
      setEditableSpec(normalizeSpecAttachments(cloneSpec(compiled)!));
      setMessage("录制结果已生成技能模板草稿。请在模块 2 校对后发布。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "生成技能模板失败");
    }
  }

  function updateEditableField(index: number, patch: Partial<SiteSkillSpec["fields"][number]>) {
    setEditableSpec((current) => {
      if (!current) return current;
      const next = cloneSpec(current)!;
      next.fields[index] = { ...next.fields[index], ...patch };
      return next;
    });
  }

  function addEditableField() {
    setEditableSpec((current) => {
      if (!current) return current;
      const next = cloneSpec(current)!;
      next.fields.push({ fieldKey: `field_${next.fields.length + 1}`, label: "新字段", valueType: "text", required: false });
      return next;
    });
  }

  function removeEditableField(index: number) {
    setEditableSpec((current) => {
      if (!current) return current;
      const next = cloneSpec(current)!;
      next.fields.splice(index, 1);
      return next;
    });
  }

  async function saveSkillCorrections() {
    if (!editableSpec) return;
    const normalizedSpec = normalizeSpecAttachments(editableSpec);

    try {
      if (selectedSkillId) {
        const currentSkill = siteSkills.find((item) => item.id === selectedSkillId);
        if (!currentSkill) return;

        const updated = await api<SiteSkill>(`/api/site-skills/${currentSkill.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: currentSkill.name, spec: normalizedSpec })
        });
        const syncedSkill = {
          ...updated,
          specJson: normalizedSpec
        };

        setSiteSkills((current) => [syncedSkill, ...current.filter((item) => item.id !== syncedSkill.id)]);
        setSelectedSkillId(syncedSkill.id);
        setSelectedIntakeSkillId(syncedSkill.id);
        setEditableSpec(cloneSpec(syncedSkill.specJson));
        setMessage("Skill 校正已保存，放鸭员视图已同步更新。");
        showToast("Skill 校正已保存，放鸭员端说明已同步。", "success");
        return;
      }

      if (!editingCompiledSessionId) return;
      const session = trainingSessions.find((item) => item.id === editingCompiledSessionId);
      const created = await api<SiteSkill>("/api/site-skills", {
        method: "POST",
        body: JSON.stringify({
          name: buildSkillName(session?.siteName || editableSpec.site.siteName, session?.matterName || editableSpec.site.matterName),
          trainingSessionId: editingCompiledSessionId,
          spec: normalizedSpec
        })
      });
      const syncedSkill = {
        ...created,
        specJson: normalizedSpec
      };

      setEditingCompiledSessionId("");
      setSiteSkills((current) => [syncedSkill, ...current.filter((item) => item.id !== syncedSkill.id)]);
      setSelectedSkillId(syncedSkill.id);
      setSelectedIntakeSkillId(syncedSkill.id);
      setEditableSpec(cloneSpec(syncedSkill.specJson));
      await loadProfiles(syncedSkill.id);
      setMessage("Skill 已发布成功，放鸭员现在可以在模块 3 唤起资料模板。");
      showToast("Skill 已发布成功，放鸭员现在可以直接使用。", "success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存技能模板失败");
      showToast(error instanceof Error ? error.message : "保存技能模板失败", "error");
    }
  }

  async function createProfileTemplate() {
    if (!selectedIntakeSkillId || !selectedIntakeSkill) {
      setMessage("请先在模块 3 选择一个技能模板。");
      return;
    }

    try {
      const created = await api<IntakeSession>("/api/intake/sessions", {
        method: "POST",
        body: JSON.stringify({
          siteSkillId: selectedIntakeSkillId,
          applicantName: `资料模板 ${new Date().toLocaleString("zh-CN", { hour12: false })}`
        })
      });

      await loadProfiles(selectedIntakeSkillId);
      setSelectedProfileId(created.id);
      setActiveIntakeSessionId(created.id);
      setFieldInputs(operatorTemplateState?.fieldInputs || buildFieldInputMap(selectedIntakeSkill.specJson));
      setMessage("资料模板骨架已唤起，并自动选中当前模板。");
      return created.id;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "新增资料模板失败");
      return null;
    }
  }

  async function uploadAttachmentFile(attachmentKey: string, file: File) {
    if (!selectedIntakeSkillId || !selectedIntakeSkill) {
      setMessage("请先在模块 3 选择一个技能模板。");
      return;
    }

    const profileId = activeIntakeSessionId || (await createProfileTemplate());
    if (!profileId) return;
    const previousUploads = getAttachmentUploads(selectedProfile, attachmentKey);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("attachmentKey", attachmentKey);

      const response = await fetch(`${API_BASE}/api/intake/sessions/${profileId}/files`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      await loadProfiles(selectedIntakeSkillId);
      setSelectedProfileId(profileId);
      setActiveIntakeSessionId(profileId);
      setMessage(
        previousUploads.length
          ? `附件“${file.name}”已替换原文件并保存到当前资料模板。`
          : `附件“${file.name}”已上传到当前资料模板。`
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "上传附件失败");
    }
  }

  async function uploadReferenceDocuments(fileList: FileList | null) {
    if (!fileList?.length) return;
    if (!selectedIntakeSkillId || !selectedIntakeSkill) {
      setMessage("请先在模块 3 选择一个技能模板。");
      return;
    }

    const profileId = activeIntakeSessionId || (await createProfileTemplate());
    if (!profileId) return;

    try {
      const formData = new FormData();
      const file = fileList[0];
      formData.append("file", file);

      const response = await fetch(`${API_BASE}/api/intake/sessions/${profileId}/documents`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const updatedProfile = (await response.json()) as IntakeSession;
      await loadProfiles(selectedIntakeSkillId);
      setSelectedProfileId(profileId);
      setActiveIntakeSessionId(profileId);
      setFieldInputs(buildFieldInputMap(selectedIntakeSkill.specJson, updatedProfile.answersJson));

      const autoFilledCount = updatedProfile.answersJson.filter((answer) => answer.source === "file_extraction" && (answer.value || "").trim()).length;
      setMessage(`资料文档“${file.name}”已上传，并自动回填 ${autoFilledCount} 个字段。`);
      showToast(
        autoFilledCount
          ? `资料文档解析完成，已回填 ${autoFilledCount} 个字段。`
          : "资料文档已替换，但暂未识别到可直接回填的字段。",
        autoFilledCount ? "success" : "info"
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "上传资料文档失败");
      showToast(error instanceof Error ? error.message : "上传资料文档失败", "error");
    }
  }

  async function saveProfileTemplate(options?: { silentSuccess?: boolean }) {
    if (!selectedIntakeSkillId || !selectedIntakeSkill) {
      setMessage("请先在模块 3 选择一个技能模板。");
      showToast("请先选择一个 Skill，再保存资料模板。", "error");
      return null;
    }
    if (!activeIntakeSessionId) {
      setMessage("请先点击“唤起资料模板”，创建一条资料模板后再保存。");
      showToast("请先唤起资料模板，再执行保存。", "error");
      return null;
    }

    try {
      const answers: IntakeAnswer[] = selectedIntakeSkill.specJson.fields.map((field) => ({
        fieldKey: field.fieldKey,
        value: fieldInputs[field.fieldKey] || "",
        source: "user_input",
        confidence: 1
      }));

      await api(`/api/intake/sessions/${activeIntakeSessionId}/answers`, {
        method: "POST",
        body: JSON.stringify({ answers })
      });

      await loadProfiles(selectedIntakeSkillId);
      setSelectedProfileId(activeIntakeSessionId);
      setMessage("资料模板已保存。");
      if (!options?.silentSuccess) {
        showToast("资料模板已保存，放鸭场可以直接读取这份资料。", "success");
      }
      return activeIntakeSessionId;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存资料模板失败");
      showToast(error instanceof Error ? error.message : "保存资料模板失败", "error");
      return null;
    }
  }

  async function deleteProfileTemplate(profile: IntakeSession) {
    if (!window.confirm(`确定删除资料模板“${profile.applicantName || profile.id}”吗？`)) return;

    try {
      await api(`/api/intake/sessions/${profile.id}`, { method: "DELETE" });
      const nextProfiles = savedProfiles.filter((item) => item.id !== profile.id);
      setSavedProfiles(nextProfiles);
      const nextSelectedId = nextProfiles[0]?.id || "";
      setSelectedProfileId(nextSelectedId);
      setActiveIntakeSessionId(nextSelectedId);
      setMessage("资料模板已删除。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "删除资料模板失败");
    }
  }

  async function startAutofill() {
    if (!selectedIntakeSkillId || !selectedProfileId) {
      setMessage("请先选好技能模板和资料模板。");
      showToast("请先选好 Skill 和资料模板，再开始放鸭。", "error");
      return;
    }

    setMessage("正在整理资料并发起放鸭任务，请稍候。");
    showToast("正在整理资料并发起放鸭…", "info");

    const intakeSessionId = (await saveProfileTemplate({ silentSuccess: true })) || selectedProfileId;
    if (!intakeSessionId) return;

    try {
      const draft = await api<{ id: string }>(`/api/intake/sessions/${intakeSessionId}/generate-draft`, { method: "POST" });
      await api(`/api/intake/drafts/${draft.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ approved: true, notes: "控制台确认草稿，进入自动代填执行阶段。" })
      });
      await api("/api/executions", { method: "POST", body: JSON.stringify({ draftId: draft.id }) });
      setRuns(await api<ExecutionRun[]>("/api/executions"));
      setMessage("自动代填任务已创建。遇到高风险节点时会暂停等待人工接管。");
      showToast("填鸭中… 已成功创建自动放鸭任务。", "success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "创建自动代填任务失败");
      showToast(error instanceof Error ? error.message : "创建自动代填任务失败", "error");
    }
  }

  async function clearExecutionHistory() {
    if (!window.confirm("确定清空模块 4 的全部执行历史记录吗？此操作不会删除技能模板和资料模板。")) return;
    try {
      await api("/api/executions", { method: "DELETE" });
      setRuns([]);
      setMessage("执行历史记录已清空。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "清空执行历史失败");
    }
  }

  const executionSummary = useMemo(() => {
    const scopeSummary = describeOperatorExecution(currentSkillSpec, fieldInputs, attachmentUploadsByKey);
    if (!runs[0]) return `${scopeSummary}。当前还没有执行任务，确认资料模板后即可开始放鸭。`;
    return `${scopeSummary}。最近一次任务状态：${translateStatus(runs[0].status)}${runs[0].errorMessage ? `；提示：${formatExecutionError(runs[0].errorMessage)}` : ""}`;
  }, [attachmentUploadsByKey, currentSkillSpec, fieldInputs, runs]);

  return (
    <main className="workspace-shell">
      {toast ? <div className={`floating-toast floating-toast-${toast.tone}`}>{toast.text}</div> : null}
      <section className="hero console-hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="hero-kicker">填鸭Skill</span>
            <h1>把网站流程，蒸馏成可复用的 skill！</h1>
            <p>这里是填鸭Skill的统一工作台。驯鸭师负责录制并炼成 Skill，放鸭员负责喂入资料并驱动自动执行。</p>
            <div className="row hero-badges">
              <span className="pill">网站流程蒸馏</span>
              <span className="pill">Skill 可复用</span>
              <span className="pill">资料自动回填</span>
              <span className="pill">执行可审计</span>
            </div>
          </div>
          <div className="hero-metrics">
            <div className="metric-card">
              <span className="metric-label">{dashboardCopy.metrics[0]}</span>
              <strong>{trainingSessions.length}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">{dashboardCopy.metrics[1]}</span>
              <strong>{siteSkills.length}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">{dashboardCopy.metrics[2]}</span>
              <strong>{savedProfiles.length}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">{dashboardCopy.metrics[3]}</span>
              <strong>{latestRun ? translateStatus(latestRun.status) : "未执行"}</strong>
            </div>
          </div>
        </div>
        <div className="hero-notice">
          <span className="hero-notice-label">当前状态</span>
          <p>{message}</p>
        </div>
      </section>

      <section className="workspace-grid">
        <div className="panel module-card"><div className="module-header"><div><span className="module-index">01</span><h2>{trainerModule1.title}</h2><p className="muted">{trainerModule1.description}</p></div></div><div className="module-scroll"><div className="stack">
          <div className="tip-box"><strong>{trainerModule1.setupCard.title}</strong><p className="muted">{trainerModule1.setupCard.body}</p></div>
          <div className="tip-box"><strong>{trainerModule1.recordingCard.title}</strong><ol className="plain-steps"><li>创建训练会话。</li><li>复制训练会话 ID 到浏览器扩展鸭哨。</li><li>在目标网站开始录制完整流程。</li><li>停止录制后回来生成技能模板。</li></ol></div>
          <label>网站名称<input value={trainingForm.siteName} onChange={(e) => setTrainingForm((c) => ({ ...c, siteName: e.target.value }))} /></label>
          <label>Hostname<input value={trainingForm.hostname} onChange={(e) => setTrainingForm((c) => ({ ...c, hostname: e.target.value }))} /></label>
          <label>事项名称<input value={trainingForm.matterName} onChange={(e) => setTrainingForm((c) => ({ ...c, matterName: e.target.value }))} /></label>
          <label>起始 URL<input value={trainingForm.startUrl} onChange={(e) => setTrainingForm((c) => ({ ...c, startUrl: e.target.value }))} /></label>
          <button onClick={() => void createTrainingSession()}>创建训练会话</button>
          <div className="list session-list">{trainingSessions.map((session) => { const stage = getTrainingStage(session); return <div className="item" key={session.id}><div className="row"><strong>{session.siteName}</strong><span className="pill">{stage}</span></div><div className="muted">{session.matterName}</div><div className="row"><div className="code">{session.id}</div><button className="secondary small-btn" onClick={() => void copyTrainingSessionId(session.id)}>复制 ID</button></div><div className="muted">录制事件数：{session.events.length}</div><div className="row"><button className="secondary" onClick={() => void compileTrainingSession(session.id)} disabled={stage !== "录制结束"}>生成技能模板</button><button className="warn" onClick={() => void deleteTrainingSession(session)}>删除</button></div></div>; })}</div>
        </div></div></div>

        <div className="panel module-card"><div className="module-header"><div><span className="module-index">02</span><h2>{trainerModule2.title}</h2><p className="muted">{trainerModule2.description}</p></div></div><div className="module-scroll"><div className="stack">
          <div className="tip-box"><strong>{trainerModule2.analysisCard.title}</strong><p className="muted">{trainerModule2.analysisCard.body}</p></div>
          <div className="tip-box"><strong>{trainerModule2.correctionCard.title}</strong><p className="muted">{trainerModule2.correctionCard.body}</p></div>
          <label>选择 Skill 草稿<select value={selectedSkillId} onChange={(e) => setSelectedSkillId(e.target.value)}>{editingCompiledSessionId ? <option value="">当前炼制结果（未发布）</option> : null}{siteSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
          {editableSkillSpec ? <><div className="row"><span className="pill">{editableSkillSpec.fields.length} 个字段</span><span className="pill">{editableSkillSpec.attachments.length} 个附件字段</span><span className="pill">{editableSkillSpec.steps.length} 个步骤</span><span className="pill">{editableSkillSpec.manualCheckpoints.length} 个人工接管点</span></div><div className="editor-block"><div className="row space-between"><strong>Skill 校正区</strong><button className="secondary" onClick={addEditableField}>新增字段</button></div><div className="field-editor-list">{editableSkillSpec.fields.map((field, index) => <div className="field-editor-item" key={`${field.fieldKey}-${index}`}><div className="row"><strong>{field.label}</strong>{field.valueType === "file" ? <span className="pill">附件上传字段</span> : null}</div><label>字段名称<input value={field.label} onChange={(e) => updateEditableField(index, { label: e.target.value })} /></label><label>字段标识<input value={field.fieldKey} onChange={(e) => updateEditableField(index, { fieldKey: e.target.value })} /></label><label>字段类型<select value={field.valueType} onChange={(e) => updateEditableField(index, { valueType: e.target.value })}><option value="text">文本</option><option value="textarea">长文本</option><option value="number">数字</option><option value="date">日期</option><option value="mobile">手机号</option><option value="email">邮箱</option><option value="id_number">身份证号</option><option value="file">文件上传</option></select></label><label>资料识别提示词<input value={listToLines((editableSkillSpec.intake.fieldRules.find((rule) => rule.fieldKey === field.fieldKey)?.hints) || [field.label])} onChange={(e) => setEditableSpec((current) => { if (!current) return current; const next = normalizeSpecAttachments(current); next.intake.fieldRules = ensureFieldRules(next.fields, next.intake.fieldRules).map((rule) => rule.fieldKey === field.fieldKey ? { ...rule, hints: linesToList(e.target.value) } : rule); return next; })} /></label><label className="checkbox-row"><input type="checkbox" checked={field.required} onChange={(e) => updateEditableField(index, { required: e.target.checked })} />是否必填</label>{field.valueType === "file" ? <div className="muted">该字段会同步出现在附件清单中，放鸭员后续可直接上传文件并让执行引擎自动带上。</div> : null}<button className="warn small-btn" onClick={() => removeEditableField(index)}>删除字段</button></div>)}</div></div>{editableSkillSpec.attachments.length ? <div className="tip-box"><strong>附件清单</strong><div className="list">{editableSkillSpec.attachments.map((attachment) => <div className="item" key={attachment.attachmentKey}><div className="row"><strong>{attachment.label}</strong><span className="pill">{attachment.required ? "必传附件" : "可选附件"}</span></div><div className="code">{attachment.attachmentKey}</div><div className="muted">{attachment.notes || "执行时会把模块 3 上传的文件自动映射到该附件位。"}</div></div>)}</div></div> : null}<div className="editor-block"><strong>面向放鸭员的使用指引</strong><label>系统自动说明<textarea rows={4} value={editableOperatorOverview} readOnly /></label><label>备注<textarea rows={4} placeholder="可选。可补充资料别名、常见文档写法、人工核对提醒等内容。" value={editableSkillSpec.guide.operatorNotes || ""} onChange={(e) => setEditableSpec((current) => current ? { ...normalizeSpecAttachments(current), guide: { ...normalizeSpecAttachments(current).guide, operatorNotes: e.target.value } } : current)} /></label></div><div className="row"><button onClick={() => void saveSkillCorrections()}>{selectedSkillId ? "保存 Skill 校正" : "发布 Skill"}</button><button className="secondary" onClick={() => setEditableSpec(selectedSkill ? normalizeSpecAttachments(cloneSpec(selectedSkill.specJson)!) : editableSkillSpec)}>还原当前编辑</button></div><pre className="spec-preview compact-preview">{JSON.stringify(editableSkillSpec, null, 2)}</pre></> : <div className="muted">请先在录鸭棚生成技能模板，或在这里选择一个已发布 Skill 继续校正。</div>}
        </div></div></div>

        <div className="panel module-card"><div className="module-header"><div><span className="module-index">03</span><h2>{operatorModule3.title}</h2><p className="muted">{operatorModule3.description}</p></div></div><div className="module-scroll"><div className="stack">
          <div className="tip-box"><strong>{operatorModule3.invokeCard.title}</strong><p className="muted">{operatorModule3.invokeCard.body}</p></div>
          <div className="tip-box"><strong>{operatorModule3.refillCard.title}</strong><p className="muted">{operatorModule3.refillCard.body}</p></div>
          <label>选择 Skill<select value={selectedIntakeSkillId} onChange={(e) => setSelectedIntakeSkillId(e.target.value)}><option value="">请选择 Skill</option>{siteSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
          {operatorGuide ? <div className="summary-card"><strong>Skill 指引</strong><div>{operatorGuide.overview}</div><div className="muted">目标网站：{operatorGuide.siteLabel}</div><div className="muted">需补字段：{currentSkillSpec?.fields.length || 0} 个，其中必填 {operatorGuide.requiredFieldCount} 个；附件字段 {operatorGuide.attachmentFieldCount} 个</div><div className="tip-box"><strong>驯鸭师备注</strong><p className="muted">{operatorGuide.notes || "暂无额外备注，可直接按字段名称和附件名称准备资料。"}</p></div>{operatorGuide.recommendedUploads.length ? <div className="muted">推荐先上传：{operatorGuide.recommendedUploads.join("、")}</div> : null}</div> : null}
          <label className="inline-file upload-trigger"><span className="pseudo-button secondary">{selectedIntakeSkillId ? (getReferenceDocumentUploads(selectedProfile).length ? "重新上传资料文档并替换回填" : "上传资料文档并自动回填") : "先选择 Skill 再上传资料文档"}</span><input type="file" disabled={!selectedIntakeSkillId} onChange={(event) => { void uploadReferenceDocuments(event.target.files); event.currentTarget.value = ""; }} /></label>
          <div className={`tip-box upload-status upload-status-${referenceDocumentStatus.tone}`}><div className="row"><strong>{referenceDocumentStatus.title}</strong>{referenceDocumentStatus.fileName ? <span className="pill">当前文档：{referenceDocumentStatus.fileName}</span> : null}</div><p className="muted">{referenceDocumentStatus.detail}</p>{referenceDocumentStatus.fileName ? <div className="muted">解析结果：{referenceDocumentStatus.extractedFieldCount ? `成功回填 ${referenceDocumentStatus.extractedFieldCount} 个字段` : "暂未识别出可直接回填的字段"}</div> : null}</div>
          {currentSkillSpec?.fields.length ? <div className="field-form-grid">{currentSkillSpec.fields.filter((field) => field.valueType !== "file").map((field) => <label key={field.fieldKey}>{field.label}{field.required ? "（必填）" : ""}<input value={fieldInputs[field.fieldKey] || ""} placeholder={`请输入${field.label}`} onChange={(e) => setFieldInputs((current) => ({ ...current, [field.fieldKey]: e.target.value }))} /></label>)}</div> : <div className="muted">请先选择一个 Skill。</div>}
          {currentSkillSpec?.attachments.length ? <div className="editor-block"><div className="row space-between"><strong>附件上传区</strong><span className="pill">{currentSkillSpec.attachments.length} 个附件字段</span></div><div className="list">{currentSkillSpec.attachments.map((attachment) => { const uploads = getAttachmentUploads(selectedProfile, attachment.attachmentKey); const latestUpload = uploads[0] || null; return <div className="field-editor-item" key={attachment.attachmentKey}><div className="row"><strong>{attachment.label}</strong><span className="pill">{attachment.required ? "必传附件" : "可选附件"}</span>{latestUpload ? <span className="pill">已录入</span> : null}</div><div className="muted">{attachment.notes || "请上传与该附件字段对应的本地文件。"}</div><label className="inline-file upload-trigger"><span className="pseudo-button secondary">{activeIntakeSessionId ? (latestUpload ? "重新选择并替换文件" : "点击选择并上传附件") : "先新增资料模板再上传"}</span><input type="file" disabled={!selectedIntakeSkillId} onChange={(event) => { const file = event.target.files?.[0]; if (file) { void uploadAttachmentFile(attachment.attachmentKey, file); } event.currentTarget.value = ""; }} /></label>{latestUpload ? <div className="list"><div className="item" key={latestUpload.id}><div className="row"><strong>{latestUpload.originalName}</strong><span className="pill">已上传</span></div><div className="muted">文件大小：{Math.round(latestUpload.size / 1024)} KB</div>{latestUpload.extractedText ? <div className="muted">抽取预览：{latestUpload.extractedText.slice(0, 80)}</div> : null}</div></div> : <div className="muted">当前资料模板还没有上传这个附件。</div>}</div>; })}</div></div> : null}
          <div className="row"><button onClick={() => void saveProfileTemplate()} disabled={!selectedProfileId || !selectedIntakeSkillId || !(currentSkillSpec?.fields.length)}>保存资料模板</button><button className="secondary" onClick={() => void createProfileTemplate()} disabled={!selectedIntakeSkillId || !(currentSkillSpec?.fields.length)}>唤起资料模板</button></div>
          <div className="list profile-list">{savedProfiles.map((profile) => <div className={`item selectable-item ${selectedProfileId === profile.id ? "selected-item" : ""}`} key={profile.id} onClick={() => { setSelectedProfileId(profile.id); setActiveIntakeSessionId(profile.id); }}><div className="row"><strong>{profile.applicantName || "资料模板"}</strong><span className="pill">{translateStatus(profile.drafts?.[0]?.status || "OPEN")}</span></div><div className="code">{profile.id}</div><div className="muted">已录入字段：{countFilledProfileFields(currentSkillSpec, profile)} / {(currentSkillSpec?.fields || []).length}</div><div className="muted">已上传文件：{profile.uploads?.length || 0}</div><div className="row"><button className="warn small-btn" onClick={(event) => { event.stopPropagation(); void deleteProfileTemplate(profile); }}>删除资料模板</button></div></div>)}</div>
        </div></div></div>

        <div className="panel module-card"><div className="module-header"><div><span className="module-index">04</span><h2>{operatorModule4.title}</h2><p className="muted">{operatorModule4.description}</p></div></div><div className="module-scroll"><div className="stack">
          <div className="tip-box"><strong>{operatorModule4.executeCard.title}</strong><p className="muted">{operatorModule4.executeCard.body}</p></div>
          <div className="tip-box"><strong>{operatorModule4.clearCard.title}</strong><p className="muted">{operatorModule4.clearCard.body}</p></div>
          <div className="summary-card"><div><strong>当前 Skill：</strong>{selectedIntakeSkill?.name || "未选择"}</div><div><strong>当前资料模板：</strong>{selectedProfile?.applicantName || selectedProfile?.id || "未选择"}</div><div><strong>安全规则：</strong>登录、验证码、短信、CA/UKey、法律确认、最终提交都会暂停等待人工接管。</div></div>
          <div className="row"><button onClick={() => void startAutofill()} disabled={!selectedIntakeSkillId || !selectedProfileId}>开始放鸭</button><button className="warn" onClick={() => void clearExecutionHistory()} disabled={!runs.length}>清空队列</button></div>
          <div className="tip-box"><strong>执行顺序</strong><ol className="plain-steps"><li>读取当前选中的 Skill。</li><li>读取当前选中的资料模板。</li><li>自动生成草稿并进入确认流程。</li><li>创建浏览器自动执行任务。</li><li>遇到高风险节点暂停，等待人工接管。</li></ol></div>
          <div className="muted">{executionSummary}</div>
          <div className="list run-list">{runs.map((run) => <div className="item" key={run.id}><div className="row"><strong>{run.id}</strong><span className="pill">{translateStatus(run.status)}</span></div><div className="muted">关联草稿：{run.draftId}</div>{run.errorMessage ? <div className="muted">提示：{formatExecutionError(run.errorMessage)}</div> : null}</div>)}</div>
        </div></div></div>
      </section>
    </main>
  );
}
