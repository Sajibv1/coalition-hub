"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Copy, KeyRound, LogIn } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RoleBadge, SectorBadge } from "@/components/status-badges";
import { DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo-credentials";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  nextPath: string;
  supabaseReady: boolean;
}

export function LoginForm({ nextPath, supabaseReady }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = React.useState<string | null>(null);

  const safeNext =
    nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/dashboard";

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

      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to sign in. Check Supabase configuration."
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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Sign-in form */}
      <Card className="lg:col-span-5">
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            <CardTitle className="text-xl">Sign in to CoalitionHub</CardTitle>
          </div>
          <CardDescription>
            Use any pre-created RBAC demo account on the right — zero sign-up or
            email confirmation required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!supabaseReady && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                Supabase environment variables are not configured yet. Set{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>{" "}
                in <code className="font-mono">.env.local</code>, then run{" "}
                <code className="font-mono">npm run seed</code>.
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Email Address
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
              <label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Password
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
                className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading || !supabaseReady}>
              <LogIn className="h-4 w-4" />
              {loading ? "Authenticating..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Pre-created RBAC Demo Credentials */}
      <Card className="lg:col-span-7">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Pre-Created RBAC Demo Accounts</CardTitle>
            <Badge variant="warning">Synthetic Accounts Only</Badge>
          </div>
          <CardDescription>
            Click <strong>Fill</strong> to populate the form or{" "}
            <strong>Sign In Now</strong> to switch roles immediately. Open two
            browser profiles as <em>NGO Partner</em> and{" "}
            <em>Corporate CSR Partner</em> to test simultaneous 409 claim conflicts.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => (
            <div
              key={account.email}
              className="flex flex-col justify-between rounded-lg border border-border bg-muted/40 p-3.5"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    {account.label}
                  </span>
                  <RoleBadge role={account.role} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <SectorBadge sector={account.sector} />
                  <span className="text-[11px] text-muted-foreground">
                    {account.orgName}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {account.permissionsSummary}
                </p>
                <div className="rounded bg-card px-2.5 py-1.5 font-mono text-[11px] text-foreground border border-border">
                  <div>{account.email}</div>
                  <div className="text-muted-foreground">{account.password}</div>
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
                  Sign In Now
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleFillDemo(account)}
                >
                  Fill
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  aria-label={`Copy ${account.label} credentials`}
                  onClick={() => handleCopy(account)}
                >
                  {copiedEmail === account.email ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
