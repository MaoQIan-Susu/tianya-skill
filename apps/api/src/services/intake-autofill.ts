type FieldLike = {
  fieldKey: string;
  label: string;
  valueType?: string;
};

type FieldRuleLike = {
  fieldKey: string;
  hints: string[];
};

type SkillLike = {
  fields: FieldLike[];
  intake?: {
    fieldRules?: FieldRuleLike[];
  };
  guide?: {
    operatorNotes?: string;
  };
};

type IntakeAnswerLike = {
  fieldKey: string;
  value?: string;
  source: "user_input" | "file_extraction" | "manual_override";
  confidence: number;
};

function escapeRegExp(input: string) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dedupe(values: string[]) {
  return Array.from(
    new Set(
      values
        .map((value) => value.trim())
        .filter(Boolean)
    )
  );
}

function normalizeToken(input: string) {
  return input
    .replace(/^(这个|该|此)(字段)?/u, "")
    .replace(/(字段|内容|信息)$/u, "")
    .trim()
    .toLowerCase();
}

function splitAliasCandidates(input: string) {
  return dedupe(
    input
      .split(/[、,，;；|/]/u)
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function buildFieldIdentifierMap(skill: SkillLike) {
  return new Map(
    skill.fields.map((field) => [
      field.fieldKey,
      dedupe([field.fieldKey, field.label].map((value) => normalizeToken(value)))
    ])
  );
}

function resolveFieldKey(input: string, fieldLookup: Map<string, string[]>) {
  const normalized = normalizeToken(input);
  if (!normalized) return "";

  const directMatch = Array.from(fieldLookup.entries()).find(([, identifiers]) =>
    identifiers.includes(normalized)
  );
  if (directMatch) return directMatch[0];

  return (
    Array.from(fieldLookup.entries()).find(([, identifiers]) =>
      identifiers.some((identifier) => normalized.includes(identifier) || identifier.includes(normalized))
    )?.[0] || ""
  );
}

function parseOperatorNoteHints(skill: SkillLike) {
  const noteText = skill.guide?.operatorNotes?.trim();
  if (!noteText) {
    return new Map<string, string[]>();
  }

  const fieldLookup = buildFieldIdentifierMap(skill);
  const hintMap = new Map<string, string[]>();
  const clauses = noteText
    .split(/\r?\n|[，,；;。！？]/u)
    .map((clause) => clause.trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const match = clause.match(/(.+?)(?:[:：]|是|为)(.+)/u);
    const left = match?.[1]?.trim();
    const right = match?.[2]?.trim();
    if (!left || !right) continue;

    const leftFieldKey = resolveFieldKey(left, fieldLookup);
    const rightFieldKey = resolveFieldKey(right, fieldLookup);

    if (leftFieldKey) {
      const aliases = splitAliasCandidates(right).filter((item) => normalizeToken(item) !== normalizeToken(left));
      if (aliases.length) {
        hintMap.set(leftFieldKey, dedupe([...(hintMap.get(leftFieldKey) || []), ...aliases]));
      }
    }

    if (rightFieldKey) {
      const aliases = splitAliasCandidates(left).filter((item) => normalizeToken(item) !== normalizeToken(right));
      if (aliases.length) {
        hintMap.set(rightFieldKey, dedupe([...(hintMap.get(rightFieldKey) || []), ...aliases]));
      }
    }
  }

  return hintMap;
}

function extractValueForHints(text: string, hints: string[]) {
  const lines = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

  const sortedHints = dedupe(hints)
    .map((hint) => hint.trim())
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);

  for (const hint of sortedHints) {
    const colonPattern = new RegExp(`(?:^|\\s)${escapeRegExp(hint)}\\s*[:：]\\s*(.+)$`, "iu");
    const verbPattern = new RegExp(`(?:^|\\s)${escapeRegExp(hint)}\\s*(?:是|为)\\s*(.+)$`, "iu");

    for (const line of lines) {
      const colonMatch = line.match(colonPattern);
      if (colonMatch?.[1]) {
        return colonMatch[1].trim();
      }

      const verbMatch = line.match(verbPattern);
      if (verbMatch?.[1]) {
        return verbMatch[1].trim();
      }
    }
  }

  return "";
}

export function deriveSuggestedAnswersFromText(
  skill: SkillLike,
  extractedText: string,
  existingAnswers: IntakeAnswerLike[]
) {
  const current = new Map(existingAnswers.map((answer) => [answer.fieldKey, answer]));
  const nextAnswers: IntakeAnswerLike[] = [];
  const guideHintMap = parseOperatorNoteHints(skill);

  for (const field of skill.fields) {
    if (field.valueType === "file") {
      continue;
    }

    const existing = current.get(field.fieldKey);
    if (existing?.value?.trim()) {
      nextAnswers.push(existing);
      continue;
    }

    const ruleHints =
      skill.intake?.fieldRules?.find((rule) => rule.fieldKey === field.fieldKey)?.hints?.filter(Boolean) || [];
    const guideHints = guideHintMap.get(field.fieldKey) || [];
    const hints = dedupe([field.label, field.fieldKey, ...ruleHints, ...guideHints]);
    const suggestedValue = extractValueForHints(extractedText, hints);

    nextAnswers.push(
      suggestedValue
        ? {
            fieldKey: field.fieldKey,
            value: suggestedValue,
            source: "file_extraction",
            confidence: 0.9
          }
        : existing || {
            fieldKey: field.fieldKey,
            value: "",
            source: "user_input",
            confidence: 1
          }
    );
  }

  return nextAnswers;
}
