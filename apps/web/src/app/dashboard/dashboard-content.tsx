import {
  ArrowUpRight,
  ChartColumnIncreasing,
  Check,
  Eye,
  FileText,
  Share2,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

const stats = [
  {
    icon: FileText,
    label: "Reports",
    value: "0",
    hint: "Reports created in this workspace",
  },
  {
    icon: Eye,
    label: "Lots watched",
    value: "0",
    hint: "Lots on your watchlist",
  },
  {
    icon: Share2,
    label: "Shared",
    value: "0",
    hint: "Reports shared with your team",
  },
] as const;

const modules = [
  {
    icon: FileText,
    title: "Auction reports",
    description: "Create and review reports for the auctions you follow.",
    meta: "No reports yet",
  },
  {
    icon: Eye,
    title: "Watchlist",
    description: "Keep an eye on lots and see everything that matters in one view.",
    meta: "Nothing watched",
  },
  {
    icon: ChartColumnIncreasing,
    title: "Recent activity",
    description: "See the latest changes across your workspace.",
    meta: "No activity yet",
  },
] as const;

const steps = [
  {
    title: "Connect your Google account",
    description: "Verified and ready to go.",
    done: true,
  },
  {
    title: "Create your first report",
    description: "Start from an auction or a blank page.",
    done: false,
  },
  {
    title: "Build your watchlist",
    description: "Follow the lots that matter most.",
    done: false,
  },
] as const;

/**
 * Shared dashboard UI. The page wrapper owns the authorization check; this
 * component stays free of user-specific data on purpose so every signed-in
 * member sees the same workspace.
 */
export function DashboardContent() {
  return (
    <main className="flex-1 bg-secondary/50">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-eyebrow-m font-semibold uppercase tracking-[0.16em] text-primary">
              Workspace
            </p>
            <h1 className="mt-2 text-title-m font-semibold tracking-tight text-foreground">
              Dashboard
            </h1>
            <p className="mt-2 text-body-m text-muted-foreground">
              Everything you need to review auctions, in one place.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 self-start rounded-full border border-border bg-card px-3 py-1.5 text-body-xs font-medium text-muted-foreground sm:self-auto">
            <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" />
            Signed in with Google
          </span>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {stats.map(({ icon: Icon, label, value, hint }) => (
            <div key={label} className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-body-s font-medium text-muted-foreground">{label}</p>
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-title-s font-semibold tabular-nums text-foreground">
                {value}
              </p>
              <p className="mt-1 text-body-xs text-muted-foreground">{hint}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.65fr_1fr]">
          <section className="rounded-2xl border border-border bg-card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title-xs font-semibold text-foreground">Your workspace</h2>
                <p className="mt-1 text-body-s text-muted-foreground">
                  Reports, lots, and activity live here.
                </p>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-1 text-body-xxs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Preview
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {modules.map(({ icon: Icon, title, description, meta }) => (
                <div key={title} className="rounded-xl border border-border/70 p-4">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <p className="mt-4 text-body-m font-semibold text-foreground">{title}</p>
                  <p className="mt-1 text-body-xs text-muted-foreground">{description}</p>
                  <span className="mt-4 inline-flex rounded-full bg-secondary px-2 py-0.5 text-body-xxs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {meta}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/50 px-6 py-10 text-center">
              <span className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText aria-hidden="true" className="size-5" />
              </span>
              <p className="mt-4 text-body-m font-semibold text-foreground">No reports yet</p>
              <p className="mt-1 max-w-sm text-body-s text-muted-foreground">
                Once reports are available, they will appear here for everyone in the
                workspace.
              </p>
              <Link
                href="/"
                className="mt-4 inline-flex items-center gap-1.5 text-body-s font-semibold text-primary transition-colors hover:text-primary/80"
              >
                Back to home
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-title-xs font-semibold text-foreground">Getting started</h2>
              <p className="mt-1 text-body-s text-muted-foreground">
                Three steps to a cleaner auction workflow.
              </p>

              <ol className="mt-5 space-y-4">
                {steps.map(({ title, description, done }, index) => (
                  <li key={title} className="flex gap-3">
                    <span
                      className={
                        done
                          ? "flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                          : "flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-background text-body-xxs font-semibold text-muted-foreground"
                      }
                    >
                      {done ? <Check aria-hidden="true" className="size-3.5" /> : index + 1}
                    </span>
                    <div>
                      <p className="text-body-s font-semibold text-foreground">{title}</p>
                      <p className="mt-0.5 text-body-xs text-muted-foreground">{description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-2xl bg-brand-dark p-6 text-white">
              <p className="text-eyebrow-s font-semibold uppercase tracking-[0.14em] text-brand-blue-light">
                Tip
              </p>
              <p className="mt-2 text-body-l font-medium text-white">
                Sign in once. Pick up on any device.
              </p>
              <p className="mt-2 text-body-s text-white/70">
                Your session is secured with HTTP-only cookies and a verified Google
                account.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
