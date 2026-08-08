import { redirect } from "next/navigation";

type PageProps = { params: Promise<{ locale: string }> };

/** Legacy review route → guided payroll wizard (step 4). */
export default async function PayrollReviewPage({ params }: PageProps) {
  const { locale } = await params;
  redirect(`/${locale}/payroll?step=4`);
}
