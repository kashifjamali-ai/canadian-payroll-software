import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return jsonError("Not found", 404);
  }

  const messages = await prisma.devEmailMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      toEmail: true,
      subject: true,
      createdAt: true,
      actionUrl: true,
    },
  });

  return jsonOk({ messages });
}
