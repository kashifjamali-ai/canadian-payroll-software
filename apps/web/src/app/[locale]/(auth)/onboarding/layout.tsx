import type { ReactNode } from "react";
import { requireUser } from "@/lib/tenant/guards";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function OnboardingLayout({ children, params }: Props) {
  const { locale } = await params;
  await requireUser(locale);
  return children;
}
