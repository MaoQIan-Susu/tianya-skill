"use client";

import { Dashboard } from "./dashboard";

export function OperatorWorkbench() {
  return (
    <div className="role-workbench operator-workbench">
      <Dashboard />
      <style jsx>{`
        .role-workbench :global(.hero.console-hero) {
          display: none;
        }

        .role-workbench :global(.workspace-grid > :nth-child(1)),
        .role-workbench :global(.workspace-grid > :nth-child(2)) {
          display: none;
        }
      `}</style>
    </div>
  );
}
