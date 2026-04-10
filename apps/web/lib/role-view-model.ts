export type AppRole = "trainer" | "operator";

export function getVisibleModules(role: AppRole) {
  return role === "trainer" ? ["录鸭棚", "炼技炉"] : ["喂料仓", "放鸭场"];
}

export function getRoleSummary(role: AppRole) {
  return role === "trainer"
    ? {
        title: "驯鸭师",
        subtitle: "训练网站流程，炼成可复用 Skill",
        modules: getVisibleModules(role)
      }
    : {
        title: "放鸭员",
        subtitle: "选择 Skill，喂入资料，自动放鸭执行",
        modules: getVisibleModules(role)
      };
}
