import { requireApiUser } from "@/lib/api-guard";
import { jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, session } = await requireApiUser();
  if (error) return error;

  const items = await prisma.loginActivity.findMany({
    where: { userId: session!.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return jsonOk({
    items: items.map((item) => ({
      id: item.id,
      success: item.success,
      ipAddress: item.ipAddress,
      userAgent: item.userAgent,
      createdAt: item.createdAt.toISOString(),
    })),
  });
}
