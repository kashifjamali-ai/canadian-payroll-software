import { DEFAULT_INTERFACE_LOCALE } from "@wagehub/i18n";
import { redirect } from "next/navigation";

export default function RootPage() {
  redirect(`/${DEFAULT_INTERFACE_LOCALE}`);
}
