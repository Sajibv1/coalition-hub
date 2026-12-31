import type { Metadata } from "next";
import { Hind_Siliguri, IBM_Plex_Mono, Public_Sans } from "next/font/google";
import Link from "next/link";
import { CommandPalette } from "@/components/command-palette";
import { EvaluatorChecklist } from "@/components/evaluator-checklist";
import { LocaleProvider } from "@/components/locale-provider";
import { Navbar } from "@/components/navbar";
import { ThemeProvider } from "@/components/theme-provider";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import "./globals.css";

export const dynamic = "force-dynamic";

const publicSans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-sans-google",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bn-google",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-google",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CoalitionHub | Multi-Organization Partnership Clearinghouse (SDG 17.17)",
  description:
    "Scenario-agnostic public, private CSR, and civil society resource coordination infrastructure with atomic claim leases, split coalition fulfillment, handoff verification, and 4W reporting.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [auth, locale] = await Promise.all([
    getAuthenticatedContext(),
    getServerLocale(),
  ]);
  const t = getMessages(locale);

  return (
    <html
      lang={locale}
      data-locale={locale}
      suppressHydrationWarning
      className={`${publicSans.variable} ${hindSiliguri.variable} ${plexMono.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <LocaleProvider initialLocale={locale}>
            <div className="flex min-h-screen flex-col overflow-x-clip">
              <Navbar profile={auth?.profile ?? null} />
              <main className="flex-1">{children}</main>
              <footer className="border-t border-border bg-card pb-16 sm:pb-0 print:hidden">
                <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-foreground">
                      {t.brand.name}
                    </span>
                    <span className="text-border">/</span>
                    <span>{t.footer.sdg}</span>
                    <span className="text-border">/</span>
                    <span>{t.footer.event}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 rounded-sm border border-warn-border bg-warn-bg px-2 py-0.5 font-medium text-warn">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {t.footer.synthetic}
                    </span>
                    <Link
                      href="/docs"
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {t.footer.docs}
                    </Link>
                    <Link
                      href="/api/health"
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {t.footer.health}
                    </Link>
                  </div>
                </div>
              </footer>
              <EvaluatorChecklist isAuthenticated={Boolean(auth?.profile)} />
              <CommandPalette profile={auth?.profile ?? null} />
            </div>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
