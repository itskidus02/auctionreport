"use client";

import { VAT_RATE } from "@auctionreport/api/batches";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@auctionreport/ui/components/card";
import { Skeleton } from "@auctionreport/ui/components/skeleton";
import { Label } from "@auctionreport/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@auctionreport/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { Files } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  type TreemapNode,
} from "recharts";

import { useTRPC } from "@/utils/trpc";

import { FintrackIcon } from "@/components/fintrack-icon";

const amount = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactAmount = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const compactNumber = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const COLORS = {
  disposal: "var(--chart-2)",
  bidDocument: "var(--chart-4)",
  open: "var(--chart-2)",
  closed: "var(--muted-foreground)",
  approved: "var(--chart-2)",
  rejected: "var(--destructive)",
  noBidder: "var(--chart-3)",
};

const TREEMAP_COLORS = [
  "var(--chart-2)",
  "var(--chart-4)",
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-5)",
];

const ALL_MANAGERS = "all";
const UNASSIGNED_MANAGER = "unassigned";

type TooltipEntry = {
  name?: string | number;
  value?: number | string;
  color?: string;
};

function Money({
  value,
  compact = false,
  iconClassName = "size-3",
}: {
  value: number;
  compact?: boolean;
  iconClassName?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <FintrackIcon className={iconClassName} />
      {compact ? compactAmount.format(value) : amount.format(value)}
    </span>
  );
}

/**
 * Axis tick that draws the custom money icon next to a compact amount instead
 * of a `$` glyph. Recharts passes x/y, payload, and textAnchor.
 */
function MoneyTick({
  x = 0,
  y = 0,
  payload,
  textAnchor = "middle",
}: {
  x?: number;
  y?: number;
  payload?: { value?: number | string };
  textAnchor?: "start" | "middle" | "end";
}) {
  const raw = payload?.value;
  const value = typeof raw === "number" ? raw : Number(raw ?? 0);
  const label = compactAmount.format(Number.isFinite(value) ? value : 0);
  const textWidth = label.length * 6.2;
  const iconSize = 10;
  const gap = 4;
  const total = textWidth + gap + iconSize;
  const start =
    textAnchor === "start" ? 0 : textAnchor === "end" ? -total : -total / 2;

  return (
    <g transform={`translate(${x},${y})`}>
      <g transform={`translate(${start},${-iconSize})`}>
        <FintrackIcon
          width={iconSize}
          height={iconSize}
          className="text-muted-foreground"
        />
      </g>
      <text x={start + iconSize + gap} y={0} fontSize={11} fill="var(--muted-foreground)">
        {label}
      </text>
    </g>
  );
}

