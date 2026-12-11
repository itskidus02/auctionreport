import { ArrowRight, Check, Eye, FileText, ShieldCheck, TrendingUp } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { getServerSession } from "@/lib/session";

const features = [
  {
    icon: FileText,
    title: "Reports that build themselves",
    description:
      "Turn auction data into clear reports you can share with your team in minutes.",
  },
  {
    icon: Eye,
    title: "Every lot in one view",
    description:
      "Keep the auctions you follow in one place, without the extra tabs and spreadsheets.",
  },
  {
    icon: TrendingUp,
    title: "Decisions, not busywork",
    description: "See what changed, what matters, and what to do next, at a glance.",
  },
] as const;

const previewLots = [
  { lot: "Lot 014", name: "Vintage chronograph", value: "$18,200", change: "+8.1%" },
  { lot: "Lot 027", name: "Oak sideboard", value: "$9,750", change: "+4.6%" },
  { lot: "Lot 038", name: "Bronze study", value: "$6,300", change: "-1.2%" },
] as const;

export default async function Home() {
  const session = await getServerSession();

  // Authenticated users always continue to the dashboard.
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <main className="flex-1">
      <section className="relative isolate overflow-hidden border-b border-border">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-1/2 top-[-18rem] size-[44rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute right-[-10rem] top-24 size-[28rem] rounded-full bg-brand-lilac/10 blur-3xl" />
        </div>

        <div className="mx-auto grid w-full max-w-6xl gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-eyebrow-s font-semibold uppercase tracking-[0.14em] text-primary">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
              Google sign-in · Verified accounts
            </span>

            <h1 className="mt-6 text-balance text-title-l font-bold tracking-[-0.03em] text-foreground sm:text-title-xl xl:text-title-xxl">
              Auction reports, <span className="text-primary">without the busywork.</span>
            </h1>

            <p className="mt-6 max-w-xl text-body-l text-muted-foreground sm:text-body-xl">
              Bring every auction, lot, and report into one clear workspace. Sign in with
              Google and pick up where you left off.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="w-full sm:max-w-xs">
                <GoogleSignInButton label="Sign in with Google" callbackURL="/dashboard" />
              </div>
              <Link
                href="#how-it-works"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary hover:text-primary"
              >
                See how it works
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>

            <p className="mt-4 flex items-center gap-2 text-body-s text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
              Only verified Google accounts are accepted.
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:mx-0">
            <div
              aria-hidden="true"
              className="absolute -inset-4 -z-10 rounded-3xl bg-primary/5 blur-2xl"
            />

            <div className="rounded-2xl border border-border bg-card p-5 shadow-xl sm:p-6">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText aria-hidden="true" className="size-4" />
                  </span>
                  <div>
                    <p className="text-body-s font-semibold text-foreground">Spring auction</p>
                    <p className="text-body-xs text-muted-foreground">Live report</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-body-xxs font-semibold uppercase tracking-[0.12em] text-primary">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                  Live
                </span>
              </div>

              <div className="mt-5 flex items-end justify-between gap-4">
                <div>
                  <p className="text-body-xs text-muted-foreground">Total hammer</p>
                  <p className="mt-1 text-title-xs font-semibold tabular-nums text-foreground">
                    $128,450
                  </p>
                </div>
                <span className="rounded-md bg-primary/10 px-2 py-1 text-body-xs font-semibold tabular-nums text-primary">
                  +12.4%
                </span>
              </div>

              <svg
                viewBox="0 0 240 80"
                role="img"
                aria-label="Auction value trending upward"
                className="mt-4 h-24 w-full"
              >
                <defs>
                  <linearGradient id="hero-spark" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 62C18 60 30 54 44 56s22 8 36 4 20-16 34-16 18 10 32 8 24-18 38-22 30 6 42 2 14-10 14-10v58H0Z"
                  fill="url(#hero-spark)"
                />
                <path
                  d="M0 62C18 60 30 54 44 56s22 8 36 4 20-16 34-16 18 10 32 8 24-18 38-22 30 6 42 2 14-10 14-10"
                  fill="none"
                  stroke="var(--primary)"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
              </svg>

              <div className="mt-4 space-y-2">
                {previewLots.map(({ lot, name, value, change }) => (
                  <div
                    key={lot}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-body-s font-medium text-foreground">{name}</p>
                      <p className="text-body-xs text-muted-foreground">{lot}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-body-s font-semibold tabular-nums text-foreground">
                        {value}
                      </p>
                      <p
                        className={
                          change.startsWith("-")
                            ? "text-body-xs tabular-nums text-muted-foreground"
                            : "text-body-xs font-medium tabular-nums text-primary"
                        }
                      >
                        {change}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="absolute -bottom-5 -left-4 hidden items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-lg sm:flex">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check aria-hidden="true" className="size-4" />
              </span>
              <div>
                <p className="text-body-xs font-semibold text-foreground">Report ready</p>
                <p className="text-body-xxs text-muted-foreground">Shared with your team</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-20 border-b border-border bg-secondary"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-eyebrow-m font-semibold uppercase tracking-[0.16em] text-primary">
              How it works
            </p>
            <h2 className="mt-3 text-balance text-title-m font-semibold tracking-tight text-foreground sm:text-title-l">
              One workspace. Every auction.
            </h2>
            <p className="mt-3 text-body-m text-muted-foreground sm:text-body-l">
              Sign in once and your auction desk is ready. No setup, no extra tools, no
              switching between tabs.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/30"
              >
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-5 text-title-xs font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-body-m text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden bg-brand-dark">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-24 top-0 size-72 rounded-full bg-brand-blue-light/20 blur-3xl" />
          <div className="absolute -bottom-24 right-0 size-80 rounded-full bg-brand-violet/20 blur-3xl" />
        </div>

        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-4 py-14 sm:px-6 lg:flex-row lg:items-center">
          <div>
            <p className="text-eyebrow-m font-semibold uppercase tracking-[0.16em] text-brand-blue-light">
              Ready when you are
            </p>
            <h2 className="mt-3 max-w-xl text-balance text-title-s font-semibold text-white sm:text-title-m">
              Your next auction report is one sign-in away.
            </h2>
          </div>
          <div className="w-full max-w-xs">
            <GoogleSignInButton
              label="Sign in with Google"
              callbackURL="/dashboard"
              className="bg-white text-foreground hover:bg-white/90"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
