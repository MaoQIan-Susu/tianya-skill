"use client";

import { useMemo, useState } from "react";
import type { AppRole } from "../lib/role-view-model";
import { getRoleSummary } from "../lib/role-view-model";
import { RoleSwitcher } from "./role-switcher";
import { TrainerWorkbench } from "./trainer-workbench";
import { OperatorWorkbench } from "./operator-workbench";

const shellStats = [
  { label: "插件", value: "鸭哨录制" },
  { label: "模式", value: "Skill 生产 / 消费" },
  { label: "体验", value: "自动回填 + 放鸭执行" }
];

const whistleSetupSteps = [
  "打开 Edge，访问 edge://extensions/ 并开启开发人员模式。",
  "点击“加载解压缩的扩展”，选择鸭哨构建目录。",
  "固定鸭哨到浏览器工具栏，复制训练会话 ID 后开始录制。"
];

export function TianyaShell() {
  const [activeRole, setActiveRole] = useState<AppRole>("trainer");
  const summary = getRoleSummary(activeRole);
  const roleLead = useMemo(
    () =>
      activeRole === "trainer"
        ? "把一次网站填报流程，炼成一份可复用的网站 Skill。"
        : "选择已发布 Skill，喂入资料文档，把重复操作交给放鸭场。",
    [activeRole]
  );

  return (
    <main className="tianya-app-shell">
      <section className="tianya-stage">
        <div className="brand-stage">
          <div className="brand-poster">
            <div className="poster-ornament poster-ornament-left" />
            <div className="poster-ornament poster-ornament-right" />

            <div className="brand-topbar">
              <div className="brand-mark" aria-label="填鸭Skill 品牌标识">
                <span className="brand-mark-word">填鸭Skill</span>
                <span className="brand-mark-tag">把网站流程，蒸馏成可复用的 skill！</span>
              </div>
            </div>

            <div className="brand-layout">
              <div className="brand-main">
                <h1>把网站流程，蒸馏成可复用的 skill！</h1>
                <p className="brand-lead">
                  面向驯鸭师与放鸭员的轻量工作台。录网站、炼 Skill、喂资料、放自动化，一条链路在同一处完成。
                </p>

                <div className="brand-chip-row">
                  <span className="hero-chip">录鸭棚</span>
                  <span className="hero-chip">炼技炉</span>
                  <span className="hero-chip">喂料仓</span>
                  <span className="hero-chip">放鸭场</span>
                </div>

                <div className="brand-role-strip">
                  <div className="brand-role-copy">
                    <span className="brand-note-label">当前角色</span>
                    <strong>{summary.title}</strong>
                    <p>{summary.subtitle}</p>
                  </div>
                  <RoleSwitcher activeRole={activeRole} onChange={setActiveRole} />
                </div>

                <div className="whistle-guide-card">
                  <div className="whistle-guide-copy">
                    <span className="rail-eyebrow">鸭哨接入说明</span>
                    <strong>三步装好鸭哨，再开始录鸭棚</strong>
                    <p>把浏览器插件接上后，驯鸭师就能在真实网站里录制流程。当前本地体验建议使用 Edge。</p>
                  </div>

                  <div className="whistle-guide-art" aria-hidden="true">
                    <div className="whistle-badge">鸭哨</div>
                    <div className="whistle-flow">
                      <span>Edge</span>
                      <i />
                      <span>加载扩展</span>
                      <i />
                      <span>开始录制</span>
                    </div>
                  </div>

                  <ol className="whistle-steps">
                    {whistleSetupSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>

                  <div className="whistle-paths">
                    <div className="path-block">
                      <span>当前本地绑定路径</span>
                      <code>apps/extension/build/chrome-mv3-prod</code>
                    </div>
                    <div className="path-block">
                      <span>仓库相对路径</span>
                      <code>apps/extension/build/chrome-mv3-prod</code>
                    </div>
                  </div>
                </div>
              </div>

              <aside className="brand-sidebar">
                <div className="rail-card rail-card-highlight">
                  <span className="rail-eyebrow">现在适合你做什么</span>
                  <strong>{summary.title}</strong>
                  <p>{roleLead}</p>
                  <div className="rail-pill-row">
                    {summary.modules.map((module) => (
                      <span key={module} className="pill soft-pill">
                        {module}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rail-card rail-card-grid">
                  {shellStats.map((item) => (
                    <div key={item.label} className="stat-tile">
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>

                <div className="rail-card rail-card-soft">
                  <span className="rail-eyebrow">推荐节奏</span>
                  <ol className="shell-steps">
                    <li>驯鸭师接入鸭哨并录制一次完整网站流程。</li>
                    <li>在炼技炉校正结构、补齐规则并发布 Skill。</li>
                    <li>放鸭员选择 Skill、上传资料文档并回填模板。</li>
                    <li>确认无误后进入放鸭场，发起自动执行。</li>
                  </ol>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <section className="workbench-stage">
          {activeRole === "trainer" ? <TrainerWorkbench /> : <OperatorWorkbench />}
        </section>
      </section>
    </main>
  );
}
