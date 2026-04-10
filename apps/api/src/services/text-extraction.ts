import mammoth from "mammoth";
import pdf from "pdf-parse";

export async function extractTextFromFile(buffer: Buffer, mimeType: string, originalName: string) {
  const lowerName = originalName.toLowerCase();

  if (mimeType.includes("pdf") || lowerName.endsWith(".pdf")) {
    const result = await pdf(buffer);
    return { text: result.text.trim(), status: "completed" as const };
  }

  if (
    mimeType.includes("word") ||
    lowerName.endsWith(".docx") ||
    lowerName.endsWith(".doc")
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value.trim(), status: "completed" as const };
  }

  if (mimeType.startsWith("text/") || lowerName.endsWith(".txt") || lowerName.endsWith(".json")) {
    return { text: buffer.toString("utf8"), status: "completed" as const };
  }

  return { text: "", status: "manual_review" as const };
}
