import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { ThemeProvider } from "@/components/theme-provider";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import "./globals.css";

export const dynamic = "force-dynamic";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans-google",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-google",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CoalitionHub — Multi-Organization Partnership Clearinghouse (SDG 17.17)",
  description:
    "Scenario-agnostic public, private CSR, and civil society resource coordination infrastructure with atomic claim leases, split coalition fulfillment, handoff verification, and 4W reporting.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const auth = await getAuthenticatedContext();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <div className="flex min-h-screen flex-col">
            <Navbar profile={auth?.profile ?? null} />
            <main className="flex-1">{children}</main>
            <footer className="border-t border-border bg-card py-6 text-xs text-muted-foreground">
              <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
                <div>
                  <span className="font-semibold text-foreground">CoalitionHub</span>{" "}
                  — UN SDG 17 (Target 17.17) Multi-Sector Partnership Clearinghouse ·
                  SEU CS Spark 2026 (Domain C)
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="rounded bg-amber-500/10 px-2 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                    100% Synthetic Demo Data
                  </span>
                  <Link href="/docs" className="hover:text-foreground underline-offset-4 hover:underline">
                    /docs & Disclosures
                  </Link>
                  <Link href="/api/health" className="hover:text-foreground underline-offset-4 hover:underline">
                    Health Check
                  </Link>
                </div>
              </div>
            </footer>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
