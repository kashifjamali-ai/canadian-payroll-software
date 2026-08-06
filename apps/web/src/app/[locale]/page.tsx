import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

type LocaleHomeProps = {
  params: Promise<{ locale: string }>;
};

export default async function LocaleHomePage({ params }: LocaleHomeProps) {
  const { locale } = await params;
  const session = await getSessionFromCookies();

  if (!session) {
    redirect(`/${locale}/login`);
  }

  if (!session.user.emailVerifiedAt) {
    redirect(`/${locale}/verify-email?pending=1`);
  }

  const count = await prisma.companyMembership.count({
    where: { userId: session.user.id },
  });

  if (count === 0) {
    redirect(`/${locale}/onboarding/company`);
  }

  redirect(`/${locale}/dashboard`);
}