function ChartTooltipContent({
  active,
  payload,
  label,
  valueFormatter,
  hiddenSeries,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  valueFormatter?: (value: number) => ReactNode;
  hiddenSeries?: string[];
}) {
  const entries = hiddenSeries
    ? (payload ?? []).filter((entry) => !hiddenSeries.includes(String(entry.name)))
    : (payload ?? []);

  if (!active || entries.length === 0) {
    return null;
  }

  return (
    <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2 text-body-xs shadow-md">
      {label !== undefined && label !== "" ? (
        <p className="mb-1 font-semibold text-foreground">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {entries.map((entry, index) => (
          <div key={`${entry.name}-${index}`} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-medium tabular-nums text-foreground">
              {typeof entry.value === "number" ? (
                valueFormatter ? (
                  valueFormatter(entry.value)
                ) : (
                  <Money value={entry.value} />
                )
              ) : (
                entry.value
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function axisTick() {
  return { fontSize: 11, fill: "var(--muted-foreground)" };
}

function TreemapCell({ x, y, width, height, name, value, index }: TreemapNode) {
  if (!name || width < 2 || height < 2) {
    return null;
  }

  const fill = TREEMAP_COLORS[index % TREEMAP_COLORS.length];
  const maxChars = Math.floor(width / 7);

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={4}
        fill={fill}
        stroke="var(--background)"
        strokeWidth={2}
      />
      {width > 90 && height > 44 ? (
        <>
          <text
            x={x + 8}
            y={y + 20}
            fill="var(--primary-foreground)"
            fontSize={11}
            fontWeight={600}
          >
            {name.length > maxChars ? `${name.slice(0, maxChars)}…` : name}
          </text>
          <g transform={`translate(${x + 8},${y + 24})`}>
            <FintrackIcon width={10} height={10} className="text-primary-foreground" />
          </g>
          <text
            x={x + 22}
            y={y + 34}
            fill="var(--primary-foreground)"
            fontSize={10}
            opacity={0.85}
          >
            {compactAmount.format(value)}
          </text>
        </>
      ) : null}
    </g>
  );
}

function ChartCard({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="h-64 pt-0">{children}</CardContent>
    </Card>
  );
}

function Ring({
  segments,
  total,
  label,
}: {
  segments: { value: number; color: string }[];
  total?: number;
  label: string;
}) {
  const sum = segments.reduce((acc, segment) => acc + segment.value, 0);
  const denominator = total ?? (sum || 1);
  let offset = 0;

  return (
    <div className="relative flex size-16 shrink-0 items-center justify-center">
      <svg viewBox="0 0 36 36" className="size-16 -rotate-90" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r="15.5"
          fill="none"
          stroke="var(--secondary)"
          strokeWidth="3.5"
        />
        {segments.map((segment, index) => {
          const percent = Math.max(0, Math.min(100, (segment.value / denominator) * 100));
          const circle = (
            <circle
              key={index}
              cx="18"
              cy="18"
              r="15.5"
              pathLength={100}
              fill="none"
              stroke={segment.color}
              strokeWidth="3.5"
              strokeDasharray={`${percent} ${100 - percent}`}
              strokeDashoffset={-offset}
            />
          );
          offset += percent;
          return circle;
        })}
      </svg>
      <span className="absolute text-body-xxs font-semibold text-foreground">
        {label}
      </span>
    </div>
  );
}

export function VisualizedData() {
  const trpc = useTRPC();
  const [managerFilter, setManagerFilter] = useState<string>(ALL_MANAGERS);
  const managerFilterId = useId();

  const ownersQuery = useQuery(trpc.productOwners.list.queryOptions());
  const managersQuery = useQuery(trpc.projectManagers.list.queryOptions());
  const batchesQuery = useQuery(trpc.batches.list.queryOptions());
  const bidDocumentsQuery = useQuery(trpc.bidDocumentBatches.list.queryOptions());

  const isPending =
    ownersQuery.isPending ||
    managersQuery.isPending ||
    batchesQuery.isPending ||
    bidDocumentsQuery.isPending;

  const owners = ownersQuery.data ?? [];
  const managers = managersQuery.data ?? [];
  const allBatches = batchesQuery.data ?? [];
  const allBidDocuments = bidDocumentsQuery.data ?? [];

  if (isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  const ownerManagerIds = new Map(
    owners.map((owner) => [owner.id, owner.projectManagerId]),
  );
  const managerNames = new Map(managers.map((manager) => [manager.id, manager.name]));
  const managerLabel = (id: string) =>
    id === UNASSIGNED_MANAGER ? "Unassigned" : (managerNames.get(id) ?? "Unassigned");
  const managerOfOwner = (ownerId: string | null | undefined) => {
    if (!ownerId) {
      return UNASSIGNED_MANAGER;
    }

    return ownerManagerIds.get(ownerId) ?? UNASSIGNED_MANAGER;
  };

  // The general charts respect the manager filter; the manager charts below
  // always show every manager so they can double as filter controls.
  const batches =
    managerFilter === ALL_MANAGERS
      ? allBatches
      : allBatches.filter(
          (batch) => managerOfOwner(batch.productOwnerId) === managerFilter,
        );
  const bidDocuments =
    managerFilter === ALL_MANAGERS
      ? allBidDocuments
      : allBidDocuments.filter(
          (batch) => managerOfOwner(batch.productOwnerId) === managerFilter,
        );

  const disposalRevenue = batches.reduce((sum, batch) => sum + batch.totalRevenue, 0);
  const bidDocumentRevenue = bidDocuments.reduce((sum, batch) => sum + batch.revenue, 0);
  const totalLots = batches.reduce((sum, batch) => sum + batch.totalLots, 0);
  const totalBatches = batches.length + bidDocuments.length;
  const combinedRevenue = disposalRevenue + bidDocumentRevenue;
  const disposalShare =
    combinedRevenue > 0 ? (disposalRevenue / combinedRevenue) * 100 : 0;
  const bidDocumentShare =
    combinedRevenue > 0 ? (bidDocumentRevenue / combinedRevenue) * 100 : 0;

  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.name]));
  const ownerRevenue = new Map<string, { disposal: number; bidDocument: number }>();

  for (const batch of batches) {
    const entry = ownerRevenue.get(batch.productOwnerId) ?? {
      disposal: 0,
      bidDocument: 0,
    };
    entry.disposal += batch.totalRevenue;
    ownerRevenue.set(batch.productOwnerId, entry);
  }

  for (const batch of bidDocuments) {
    if (!batch.productOwnerId) {
      continue;
    }

    const entry = ownerRevenue.get(batch.productOwnerId) ?? {
      disposal: 0,
      bidDocument: 0,
    };
    entry.bidDocument += batch.revenue;
    ownerRevenue.set(batch.productOwnerId, entry);
  }

  const ownerChartData = [...ownerRevenue.entries()]
    .map(([id, entry]) => ({
      name: ownerNames.get(id) ?? "Unknown owner",
      ...entry,
      total: entry.disposal + entry.bidDocument,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const lotOutcomes = [
    {
      name: "Approved",
      value: batches.reduce((sum, batch) => sum + batch.approvedLots, 0),
      color: COLORS.approved,
    },
    {
      name: "Rejected",
      value: batches.reduce((sum, batch) => sum + batch.rejectedLots, 0),
      color: COLORS.rejected,
    },
    {
      name: "No bidder",
      value: batches.reduce((sum, batch) => sum + batch.lotsWithoutBidder, 0),
      color: COLORS.noBidder,
    },
  ];
  const hasLotData = lotOutcomes.some((entry) => entry.value > 0);

  const lotOutcomesByOwner = owners
    .map((owner) => {
      const ownerBatches = batches.filter(
        (batch) => batch.productOwnerId === owner.id,
      );
      const approved = ownerBatches.reduce((sum, batch) => sum + batch.approvedLots, 0);
      const rejected = ownerBatches.reduce((sum, batch) => sum + batch.rejectedLots, 0);
      const noBidder = ownerBatches.reduce(
        (sum, batch) => sum + batch.lotsWithoutBidder,
        0,
      );

      return {
        name: owner.name,
        approved,
        rejected,
        noBidder,
        total: approved + rejected + noBidder,
      };
    })
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const topBatches = [
    ...batches.map((batch) => ({
      name: batch.name,
      disposal: batch.totalRevenue,
      bidDocument: 0,
    })),
    ...bidDocuments.map((batch) => ({
      name: batch.name,
      disposal: 0,
      bidDocument: batch.revenue,
    })),
  ]
    .sort((a, b) => b.disposal + b.bidDocument - (a.disposal + a.bidDocument))
    .slice(0, 8);

  const revenueMix = [
    { name: "Disposal", value: disposalRevenue, color: COLORS.disposal },
    { name: "Bid document", value: bidDocumentRevenue, color: COLORS.bidDocument },
  ];
  const hasRevenueMix = revenueMix.some((entry) => entry.value > 0);

  const ownerTreemapData = ownerChartData.map((entry) => ({
    name: entry.name,
    size: entry.total,
  }));

  function buildHistogram(values: number[], binCount = 8) {
    const max = Math.max(...values, 0);

    if (max <= 0) {
      return [];
    }

    const binSize = max / binCount;
    const bins = Array.from({ length: binCount }, (_, index) => ({
      range: `${compactAmount.format(index * binSize)}–${compactAmount.format(
        (index + 1) * binSize,
      )}`,
      count: 0,
    }));

    for (const value of values) {
      const index = Math.min(binCount - 1, Math.floor(value / binSize));
      bins[index].count += 1;
    }

    return bins;
  }

  const disposalHistogram = buildHistogram(
    batches.map((batch) => batch.totalRevenue),
  );

  const vatChartData = owners
    .map((owner) => {
      const ownerBatches = batches.filter(
        (batch) => batch.productOwnerId === owner.id,
      );
      const recorded = ownerBatches.reduce(
        (sum, batch) => sum + batch.totalRevenue,
        0,
      );
      const open = ownerBatches
        .filter((batch) => batch.status === "open")
        .reduce((sum, batch) => sum + batch.totalRevenue, 0);

      return { name: owner.name, recorded, withVat: recorded + open * VAT_RATE };
    })
    .filter((entry) => entry.recorded > 0)
    .sort((a, b) => b.recorded - a.recorded)
    .slice(0, 6);

  const bidTypeChartData = (["open", "closed"] as const).map((status) => ({
    name: status === "open" ? "Open" : "Closed",
    disposal: batches
      .filter((batch) => batch.status === status)
      .reduce((sum, batch) => sum + batch.totalRevenue, 0),
    bidDocument: bidDocuments
      .filter((batch) => batch.status === status)
      .reduce((sum, batch) => sum + batch.revenue, 0),
  }));

  // --- Project manager views (always computed from every batch) ---
  const managerKeys = [...managers.map((manager) => manager.id), UNASSIGNED_MANAGER];
  const managerRevenue = new Map<string, { disposal: number; bidDocument: number }>();

  for (const batch of allBatches) {
    const key = managerOfOwner(batch.productOwnerId);
    const entry = managerRevenue.get(key) ?? { disposal: 0, bidDocument: 0 };
    entry.disposal += batch.totalRevenue;
    managerRevenue.set(key, entry);
  }

  for (const batch of allBidDocuments) {
    const key = managerOfOwner(batch.productOwnerId);
    const entry = managerRevenue.get(key) ?? { disposal: 0, bidDocument: 0 };
    entry.bidDocument += batch.revenue;
    managerRevenue.set(key, entry);
  }

  const managerChartData = managerKeys
    .map((id) => ({
      managerId: id,
      name: managerLabel(id),
      ...(managerRevenue.get(id) ?? { disposal: 0, bidDocument: 0 }),
    }))
    .filter((entry) => entry.disposal + entry.bidDocument > 0)
    .sort(
      (a, b) => b.disposal + b.bidDocument - (a.disposal + a.bidDocument),
    );

  function selectManager(value: string) {
    setManagerFilter(value);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Label
          htmlFor={managerFilterId}
          className="text-body-xs text-muted-foreground"
        >
          Project manager
        </Label>
        <Select
          value={managerFilter}
          onValueChange={(value) =>
            selectManager(typeof value === "string" ? value : ALL_MANAGERS)
          }
        >
          <SelectTrigger id={managerFilterId} className="h-9 w-full sm:w-64">
            <SelectValue>
              {(value) =>
                value === ALL_MANAGERS || typeof value !== "string"
                  ? "All project managers"
                  : managerLabel(value)
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_MANAGERS}>All project managers</SelectItem>
            {managers.map((manager) => (
              <SelectItem key={manager.id} value={manager.id}>
                {manager.name}
              </SelectItem>
            ))}
            <SelectItem value={UNASSIGNED_MANAGER}>Unassigned</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6 lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="text-body-s font-medium text-primary-foreground/80">
                Combined revenue, no VAT
              </p>
              <p className="mt-2 flex items-center gap-2 sm:gap-3">
                <FintrackIcon className="size-7 shrink-0 sm:size-9" />
                <span className="text-title-l font-bold tracking-tight sm:text-title-xl lg:text-title-xxl">
                  {compactAmount.format(combinedRevenue)}
                </span>
              </p>
            </div>

            <div className="w-full space-y-3 lg:max-w-md">
              {[
                {
                  label: "Disposal",
                  value: disposalRevenue,
                  share: disposalShare,
                  color: "var(--primary-foreground)",
                },
                {
                  label: "Bid documents",
                  value: bidDocumentRevenue,
                  share: bidDocumentShare,
                  color: "var(--chart-4)",
                },
              ].map((entry) => (
                <div key={entry.label}>
                  <div className="flex items-center justify-between gap-3 text-body-xs font-medium">
                    <span>
                      {entry.label}{" "}
                      <span className="text-primary-foreground/70">
                        {entry.share.toFixed(2)}%
                      </span>
                    </span>
                    <span className="tabular-nums">
                      {compactAmount.format(entry.value)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-primary-foreground/20">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${entry.share}%`,
                        backgroundColor: entry.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-body-s text-muted-foreground">Disposal revenue</p>
                <p className="mt-2 flex items-center gap-2 text-title-s font-semibold text-foreground">
                  <FintrackIcon className="size-5 text-primary" />
                  {compactAmount.format(disposalRevenue)}
                </p>
                <p className="mt-2 text-body-xs text-muted-foreground">
                  {batches.length} batches, {compactNumber.format(totalLots)} lots
                </p>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Ring
                  segments={[{ value: disposalShare, color: "var(--primary)" }]}
                  total={100}
                  label={`${disposalShare.toFixed(1)}%`}
                />
                <span className="text-body-xxs text-muted-foreground">of revenue</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-body-s text-muted-foreground">
                  Bid document revenue
                </p>
                <p className="mt-2 flex items-center gap-2 text-title-s font-semibold text-foreground">
                  <FintrackIcon className="size-5 text-primary" />
                  {compactAmount.format(bidDocumentRevenue)}
                </p>
                <p className="mt-2 text-body-xs text-muted-foreground">
                  {bidDocuments.length} batches, purchases × 100
                </p>
              </div>
              <span
                className="relative mt-1 flex size-14 shrink-0 items-center justify-center"
                aria-hidden="true"
              >
                <span className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-xl bg-accent" />
                <span className="relative flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Files className="size-6" />
                </span>
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-body-s text-muted-foreground">Total batches</p>
                <p className="mt-2 text-title-s font-semibold tabular-nums text-foreground">
                  {compactNumber.format(totalBatches)}
                </p>
                <p className="mt-2 text-body-xs text-muted-foreground">
                  {batches.length} disposal, {bidDocuments.length} bid document
                </p>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Ring
                  segments={[
                    { value: batches.length, color: "var(--primary)" },
                    { value: bidDocuments.length, color: "var(--chart-4)" },
                  ]}
                  label={`${batches.length} / ${bidDocuments.length}`}
                />
                <span className="text-body-xxs text-muted-foreground">
                  batch split
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-4">
        <ChartCard
          title="Combined revenue by product owner"
          description="Top 8 owners by combined disposal and bid document revenue."
          className="xl:col-span-2"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={ownerChartData}
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                type="number"
                tick={<MoneyTick />}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={axisTick()}
                tickLine={false}
                axisLine={false}
                width={160}
              />
              <Tooltip
                cursor={{ fill: "var(--secondary)" }}
                content={<ChartTooltipContent />}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="disposal"
                name="Disposal"
                stackId="revenue"
                fill={COLORS.disposal}
                radius={[4, 0, 0, 4]}
              />
              <Bar
                dataKey="bidDocument"
                name="Bid document"
                stackId="revenue"
                fill={COLORS.bidDocument}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Lot outcomes"
          description="Disposal lots split across approved, rejected, and no bidder."
        >
          {hasLotData ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip
                  content={
                    <ChartTooltipContent
                      valueFormatter={(value) => `${value.toLocaleString()} lots`}
                    />
                  }
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Pie
                  data={lotOutcomes}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="52%"
                  outerRadius="78%"
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {lotOutcomes.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No disposal lots recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Revenue mix"
          description={
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              Disposal <Money value={disposalRevenue} compact />
              <span aria-hidden="true">·</span>
              Bid document <Money value={bidDocumentRevenue} compact />
            </span>
          }
        >
          {hasRevenueMix ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<ChartTooltipContent />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Pie
                  data={revenueMix}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="52%"
                  outerRadius="78%"
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {revenueMix.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No revenue recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Lot outcomes by owner"
          description="Approved, rejected, and no-bidder lots per product owner."
          className="xl:col-span-2"
        >
          {lotOutcomesByOwner.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={lotOutcomesByOwner}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => compactNumber.format(value)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  width={160}
                />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  content={
                    <ChartTooltipContent
                      valueFormatter={(value) => `${value.toLocaleString()} lots`}
                    />
                  }
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="approved"
                  name="Approved"
                  stackId="lots"
                  fill={COLORS.approved}
                  radius={[4, 0, 0, 4]}
                />
                <Bar dataKey="rejected" name="Rejected" stackId="lots" fill={COLORS.rejected} />
                <Bar
                  dataKey="noBidder"
                  name="No bidder"
                  stackId="lots"
                  fill={COLORS.noBidder}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No disposal lots recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Revenue by bid type"
          className="xl:col-span-2"
          description="Open versus closed batches for each revenue stream."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={bidTypeChartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={axisTick()} tickLine={false} axisLine={false} />
              <YAxis
                tick={<MoneyTick />}
                tickLine={false}
                axisLine={false}
                width={64}
              />
              <Tooltip
                cursor={{ fill: "var(--secondary)" }}
                content={<ChartTooltipContent />}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="disposal" name="Disposal" fill={COLORS.open} radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="bidDocument"
                name="Bid document"
                fill={COLORS.bidDocument}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Top batches by revenue"
          className="xl:col-span-2"
          description="The 8 highest-earning batches across both revenue streams."
        >
          {topBatches.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={topBatches}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  tick={<MoneyTick />}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  width={160}
                />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  content={<ChartTooltipContent />}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="disposal"
                  name="Disposal"
                  stackId="top"
                  fill={COLORS.disposal}
                  radius={[4, 0, 0, 4]}
                />
                <Bar
                  dataKey="bidDocument"
                  name="Bid document"
                  stackId="top"
                  fill={COLORS.bidDocument}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No batches recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Revenue share by owner"
          className="xl:col-span-2"
          description="Treemap of combined revenue; each tile is one product owner."
        >
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={ownerTreemapData}
              dataKey="size"
              nameKey="name"
              aspectRatio={4 / 3}
              stroke="var(--background)"
              content={(props: TreemapNode) => <TreemapCell {...props} />}
            >
              <Tooltip content={<ChartTooltipContent />} />
            </Treemap>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Disposal revenue distribution"
          className="xl:col-span-2"
          description="How many batches fall into each revenue range."
        >
          {disposalHistogram.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={disposalHistogram}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="range"
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  content={
                    <ChartTooltipContent
                      valueFormatter={(value) => `${value} batches`}
                    />
                  }
                />
                <Bar
                  dataKey="count"
                  name="Batches"
                  fill={COLORS.disposal}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No disposal revenue recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="VAT impact"
          className="xl:col-span-2"
          description={`Recorded vs VAT-inclusive disposal revenue (${Math.round(
            VAT_RATE * 100,
          )}%, open batches only).`}
        >
          {vatChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={vatChartData}
                margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  tick={<MoneyTick />}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  width={160}
                />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  content={<ChartTooltipContent />}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="recorded"
                  name="Recorded"
                  fill={COLORS.disposal}
                  radius={[4, 0, 0, 4]}
                />
                <Bar
                  dataKey="withVat"
                  name="With VAT (open)"
                  fill={COLORS.bidDocument}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="flex h-full items-center justify-center text-body-s text-muted-foreground">
              No disposal revenue recorded yet.
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="Revenue by project manager"
          description="Disposal and bid document revenue per manager. Click a bar to filter."
          className="xl:col-span-2"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={managerChartData}
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                horizontal={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis type="number" tick={<MoneyTick />} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={axisTick()}
                tickLine={false}
                axisLine={false}
                width={160}
              />
              <Tooltip
                cursor={{ fill: "var(--secondary)" }}
                content={<ChartTooltipContent />}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="disposal"
                name="Disposal"
                stackId="manager"
                fill={COLORS.disposal}
                radius={[4, 0, 0, 4]}
                cursor="pointer"
                onClick={(entry) => {
                  const managerId = (entry as { managerId?: string } | null)
                    ?.managerId;
                  if (managerId) {
                    selectManager(managerId);
                  }
                }}
              />
              <Bar
                dataKey="bidDocument"
                name="Bid document"
                stackId="manager"
                fill={COLORS.bidDocument}
                radius={[0, 4, 4, 0]}
                cursor="pointer"
                onClick={(entry) => {
                  const managerId = (entry as { managerId?: string } | null)
                    ?.managerId;
                  if (managerId) {
                    selectManager(managerId);
                  }
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

      </div>

    </div>
  );
}
