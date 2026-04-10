import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(__dirname, "../../../prisma/.env") });

import { prisma } from "./lib/prisma";
import exampleSpec from "../../../examples/site-skills/example-tax-cert.json";

async function main() {
  const existing = await prisma.siteSkill.findFirst({
    where: { name: "示例政务事项：纳税证明申请" }
  });

  if (!existing) {
    await prisma.siteSkill.create({
      data: {
        name: "示例政务事项：纳税证明申请",
        specJson: exampleSpec as any
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
