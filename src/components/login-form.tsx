"use client";

import * as React from "react";
import { AlertCircle, Check, Copy, KeyRound, Loader2, LogIn } from "lucide-react";
import { useLocale } from "@/components/locale-provider";
import { RoleBadge, SectorBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo-credentials";
import { localizeDemoAccount } from "@/lib/i18n/formatters";
import { sanitizeNextPath } from "@/lib/security/redirect";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  nextPath: string;
  supabaseReady: boolean;
}

export function LoginForm({ nextPath, supabaseReady }: LoginFormProps) {
  const { locale, messages: t } = useLocale();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = React.useState<string | null>(null);

  const safeNext = sanitizeNextPath(nextPath);

  async function signIn(targetEmail: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: targetEmail.trim(),
        password: targetPassword,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      // Full navigation guarantees RootLayout, Navbar, and Server Components read the new SSR auth cookies immediately.
      window.location.assign(safeNext);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to sign in. Check Supabase configuration."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await signIn(email, password);
  }

  function handleFillDemo(account: DemoAccount) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  async function handleCopy(account: DemoAccount) {
    try {
      await navigator.clipboard.writeText(`${account.email} / ${account.password}`);
      setCopiedEmail(account.email);
      setTimeout(() => setCopiedEmail(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Sign-in form */}
      <Card className="h-fit lg:col-span-5">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/15 bg-primary-soft text-primary">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <CardTitle className="text-xl">{t.login.cardTitle}</CardTitle>
          </div>
          <CardDescription>{t.login.cardDesc}</CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {!supabaseReady && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-warn-border bg-warn-bg p-3 text-xs text-warn">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                Supabase environment variables are not configured yet. Set{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">
                  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                </code>{" "}
                in <code className="font-mono">.env.local</code>, then run{" "}
                <code className="font-mono">npm run seed</code>.
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"
              >
                {t.login.emailLabel}
              </label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="coordinator@coalitionhub.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"
              >
                {t.login.passwordLabel}
              </label>
              <Input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-crit-border bg-crit-bg p-3 text-xs text-crit"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={loading || !supabaseReady}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {loading ? t.login.authenticating : t.login.signInBtn}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Pre-created RBAC Demo Credentials */}
      <Card className="lg:col-span-7">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">{t.login.demoTitle}</CardTitle>
            <Badge variant="warning">{t.login.demoBadge}</Badge>
          </div>
          <CardDescription>{t.login.demoDesc}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => {
            const localized = localizeDemoAccount(account, locale);
            return (
              <div
                key={account.email}
                className="flex flex-col justify-between rounded-lg border border-border bg-muted/30 p-3.5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold text-foreground">
                      {localized.label}
                    </span>
                    <RoleBadge role={account.role} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SectorBadge sector={account.sector} />
                    <span className="truncate text-[11px] text-muted-foreground">
                      {localized.orgName}
                    </span>
                  </div>
                  <p
                    className="truncate text-xs text-muted-foreground"
                    title={localized.permissionsSummary}
                  >
                    {localized.permissionsSummary}
                  </p>
                  <div className="rounded-md border border-border bg-card px-2.5 py-2 font-mono text-[11px] text-foreground">
                    <div className="truncate">{account.email}</div>
                    <div className="mt-0.5 text-muted-foreground">
                      {account.password}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    disabled={loading || !supabaseReady}
                    onClick={() => signIn(account.email, account.password)}
                  >
                    {t.login.demoSignIn}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleFillDemo(account)}
                  >
                    {t.login.demoFill}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={`Copy ${localized.label} credentials`}
                    onClick={() => handleCopy(account)}
                  >
                    {copiedEmail === account.email ? (
                      <Check className="h-3.5 w-3.5 text-ok" strokeWidth={2} />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
