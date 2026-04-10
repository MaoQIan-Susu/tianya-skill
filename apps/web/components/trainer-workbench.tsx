"use client";

import { Dashboard } from "./dashboard";

export function TrainerWorkbench() {
  return (
    <div className="role-workbench trainer-workbench">
      <Dashboard />
      <style jsx>{`
        .role-workbench :global(.hero.console-hero) {
          display: none;
        }

        .role-workbench :global(.workspace-grid > :nth-child(3)),
        .role-workbench :global(.workspace-grid > :nth-child(4)) {
          display: none;
        }
      `}</style>
    </div>
  );
}
