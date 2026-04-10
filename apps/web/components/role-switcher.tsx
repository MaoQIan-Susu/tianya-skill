"use client";

import type { AppRole } from "../lib/role-view-model";
import { getRoleSummary } from "../lib/role-view-model";

export function RoleSwitcher(props: {
  activeRole: AppRole;
  onChange: (role: AppRole) => void;
}) {
  const roles = [
    { key: "trainer" as const, summary: getRoleSummary("trainer") },
    { key: "operator" as const, summary: getRoleSummary("operator") }
  ];

  return (
    <div className="role-switcher-shell" aria-label="角色切换">
      <span className="role-switcher-label">身份切换</span>
      <div className="role-tabs">
        {roles.map(({ key, summary }) => {
          const isActive = props.activeRole === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => props.onChange(key)}
              className={`role-tab ${isActive ? "role-tab-active" : ""}`}
              aria-pressed={isActive}
            >
              <span className="role-tab-state">{isActive ? "当前角色" : "点击切换"}</span>
              <span className="role-tab-title">{summary.title}</span>
              <span className="role-tab-subtitle">{summary.subtitle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
