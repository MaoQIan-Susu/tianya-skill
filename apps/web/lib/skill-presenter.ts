export const dashboardCopy = {
  statusMessage:
    "欢迎来到填鸭Skill。驯鸭师负责录制并炼成 Skill，放鸭员负责喂入资料并发起自动执行。",
  metrics: ["训练会话", "已发布 Skill", "资料模板", "最近任务"] as const,
  trainer: {
    module1: {
      title: "录鸭棚",
      description:
        "配置鸭哨并录制目标网站的完整填报流程，把真实操作转成待炼制的原始素材。",
      setupCard: {
        title: "鸭哨接入",
        body:
          "安装、登录并连接浏览器扩展鸭哨。创建训练会话后，复制会话 ID 到扩展中即可开始录制。"
      },
      recordingCard: {
        title: "流程录制",
        body:
          "进入目标网站，完整演示一次从打开页面到提交前的操作路径。录制结束后，再回到工作台生成技能模板。"
      }
    },
    module2: {
      title: "炼技炉",
      description:
        "解析录制动作、校正字段结构，并把可复用的网站能力发布为 Skill。",
      analysisCard: {
        title: "动作解析",
        body:
          "系统会把录制得到的页面操作、字段逻辑、附件位和风险节点拆解成结构化 Skill 草稿。"
      },
      correctionCard: {
        title: "Skill 校正",
        body:
          "对字段、附件和资料识别提示词进行人工修正，补充备注后再发布给放鸭员使用。"
      }
    }
  },
  operator: {
    module3: {
      title: "喂料仓",
      description:
        "选择已发布 Skill，自动唤起资料模板骨架，并完成文档回填与资料确认。",
      invokeCard: {
        title: "模板唤起",
        body:
          "先选择一个已发布 Skill，系统会自动解析出当前网站需要补充的资料字段和附件清单。"
      },
      refillCard: {
        title: "资料回填",
        body:
          "支持手动输入，也支持上传资料文档自动识别并回填字段；确认后保存为资料模板。"
      }
    },
    module4: {
      title: "放鸭场",
      description:
        "基于已确认的 Skill 与资料模板发起自动执行，并在必要时把任务清空回到初始状态。",
      executeCard: {
        title: "开始放鸭",
        body:
          "调用已确认的 Skill 与资料模板，驱动执行引擎自动完成网站填报操作。"
      },
      clearCard: {
        title: "清空队列",
        body:
          "清除当前待执行任务与临时排队信息，让执行区回到可重新发起的状态。"
      }
    }
  }
};

type OperatorGuideField = {
  fieldKey?: string;
  label?: string;
  required?: boolean;
  valueType?: string;
};

type OperatorGuideAttachment = {
  attachmentKey?: string;
  label?: string;
  required?: boolean;
};

type OperatorGuideInput = {
  site?: {
    siteName?: string;
    matterName?: string;
  };
  fields?: OperatorGuideField[];
  attachments?: OperatorGuideAttachment[];
  intake?: {
    documentPrompts?: string[];
  };
  guide?: {
    operatorNotes?: string;
    summary?: string;
    preparationChecklist?: string[];
    operatorTips?: string[];
    manualReviewNotes?: string[];
  };
};

export type OperatorGuideView = {
  overview: string;
  notes: string;
  siteLabel: string;
  requiredFieldCount: number;
  attachmentFieldCount: number;
  fieldLabels: string[];
  attachmentLabels: string[];
  recommendedUploads: string[];
};

function joinLabels(values: string[]) {
  if (!values.length) return "无";
  return values.join("、");
}

function normalizeNotes(guide?: OperatorGuideInput["guide"]) {
  if (!guide) return "";
  if (guide.operatorNotes?.trim()) return guide.operatorNotes.trim();

  const legacyBlocks = [
    guide.summary?.trim(),
    ...(guide.preparationChecklist || []).map((item) => item.trim()).filter(Boolean),
    ...(guide.operatorTips || []).map((item) => item.trim()).filter(Boolean),
    ...(guide.manualReviewNotes || []).map((item) => item.trim()).filter(Boolean)
  ].filter(Boolean);

  return legacyBlocks.join("\n");
}

export function buildOperatorOverview(spec: OperatorGuideInput) {
  const fields = (spec.fields || []).filter((field) => field.valueType !== "file");
  const attachments = spec.attachments || [];
  const requiredFieldCount = fields.filter((field) => field.required).length;
  const fieldLabels = fields.map((field) => field.label || field.fieldKey || "未命名字段");
  const attachmentLabels = attachments.map(
    (attachment) => attachment.label || attachment.attachmentKey || "未命名附件"
  );

  const parts = [
    `当前 Skill 已解析 ${fields.length} 个资料字段，其中必填 ${requiredFieldCount} 个。`,
    `字段名称：${joinLabels(fieldLabels)}。`,
    attachments.length
      ? `另有 ${attachments.length} 个附件字段：${joinLabels(attachmentLabels)}。`
      : "当前没有附件字段。"
  ];

  return parts.join(" ");
}

export function presentOperatorGuide(spec: OperatorGuideInput): OperatorGuideView {
  const siteName = spec.site?.siteName || "未命名站点";
  const matterName = spec.site?.matterName || "未命名事项";
  const fields = (spec.fields || []).filter((field) => field.valueType !== "file");
  const attachments = spec.attachments || [];

  return {
    overview: buildOperatorOverview(spec),
    notes: normalizeNotes(spec.guide),
    siteLabel: `${siteName} / ${matterName}`,
    requiredFieldCount: fields.filter((field) => field.required).length,
    attachmentFieldCount: attachments.length,
    fieldLabels: fields.map((field) => field.label || field.fieldKey || "未命名字段"),
    attachmentLabels: attachments.map(
      (attachment) => attachment.label || attachment.attachmentKey || "未命名附件"
    ),
    recommendedUploads:
      spec.intake?.documentPrompts?.filter(Boolean).length
        ? spec.intake.documentPrompts.filter(Boolean)
        : attachments.map(
            (attachment) => attachment.label || attachment.attachmentKey || "未命名附件"
          )
  };
}
