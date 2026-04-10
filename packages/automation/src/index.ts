export { executeSiteSkill } from "@tianya-skill/playwright-runner";

export interface QueuePoller {
  start(): void;
  stop(): void;
}

export function createIntervalPoller(run: () => Promise<void>, intervalMs: number): QueuePoller {
  let timer: NodeJS.Timeout | null = null;
  let busy = false;

  return {
    start() {
      if (timer) return;
      timer = setInterval(async () => {
        if (busy) return;
        busy = true;
        try {
          await run();
        } finally {
          busy = false;
        }
      }, intervalMs);
    },
    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }
  };
}
