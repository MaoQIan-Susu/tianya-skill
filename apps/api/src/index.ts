import express from "express";
import cors from "cors";
import { ZodError } from "zod";
import { storage } from "./lib/storage";
import { env } from "./lib/env";
import { trainingRouter } from "./routes/training";
import { siteSkillsRouter } from "./routes/site-skills";
import { intakeRouter } from "./routes/intake";
import { executionsRouter } from "./routes/executions";
import { executionPoller } from "./services/execution-worker";

async function main() {
  await storage.ensureReady();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));
  app.use("/artifacts", express.static(env.storageRoot));

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/training", trainingRouter);
  app.use("/api/site-skills", siteSkillsRouter);
  app.use("/api/intake", intakeRouter);
  app.use("/api/executions", executionsRouter);

  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(error);
    if (error instanceof ZodError) {
      res.status(400).json({
        message: "Validation failed",
        issues: error.flatten()
      });
      return;
    }
    res.status(500).json({
      message: error instanceof Error ? error.message : "Unexpected server error"
    });
  });

  app.listen(env.apiPort, () => {
    console.log(`API listening on http://localhost:${env.apiPort}`);
  });

  executionPoller.start();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
