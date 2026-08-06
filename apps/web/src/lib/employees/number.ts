import { prisma } from "@/lib/prisma";

export async function nextEmployeeNumber(companyId: string): Promise<string> {
  const count = await prisma.employee.count({ where: { companyId } });
  return String(count + 1).padStart(4, "0");
}
