export default function DemoSitePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(180deg, #fff7f5 0%, #fff 220px, #f8f8f8 220px, #f8f8f8 100%)",
        color: "#2b2b2b"
      }}>
      <section
        style={{
          background: "linear-gradient(90deg, #9d1016 0%, #c21f26 42%, #df3138 100%)",
          color: "#fff",
          boxShadow: "0 10px 28px rgba(157, 16, 22, 0.18)"
        }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "18px 24px 22px"
          }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 14,
              opacity: 0.92,
              marginBottom: 14
            }}>
            <span>国家政务服务事项模拟站</span>
            <span>统一受理 · 在线申报 · 可追溯留痕</span>
          </div>
          <h1
            style={{
              margin: 0,
              fontSize: 34,
              letterSpacing: "0.04em",
              fontWeight: 700
            }}>
            示例电子税务局
          </h1>
          <p
            style={{
              margin: "10px 0 0",
              maxWidth: 760,
              lineHeight: 1.75,
              fontSize: 15,
              color: "rgba(255,255,255,0.92)"
            }}>
            本页面用于演示“纳税证明申请”事项的在线填报流程，包含信息录入、附件上传与人工确认节点。
            该示例站点仅用于本地训练与自动化回放验证，不会执行真实政务提交。
          </p>
        </div>
      </section>

      <section style={{ borderBottom: "1px solid #ecd5d6", background: "#fff" }}>
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "0 24px"
          }}>
          <div
            style={{
              display: "flex",
              gap: 28,
              alignItems: "center",
              minHeight: 54,
              color: "#8b1e24",
              fontSize: 15,
              fontWeight: 600
            }}>
            <span>首页</span>
            <span>办事指南</span>
            <span>在线填报</span>
            <span>材料规范</span>
            <span>常见问题</span>
          </div>
        </div>
      </section>

      <section
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          padding: "28px 24px 64px"
        }}>
        <div
          style={{
            display: "grid",
            gap: 18,
            marginBottom: 18
          }}>
          <div style={{ color: "#7a7a7a", fontSize: 14 }}>
            当前位置：首页 / 在线填报 / 纳税证明申请
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr) 280px",
              gap: 18,
              alignItems: "stretch"
            }}>
            <div
              style={{
                background: "#fff",
                border: "1px solid #eadede",
                borderRadius: 18,
                padding: 22,
                boxShadow: "0 8px 24px rgba(99, 32, 37, 0.06)"
              }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  marginBottom: 14
                }}>
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 28,
                      color: "#8f1319"
                    }}>
                    纳税证明申请
                  </h2>
                  <p style={{ margin: "10px 0 0", color: "#6e6e6e", lineHeight: 1.7 }}>
                    请如实填写申请人基本信息，并按要求上传身份证扫描件。提交前请仔细核对，最终声明与确认环节需人工完成。
                  </p>
                </div>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "8px 12px",
                    borderRadius: 999,
                    background: "#fff1f1",
                    border: "1px solid #f0c7ca",
                    color: "#9d1016",
                    fontSize: 13,
                    fontWeight: 700,
                    whiteSpace: "nowrap"
                  }}>
                  在线办理
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: 12
                }}>
                {[
                  ["办理时限", "即时受理"],
                  ["办理对象", "自然人"],
                  ["结果形式", "电子证明"]
                ].map(([label, value]) => (
                  <div
                    key={label}
                    style={{
                      padding: "14px 16px",
                      borderRadius: 14,
                      background: "#fff8f8",
                      border: "1px solid #f1dfdf"
                    }}>
                    <div style={{ fontSize: 13, color: "#8a8a8a", marginBottom: 8 }}>{label}</div>
                    <strong style={{ color: "#7f1117", fontSize: 16 }}>{value}</strong>
                  </div>
                ))}
              </div>
            </div>

            <aside
              style={{
                background: "#fff",
                border: "1px solid #eadede",
                borderRadius: 18,
                padding: 18,
                boxShadow: "0 8px 24px rgba(99, 32, 37, 0.06)"
              }}>
              <h3 style={{ margin: 0, color: "#8f1319", fontSize: 18 }}>办理提醒</h3>
              <ul
                style={{
                  margin: "14px 0 0",
                  paddingLeft: 18,
                  color: "#676767",
                  lineHeight: 1.8
                }}>
                <li>请使用真实身份信息申报。</li>
                <li>附件建议上传清晰扫描件或照片。</li>
                <li>最终声明、登录、验证码等环节需人工处理。</li>
              </ul>
            </aside>
          </div>
        </div>

        <form
          style={{
            display: "grid",
            gap: 22,
            background: "#fff",
            border: "1px solid #eadede",
            borderRadius: 22,
            padding: 28,
            boxShadow: "0 18px 38px rgba(99, 32, 37, 0.08)"
          }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              paddingBottom: 18,
              borderBottom: "1px solid #f0e1e2"
            }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 24, color: "#7f1117" }}>在线申报表单</h3>
              <p style={{ margin: "8px 0 0", color: "#7a7a7a" }}>
                以下字段用于模拟真实政务网站填报流程，请保持信息完整准确。
              </p>
            </div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                color: "#9d1016",
                fontSize: 13,
                fontWeight: 700
              }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: "#d12d35"
                }}
              />
              必填项请完整填写
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 18
            }}>
            <label style={{ display: "grid", gap: 8 }}>
              <span style={{ color: "#4f4f4f", fontWeight: 600 }}>
                申请人姓名 <span style={{ color: "#cf2028" }}>*</span>
              </span>
              <input
                id="applicantName"
                name="applicantName"
                placeholder="请输入申请人姓名"
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "1px solid #d9c6c8",
                  background: "#fff",
                  color: "#1f1f1f"
                }}
              />
            </label>

            <label style={{ display: "grid", gap: 8 }}>
              <span style={{ color: "#4f4f4f", fontWeight: 600 }}>
                身份证号 <span style={{ color: "#cf2028" }}>*</span>
              </span>
              <input
                id="idNumber"
                name="idNumber"
                placeholder="请输入 18 位身份证号码"
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "1px solid #d9c6c8",
                  background: "#fff",
                  color: "#1f1f1f"
                }}
              />
            </label>
          </div>

          <label style={{ display: "grid", gap: 10 }}>
            <span style={{ color: "#4f4f4f", fontWeight: 600 }}>
              身份证扫描件 <span style={{ color: "#cf2028" }}>*</span>
            </span>
            <div
              style={{
                display: "grid",
                gap: 10,
                padding: 18,
                borderRadius: 16,
                border: "1px dashed #d06269",
                background: "#fff8f8"
              }}>
              <input type="file" name="idCardScan" />
              <span style={{ color: "#8a6e70", fontSize: 14 }}>
                支持 jpg、png、pdf 等格式，文件需清晰可辨识。
              </span>
            </div>
          </label>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
              paddingTop: 4
            }}>
            <button
              type="button"
              style={{
                minWidth: 220,
                minHeight: 48,
                border: 0,
                borderRadius: 999,
                background: "linear-gradient(90deg, #9d1016 0%, #c72027 100%)",
                color: "#fff",
                fontSize: 16,
                fontWeight: 700,
                boxShadow: "0 12px 26px rgba(157, 16, 22, 0.22)",
                cursor: "pointer"
              }}>
              保存并进入确认页
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
