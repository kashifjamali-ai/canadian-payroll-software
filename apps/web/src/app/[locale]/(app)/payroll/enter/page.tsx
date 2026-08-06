import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ focus?: string }>;
};

/** Legacy enter-pay route → guided payroll wizard (step 3). */
export default async function EnterPayPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  const { focus } = await searchParams;
  const qs = focus ? `?step=3&focus=${encodeURIComponent(focus)}` : "?step=3";
  redirect(`/${locale}/payroll${qs}`);
}
