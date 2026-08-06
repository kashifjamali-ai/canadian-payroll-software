import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  if (process.env.NODE_ENV !== "development") {
    return jsonError("Not found", 404);
  }

  const { id } = await params;
  const message = await prisma.devEmailMessage.findUnique({ where: { id } });
  if (!message) {
    return jsonError("Not found", 404);
  }

  return jsonOk({ message });
}
