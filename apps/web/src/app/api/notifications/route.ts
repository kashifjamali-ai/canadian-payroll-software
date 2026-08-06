import { z } from "zod";
import { requireCsrf, requireApiUser } from "@/lib/api-guard";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error, session } = await requireApiUser();
  if (error) return error;

  const notifications = await prisma.notification.findMany({
    where: { userId: session!.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return jsonOk({
    notifications: notifications.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      href: n.href,
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    })),
    unreadCount: notifications.filter((n) => !n.readAt).length,
  });
}

const markSchema = z.object({
  ids: z.array(z.string()).optional(),
  all: z.boolean().optional(),
});

export async function POST(request: Request) {
  const csrfError = await requireCsrf(request);
  if (csrfError) return csrfError;

  const { error, session } = await requireApiUser();
  if (error) return error;

  const body = await request.json().catch(() => null);
  const parsed = markSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request.");
  }

  const now = new Date();
  if (parsed.data.all) {
    await prisma.notification.updateMany({
      where: { userId: session!.user.id, readAt: null },
      data: { readAt: now },
    });
  } else if (parsed.data.ids?.length) {
    await prisma.notification.updateMany({
      where: {
        userId: session!.user.id,
        id: { in: parsed.data.ids },
      },
      data: { readAt: now },
    });
  }

  return jsonOk({ ok: true });
}
