import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  KeyRound,
  Lock,
  Terminal,
} from "lucide-react";
import { RoleBadge, SectorBadge } from "@/components/status-badges";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DEMO_ACCOUNTS } from "@/lib/demo-credentials";
import { localizeDemoAccount } from "@/lib/i18n/formatters";
import { getMessages } from "@/lib/i18n/messages";
import { getServerLocale } from "@/lib/i18n/server";

export const metadata = {
  title: "Documentation & Disclosures | CoalitionHub (/docs)",
  description:
    "Project overview, UN SDG 17.17 alignment, RBAC demo credentials, simulation labels, third-party & AI disclosures, setup steps, and known limitations.",
};

export default async function DocsPage() {
  const locale = await getServerLocale();
  const t = getMessages(locale);
  const isBn = locale === "bn";

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="space-y-2 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {isBn ? "এসইইউ সিএস স্পার্ক ২০২৬ · ১ম পর্ব" : "SEU CS Spark 2026 · Round 1"}
          </Badge>
          <Badge variant="info">
            {isBn
              ? "ডোমেইন সি · জাতিসংঘ এসডিজি ১৭ (লক্ষ্য ১৭.১৭)"
              : "Domain C · UN SDG 17 (Target 17.17)"}
          </Badge>
          <Badge variant="warning">{t.brand.syntheticBadge}</Badge>
        </div>
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
          <BookOpen className="h-7 w-7 shrink-0 text-primary" />
          {t.docs.title}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {t.docs.subtitle}
        </p>
      </div>

      {/* 1. Overview & SDG Alignment */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{t.docs.s1Title}</CardTitle>
          <CardDescription>
            {isBn
              ? "ডোমেইন সি: জাতিসংঘ এসডিজি ১৭: লক্ষ্য অর্জনে অংশীদারিত্ব · লক্ষ্যমাত্রা ১৭.১৭"
              : "Domain C: UN SDG 17: Partnerships for the Goals · Target 17.17"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          {isBn ? (
            <>
              <p>
                <strong className="text-foreground">জাতিসংঘ লক্ষ্যমাত্রা ১৭.১৭:</strong>{" "}
                <em>
                  “সরকারি, সরকারি-বেসরকারি এবং নাগরিক সমাজের কার্যকর অংশীদারিত্বকে উৎসাহিত ও শক্তিশালী করা এবং যৌথ অভিজ্ঞতা ও সম্পদ সমন্বয়ের কৌশল কাজে লাগানো।”
                </em>
              </p>
              <p>
                <strong className="text-foreground">মূল সমস্যা:</strong>{" "}
                আঞ্চলিক দুর্যোগ সাড়া বা সামাজিক সহায়তা কার্যক্রমে সরকারি দপ্তর, কর্পোরেট সিএসআর দাতা এবং স্থানীয় এনজিওগুলো বিচ্ছিন্ন স্প্রেডশিট ও মেসেজিং গ্রুপে কাজ করে। ফলে দুটি বড় ব্যর্থতা ঘটে: (১) পরিচিত এলাকাগুলোতে একাধিক দল সহায়তা নিয়ে হাজির হয়, অথচ দুর্গম ওয়ার্ড বাদ পড়ে; এবং (২) যার কাছে কেবল ত্রাণ সামগ্রী আছে কিন্তু গাড়ি নেই, কিংবা গাড়ি আছে কিন্তু মাঠের তালিকা নেই, তারা একসাথে কাজ করতে পারে না।
              </p>
              <p>
                <strong className="text-foreground">আমাদের সমাধান:</strong>{" "}
                কোয়ালিশনহাব যেকোনো অভিযানের উপযোগী একটি বহুপাক্ষিক সমন্বয় প্ল্যাটফর্ম। একই ডেটাবেস কাঠামো, ডাবল-ক্লেইম রোধকারী লক, তিন খাতের যৌথ জোট এবং ৪ডব্লিউ রিপোর্ট ব্যবহার করে এটি বর্ষাকালীন জরুরি সাড়া, উত্তরাঞ্চল শীতবস্ত্র অভিযান ও গ্রামীণ ভ্রাম্যমাণ মেডিকেল ক্যাম্প, তিনটি ভিন্ন দৃশ্যপটেই সমানভাবে কাজ করে।
              </p>
            </>
          ) : (
            <>
              <p>
                <strong className="text-foreground">UN Target 17.17:</strong>{" "}
                <em>
                  &ldquo;Encourage and promote effective public, public-private and
                  civil society partnerships, building on the experience and
                  resourcing strategies of partnerships.&rdquo;
                </em>
              </p>
              <p>
                <strong className="text-foreground">Problem Statement:</strong>{" "}
                During regional service delivery and community response efforts,
                public coordination offices, corporate CSR donors, and civil society
                NGOs coordinate over disconnected spreadsheets and messaging chats.
                This produces two costly failure modes: (1) high-visibility zones
                get double-served while remote zones remain uncovered, and (2)
                organizations that only have one resource piece (e.g., supplies
                without transport trucks, or trucks without local ward rosters)
                cannot assemble verifiable multi-party fulfillment chains.
              </p>
              <p>
                <strong className="text-foreground">Solution:</strong>{" "}
                CoalitionHub is a scenario-agnostic multi-organization resource &amp;
                partnership clearinghouse. It proves generality across three
                distinct pre-seeded scenarios (
                <em>Monsoon Response (Synthetic District)</em>,{" "}
                <em>Winter Blanket Drive (Northern Belt)</em>, and{" "}
                <em>Rural Mobile Medical Camp</em>) using the exact same database
                schema, concurrency lock, coalition state machine, and 4W exporter.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. Pre-Created RBAC Demo Credentials */}
      <Card id="demo-credentials">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <KeyRound className="h-5 w-5 text-primary" />
            {t.docs.s2Title}
          </CardTitle>
          <CardDescription>
            {isBn ? (
              <>
                সব ডেমো অ্যাকাউন্ট আগেই তৈরি করা আছে। নিবন্ধন ছাড়াই{" "}
                <Link href="/login" className="text-primary underline">
                  /login
                </Link>{" "}
                থেকে অথবা উপরের মেনুবারের ভূমিকা পরিবর্তনকারী দিয়ে সরাসরি প্রবেশ করা যাবে।
              </>
            ) : (
              <>
                All accounts are pre-provisioned in Supabase Auth with email
                confirmation bypassed so judges can sign in immediately on{" "}
                <Link href="/login" className="text-primary underline">
                  /login
                </Link>{" "}
                or switch roles directly from the navbar with zero registration.
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile Credential Cards */}
          <div className="divide-y divide-border md:hidden">
            {DEMO_ACCOUNTS.map((acc) => {
              const localized = localizeDemoAccount(acc, locale);
              return (
                <div key={acc.email} className="space-y-2 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {localized.label}
                    </span>
                    <RoleBadge role={acc.role} locale={locale} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SectorBadge sector={acc.sector} locale={locale} />
                    <span className="text-muted-foreground">{localized.orgName}</span>
                  </div>
                  <div className="rounded-md border border-border bg-muted/40 p-2.5 font-mono text-[11px] text-foreground">
                    <div className="break-all">{acc.email}</div>
                    <div className="mt-0.5 text-muted-foreground">{acc.password}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Credentials Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">{isBn ? "ভূমিকা" : "Role"}</th>
                  <th className="px-4 py-3">
                    {isBn ? "খাত ও সংস্থা" : "Sector & Organization"}
                  </th>
                  <th className="px-4 py-3">{isBn ? "ইমেইল" : "Email"}</th>
                  <th className="px-4 py-3">{isBn ? "পাসওয়ার্ড" : "Password"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {DEMO_ACCOUNTS.map((acc) => {
                  const localized = localizeDemoAccount(acc, locale);
                  return (
                    <tr key={acc.email}>
                      <td className="px-4 py-3">
                        <RoleBadge role={acc.role} locale={locale} />
                        <div className="mt-1 text-xs font-medium text-foreground">
                          {localized.label}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <SectorBadge sector={acc.sector} locale={locale} />
                        <div className="mt-1 text-xs text-muted-foreground">
                          {localized.orgName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{acc.email}</td>
                      <td className="px-4 py-3 font-mono text-xs">{acc.password}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-4 text-xs text-muted-foreground">
            {isBn ? (
              <>
                <strong>হস্তান্তর পরীক্ষার টিপস:</strong> ব্রিজ পয়েন্ট ত্রাণ কেন্দ্র (
                <code className="font-mono">UPZ-03-W06</code>) চাহিদায় (অবস্থা:{" "}
                <code className="font-mono">in_transit</code>) ডেমো কোড{" "}
                <code className="font-mono font-semibold text-foreground">
                  CH-7492
                </code>{" "}
                দিয়ে সরাসরি যাচাই বা কিউআর পাস পরীক্ষা করতে পারবেন।
              </>
            ) : (
              <>
                <strong>Handoff Demo Tip:</strong> On the seeded{" "}
                <em>Bridge Point Relief Hub (UPZ-03-W06)</em> gap (status:{" "}
                <code className="font-mono">in_transit</code>), evaluators can test
                verification directly using pre-hashed demo code{" "}
                <code className="font-mono font-semibold text-foreground">
                  CH-7492
                </code>{" "}
                or issue a brand-new code and QR pass on any{" "}
                <code className="font-mono">coalition_ready</code> gap.
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Explicit Simulation & Synthetic Data Labeling */}
      <Card className="border-warn-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <AlertTriangle className="h-5 w-5 text-warn" />
            {t.docs.s3Title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm text-muted-foreground">
          {isBn ? (
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-foreground">শতভাগ কৃত্রিম ডেটা:</strong>{" "}
                ৩টি দৃশ্যপট, ৪টি সংস্থা, ৪টি ডেমো অ্যাকাউন্ট, এলাকা কোড (যেমন{" "}
                <code className="font-mono">UPZ-01-W03</code>) ও ১৩টি প্রাথমিক চাহিদার সবকিছুই ডেমো ডেটা। এখানে কোনো বাস্তব ব্যক্তির এনআইডি, ফোন নম্বর বা ঠিকানা নেই।
              </li>
              <li>
                <strong className="text-foreground">মেয়াদোত্তীর্ণ লকের নমুনা:</strong>{" "}
                এমব্যাঙ্কমেন্ট সেক্টর ০৪ (<code className="font-mono">UPZ-02-W04</code>) চাহিদাটি ইচ্ছাকৃতভাবে অতীতের মেয়াদ দিয়ে রাখা হয়েছে যাতে ৬ ঘণ্টা অপেক্ষা না করেই স্বয়ংক্রিয়ভাবে উন্মুক্ত হওয়া দেখা যায়।
              </li>
              <li>
                <strong className="text-foreground">হস্তান্তর কোড ও কিউআর পাস:</strong>{" "}
                বাস্তব প্রয়োগে কোড এসএমএসের মাধ্যমে পাঠানো হবে; এই সংস্করণে তাৎক্ষণিক যাচাইয়ের জন্য পর্দায় কোড ও স্ক্যানযোগ্য কিউআর দেখানো হয় এবং ডেটাবেসের ক্লায়েন্ট-অদৃশ্য <code className="font-mono">app_private</code> স্কিমায় কেবল SHA-256 হ্যাশ সংরক্ষিত থাকে (৫টি ভুল চেষ্টার পর স্থায়ী লকআউট)।
              </li>
              <li>
                <strong className="text-foreground">বাস্তব ব্যাকএন্ড প্রযুক্তি:</strong>{" "}
                PostgreSQL <code className="font-mono">FOR UPDATE</code> লক,{" "}
                <code className="font-mono">409 Conflict</code> সংঘাত নিয়ন্ত্রণ, সরাসরি ৪০৯ রেস সিমুলেটর, Supabase Auth + RLS, Realtime আপডেট, ডেটাবেস-ভিত্তিক SHA-256 হস্তান্তর যাচাই ও ৫-চেষ্টার লকআউট, বিতরণকৃত রেট লিমিটিং, SQL-পুনর্গণিত অডিট হ্যাশ চেইন এবং সিএসভি ইনজেকশন সুরক্ষা, সবই বাস্তব লাইভ বাস্তবায়ন।
              </li>
            </ul>
          ) : (
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-foreground">100% Synthetic Dataset:</strong>{" "}
                All 3 scenarios, 4 organizations, 4 demo user accounts, zone codes
                (e.g., <code className="font-mono">UPZ-01-W03</code>), and 13
                initial regional gaps are 100% synthetic demonstration records
                created by <code className="font-mono">scripts/seed.mjs</code>.
                Zero real personal data (no real NIDs, phone numbers, addresses,
                or real people) exists anywhere in the repository or database.
              </li>
              <li>
                <strong className="text-foreground">Simulated Expired Lease:</strong>{" "}
                The seeded gap <em>Embankment Sector 04 (UPZ-02-W04)</em> is
                deliberately initialized with a past{" "}
                <code className="font-mono">lease_expires_at</code> timestamp to
                demonstrate automatic re-opening of stalled leases without waiting
                6 real-time hours.
              </li>
              <li>
                <strong className="text-foreground">Handoff Code Delivery:</strong>{" "}
                In production, issued handoff codes (
                <code className="font-mono">CH-XXXXXX</code>) would be relayed via
                SMS/messaging gateway to field coordinators. In this Round 1 build,
                codes and scannable QR passes are displayed once in the UI while
                only their SHA-256 hash is stored, inside the non-exposed{" "}
                <code className="font-mono">app_private.gap_handoff_secrets</code>{" "}
                schema with zero client grants and a persistent 5-attempt
                verification lockout. No external SMS/email gateway is simulated
                as real.
              </li>
              <li>
                <strong className="text-foreground">Real vs. Synthetic Mechanics:</strong>{" "}
                PostgreSQL <code className="font-mono">FOR UPDATE</code> atomic
                claim leases, <code className="font-mono">409 Conflict</code>{" "}
                concurrency handling, the live in-app 409 Race Simulator, Supabase
                Auth + RLS policies, Supabase Realtime updates, DB-side SHA-256
                handoff verification with 5-attempt lockout, PostgreSQL-recomputed
                audit hash chains, distributed rate limiting, and CSV
                formula-injection sanitization are all real, live backend
                implementations.
              </li>
            </ul>
          )}
        </CardContent>
      </Card>

      {/* 4. Engineering Architecture & Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Database className="h-5 w-5 text-primary" />
            {t.docs.s4Title}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm text-muted-foreground sm:grid-cols-2">
          <div className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-4">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <Lock className="h-4 w-4 text-primary" />
              {isBn
                ? "একক লক ও সমকালীন নিরাপত্তা (PostgreSQL RPC)"
                : "Atomic Concurrency (PostgreSQL RPC)"}
            </div>
            <p className="text-xs leading-relaxed">
              <code className="font-mono">claim_gap_lease</code> locks the target
              row with <code className="font-mono">SELECT ... FOR UPDATE</code>,
              blocks competing organizations while{" "}
              <code className="font-mono">lease_expires_at &gt; now()</code>, and
              returns HTTP <code className="font-mono">409 Conflict</code> paired
              with the next highest-priority open gap in the same scenario.
            </p>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-4">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              {isBn
                ? "বহুস্তরীয় অনুমোদন ও RLS সুরক্ষা"
                : "Defense-in-Depth Auth & RLS"}
            </div>
            <p className="text-xs leading-relaxed">
              Next.js 16 <code className="font-mono">src/proxy.ts</code> refreshes
              cookies, guards UI routes, and rejects cross-origin cookie mutations
              with an explicit Origin / Sec-Fetch-Site CSRF check. Every Server
              Component and API Route independently verifies JWT claims via{" "}
              <code className="font-mono">supabase.auth.getClaims()</code> and
              enforces role checks. Every PostgreSQL table has RLS enabled, all
              gap queries use explicit column lists with pagination, handoff hashes
              live in the non-exposed{" "}
              <code className="font-mono">app_private</code> schema with zero
              client grants, legacy hash-accepting RPCs are revoked, and{" "}
              <code className="font-mono">handoff_logs</code> is strictly
              append-only with SQL-recomputed SHA-256 chain verification.
            </p>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-4">
            <div className="font-semibold text-foreground">
              {isBn
                ? "ইনপুট যাচাই ও সিএসভি ইনজেকশন প্রতিরোধ"
                : "Input Validation & CSV Injection Defense"}
            </div>
            <p className="text-xs leading-relaxed">
              Every POST/DELETE payload is validated with{" "}
              <code className="font-mono">zod</code>. The 4W CSV exporter (
              <code className="font-mono">/api/export/4w</code>) prefixes any cell
              starting with <code className="font-mono">=</code>,{" "}
              <code className="font-mono">+</code>,{" "}
              <code className="font-mono">-</code>,{" "}
              <code className="font-mono">@</code>, tab, or CR with a single quote
              to neutralize spreadsheet formula injection.
            </p>
          </div>

          <div className="space-y-1.5 rounded-lg border border-border bg-muted/35 p-4">
            <div className="font-semibold text-foreground">
              {isBn
                ? "নিরাপত্তা হেডার ও আঞ্চলিক হোস্টিং"
                : "Security Headers & Regional Co-Location"}
            </div>
            <p className="text-xs leading-relaxed">
              <code className="font-mono">next.config.ts</code> sets a{" "}
              <code className="font-mono">Content-Security-Policy</code>,{" "}
              <code className="font-mono">Strict-Transport-Security</code>,{" "}
              <code className="font-mono">X-Content-Type-Options: nosniff</code>,{" "}
              <code className="font-mono">X-Frame-Options: DENY</code>,{" "}
              <code className="font-mono">Referrer-Policy</code>, and{" "}
              <code className="font-mono">Permissions-Policy</code>. Sensitive
              endpoints use a PostgreSQL-backed distributed fixed-window rate
              limiter (<code className="font-mono">consume_rate_limit</code>), with
              an in-memory fallback only if the RPC is unreachable.{" "}
              <code className="font-mono">vercel.json</code> pins deployment to{" "}
              <code className="font-mono">sin1</code> (Singapore) alongside
              Supabase <code className="font-mono">ap-southeast-1</code>.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 5. Mandatory Third-Party & Generative AI Disclosures */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Cpu className="h-5 w-5 text-primary" />
            {t.docs.s5Title}
          </CardTitle>
          <CardDescription>
            {isBn
              ? "তৃতীয় পক্ষের লাইব্রেরি, ক্লাউড সেবা ও এআই সহায়তার পাশাপাশি দলের নিজস্ব প্রকৌশল অবদানের স্পষ্ট বিভাজন।"
              : "Clear separation of third-party libraries, managed services, and AI coding assistance from team engineering work (Section 3.4)."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h3 className="font-semibold text-foreground">
              {isBn
                ? "তৃতীয় পক্ষের ওপেন-সোর্স লাইব্রেরি ও ক্লাউড সেবা"
                : "Third-Party Open-Source Libraries & Cloud Services"}
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Next.js 16.5.3 &amp; React 19:</strong> Full-stack App
                Router framework, SSR, and route handlers.
              </li>
              <li>
                <strong>
                  Supabase (PostgreSQL, Auth, Realtime) &amp; @supabase/ssr:
                </strong>{" "}
                Managed database, Row-Level Security, JWT claim verification, and
                real-time table change streaming.
              </li>
              <li>
                <strong>
                  Tailwind CSS v4, tw-animate-css, lucide-react, next-themes,
                  recharts, qrcode, leaflet (OpenStreetMap tiles):
                </strong>{" "}
                Styling tokens, accessible icon set, light/dark theme switching,
                compact coverage bar chart, scannable ISO QR handoff passes, and
                interactive district mapping with synthetic demonstration
                coordinates.
              </li>
              <li>
                <strong>Zod &amp; Vitest:</strong> Runtime request schema
                validation and unit test runner.
              </li>
              <li>
                <strong>
                  OpenAI API (<code className="font-mono">gpt-4o-mini</code>,
                  server-only):
                </strong>{" "}
                Powers optional structured extraction of Bangla/English/Banglish
                field messages into reviewable gap forms (
                <code className="font-mono">/api/ai/parse-gap</code>) and live
                bilingual Situation Briefs (
                <code className="font-mono">/api/ai/sitrep</code>) using strict
                JSON Schema and Zod validation.
              </li>
              <li>
                <strong>Vercel (Hobby Plan, sin1):</strong> Production HTTPS
                hosting.
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-foreground">
              {isBn
                ? "জেনারেটিভ এআই সহায়তা বনাম দলের নিজস্ব অবদান"
                : "Generative AI Assistance vs. Team Engineering Contributions"}
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs sm:text-sm">
              <li>
                <strong>Generative AI Tool Contribution:</strong> AI coding
                assistants (Antigravity / Gemini, plus OpenCode used for security
                review and hardening) were used during the 24-hour round to
                accelerate boilerplate scaffolding, TypeScript component drafting,
                SQL migration templates, bilingual copy drafting, security
                hardening, and test generation.
              </li>
              <li>
                <strong>Team Contribution:</strong> Our team defined the UN SDG
                17.17 domain framing, chose the three core coordination mechanisms
                (atomic claim leases, split 3-leg coalitions, chain-of-custody +
                4W exports), reviewed and modified all generated SQL/RLS/TypeScript
                code, configured Supabase and Vercel infrastructure, verified RBAC
                security and live race tests, and recorded the live demonstration
                video.
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 6. Local Setup & Repeatable Tests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Terminal className="h-5 w-5 text-primary" />
            {t.docs.s6Title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/60 p-4 font-mono text-xs text-foreground">
{`# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env.local)
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
# Optional (for AI Field Intake & Situation Brief): OPENAI_API_KEY, OPENAI_MODEL=gpt-4o-mini

# 3. Apply all three SQL migrations in order in Supabase SQL Editor:
#    supabase/migrations/202612310001_initial_schema.sql
#    supabase/migrations/202612310002_security_hardening.sql
#    supabase/migrations/202612310003_handoff_secret_isolation.sql

# 4. Seed 100% synthetic scenarios, organizations, and 4 RBAC demo accounts
npm run seed

# 5. Run domain, security & API route tests (35 tests: state machine, lease, CSV, handoff, DB-anchored audit seal, analytics, i18n, geo, OpenAI schemas, CSRF/rate-limit helpers, migration invariants, API RBAC contracts)
npm test

# 6. Start dev server & run repeatable live concurrency and security-matrix tests
npm run dev
npm run test:race
npm run test:security`}
          </pre>
        </CardContent>
      </Card>

      {/* 7. Known Limitations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{t.docs.s7Title}</CardTitle>
        </CardHeader>
        <CardContent>
          {isBn ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>
                <strong className="text-foreground">
                  বাস্তব এসএমএস বা অফলাইন সিঙ্ক এখনো যুক্ত নয়:
                </strong>{" "}
                হস্তান্তর কোড ও কিউআর পাস বর্তমানে ওয়েব ইন্টারফেসে দেখানো হয়; দুর্বল নেটওয়ার্ক এলাকার জন্য অফলাইন পিডব্লিউএ কিউ পরবর্তী ধাপে যুক্ত হবে।
              </li>
              <li>
                <strong className="text-foreground">
                  বাস্তব মানচিত্রে কৃত্রিম স্থানাঙ্ক:
                </strong>{" "}
                লাইভ বোর্ড ও মূল পাতায় Leaflet এবং OpenStreetMap ভিত্তিক ইন্টারেক্টিভ মানচিত্র ব্যবহার করা হয়েছে, তবে পিনগুলো শুধুমাত্র প্রদর্শনের জন্য কৃত্রিম স্থানাঙ্ক; পরবর্তী ধাপে সরকারি GeoJSON ওয়ার্ড সীমানা যুক্ত করা হবে।
              </li>
              <li>
                <strong className="text-foreground">
                  স্বয়ংক্রিয় রিমাইন্ডার নোটিফিকেশন:
                </strong>{" "}
                মেয়াদ শেষ হলে লক আপনাআপনি খুলে যায়, তবে মেয়াদ শেষ হওয়ার আগে পুশ-সতর্কবার্তা পাঠানোর ব্যাকগ্রাউন্ড ওয়ার্কার পরবর্তী ধাপে যুক্ত করা হবে।
              </li>
            </ul>
          ) : (
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>
                <strong>No Real-World SMS/Offline Sync Yet:</strong> Handoff codes
                are currently exchanged through the web UI and scannable QR passes
                rather than SMS or offline-first PWA queues for low-connectivity
                wards.
              </li>
              <li>
                <strong>Synthetic Coordinates on Interactive Map:</strong> The
                landing page and Live Board use Leaflet with OpenStreetMap
                basemap tiles and synthetic demonstration coordinates across
                representative Bangladesh regions; official GeoJSON ward boundary
                polygons are planned for Round 2.
              </li>
              <li>
                <strong>Manual Lease Re-Opening Visibility:</strong> Expired
                leases automatically allow re-claiming in SQL and UI without a
                background cron daemon; a scheduled notification worker for
                expiring leases is planned post-MVP.
              </li>
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
