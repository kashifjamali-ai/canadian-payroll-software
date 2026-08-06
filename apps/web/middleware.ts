import createMiddleware from "next-intl/middleware";
import { routing } from "./src/i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: ["/", "/(en-CA|pa-Guru-CA|zh-Hans-CA)/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
