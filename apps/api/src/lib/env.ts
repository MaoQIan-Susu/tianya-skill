import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export const env = {
  apiPort: Number(process.env.API_PORT || 4001),
  storageRoot: path.resolve(process.cwd(), process.env.STORAGE_ROOT || "artifacts"),
  queuePollIntervalMs: Number(process.env.QUEUE_POLL_INTERVAL_MS || 5000),
  headless: String(process.env.EXECUTOR_HEADLESS || "false") === "true",
  executorBrowser: String(process.env.EXECUTOR_BROWSER || "auto"),
  executorBrowserPath: process.env.EXECUTOR_BROWSER_PATH?.trim() || ""
};
