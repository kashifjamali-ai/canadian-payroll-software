import { redirect } from "next/navigation";
import { DevEmailsClient } from "./dev-emails-client";

type PageProps = { params: Promise<{ locale: string }> };

export default async function DevEmailsPage({ params }: PageProps) {
  const { locale } = await params;
  if (process.env.NODE_ENV !== "development") {
    redirect(`/${locale}/dashboard`);
  }
  return <DevEmailsClient />;
}
