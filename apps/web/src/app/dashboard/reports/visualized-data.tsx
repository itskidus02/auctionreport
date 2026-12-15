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
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Boxes, FileText } from "lucide-react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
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

const currency = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
});

const compactCurrency = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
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

type TooltipEntry = {
  name?: string | number;
  value?: number | string;
  color?: string;
};

function ChartTooltipContent({
  active,
  payload,
  label,
  valueFormatter = (value: number) => currency.format(value),
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  valueFormatter?: (value: number) => string;
}) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="min-w-40 rounded-lg border border-border bg-popover px-3 py-2 text-body-xs shadow-md">
      {label !== undefined && label !== "" ? (
        <p className="mb-1 font-semibold text-foreground">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {payload.map((entry, index) => (
          <div key={`${entry.name}-${index}`} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-medium tabular-nums text-foreground">
              {typeof entry.value === "number"
                ? valueFormatter(entry.value)
                : entry.value}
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
          <text
            x={x + 8}
            y={y + 34}
            fill="var(--primary-foreground)"
            fontSize={10}
            opacity={0.85}
          >
            {compactCurrency.format(value)}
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
  description: string;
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

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length === 0) {
    return null;
  }

  const chartData = data.map((value, index) => ({ index, value }));

  return (
    <div className="h-8 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            fill={color}
            fillOpacity={0.15}
            strokeWidth={1.5}
            dot={data.length === 1 ? { r: 2, fill: color, strokeWidth: 0 } : false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  trendColor = "var(--chart-2)",
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof FileText;
  trend?: number[];
  trendColor?: string;
}) {
  return (
    <Card size="sm" className="gap-1">
      <CardHeader>
        <CardDescription className="flex items-center gap-2 text-body-xs">
          <Icon aria-hidden="true" className="size-3.5 text-primary" />
          {label}
        </CardDescription>
        <CardTitle className="text-title-s tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 text-body-xxs text-muted-foreground">
        <p>{hint}</p>
        {trend ? <Sparkline data={trend} color={trendColor} /> : null}
      </CardContent>
    </Card>
  );
}

function monthKey(value: string) {
  return value.slice(0, 7);
}

export function VisualizedData() {
  const trpc = useTRPC();

  const ownersQuery = useQuery(trpc.productOwners.list.queryOptions());
  const batchesQuery = useQuery(trpc.batches.list.queryOptions());
  const bidDocumentsQuery = useQuery(trpc.bidDocumentBatches.list.queryOptions());

  const isPending =
    ownersQuery.isPending || batchesQuery.isPending || bidDocumentsQuery.isPending;

  const owners = ownersQuery.data ?? [];
  const batches = batchesQuery.data ?? [];
  const bidDocuments = bidDocumentsQuery.data ?? [];

  if (isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  const disposalRevenue = batches.reduce((sum, batch) => sum + batch.totalRevenue, 0);
  const bidDocumentRevenue = bidDocuments.reduce((sum, batch) => sum + batch.revenue, 0);
  const totalLots = batches.reduce((sum, batch) => sum + batch.totalLots, 0);
  const totalBatches = batches.length + bidDocuments.length;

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

  const monthly = new Map<string, { disposal: number; bidDocument: number }>();

  for (const batch of batches) {
    const key = monthKey(batch.createdAt);
    const entry = monthly.get(key) ?? { disposal: 0, bidDocument: 0 };
    entry.disposal += batch.totalRevenue;
    monthly.set(key, entry);
  }

  for (const batch of bidDocuments) {
    const key = monthKey(batch.createdAt);
    const entry = monthly.get(key) ?? { disposal: 0, bidDocument: 0 };
    entry.bidDocument += batch.revenue;
    monthly.set(key, entry);
  }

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
      range: `${compactCurrency.format(index * binSize)}–${compactCurrency.format(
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

  const monthlyCounts = new Map<string, number>();
  for (const batch of [...batches, ...bidDocuments]) {
    const key = monthKey(batch.createdAt);
    monthlyCounts.set(key, (monthlyCounts.get(key) ?? 0) + 1);
  }

  const monthKeys = [...monthly.keys()].sort((a, b) => a.localeCompare(b));
  const disposalTrend = monthKeys.map((key) => monthly.get(key)?.disposal ?? 0);
  const bidDocumentTrend = monthKeys.map((key) => monthly.get(key)?.bidDocument ?? 0);
  const combinedTrend = monthKeys.map(
    (key) => (monthly.get(key)?.disposal ?? 0) + (monthly.get(key)?.bidDocument ?? 0),
  );
  const batchesTrend = monthKeys.map((key) => monthlyCounts.get(key) ?? 0);

  const vatChartData = ownerChartData
    .filter((entry) => entry.disposal > 0)
    .slice(0, 6)
    .map((entry) => ({
      name: entry.name,
      recorded: entry.disposal,
      withVat: entry.disposal * (1 + VAT_RATE),
    }));

  const bidTypeChartData = (["open", "closed"] as const).map((status) => ({
    name: status === "open" ? "Open" : "Closed",
    disposal: batches
      .filter((batch) => batch.status === status)
      .reduce((sum, batch) => sum + batch.totalRevenue, 0),
    bidDocument: bidDocuments
      .filter((batch) => batch.status === status)
      .reduce((sum, batch) => sum + batch.revenue, 0),
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Disposal revenue"
          value={compactCurrency.format(disposalRevenue)}
          hint={`${batches.length} batches · ${compactNumber.format(totalLots)} lots`}
          icon={FileText}
          trend={disposalTrend}
          trendColor={COLORS.disposal}
        />
        <KpiCard
          label="Bid document revenue"
          value={compactCurrency.format(bidDocumentRevenue)}
          hint={`${bidDocuments.length} batches · purchase × 100`}
          icon={BarChart3}
          trend={bidDocumentTrend}
          trendColor={COLORS.bidDocument}
        />
        <KpiCard
          label="Total batches"
          value={compactNumber.format(totalBatches)}
          hint={`${batches.length} disposal · ${bidDocuments.length} bid document`}
          icon={Boxes}
          trend={batchesTrend}
          trendColor="var(--chart-3)"
        />
        <KpiCard
          label="Combined revenue"
          value={compactCurrency.format(disposalRevenue + bidDocumentRevenue)}
          hint="Disposal + bid document, no VAT"
          icon={BarChart3}
          trend={combinedTrend}
          trendColor={COLORS.disposal}
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <ChartCard
          title="Combined revenue by product owner"
          description="Top 8 owners by combined disposal and bid document revenue."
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
                tick={axisTick()}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => compactCurrency.format(value)}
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
          title="Lot outcomes by owner"
          description="Approved, rejected, and no-bidder lots per product owner."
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
                tick={axisTick()}
                tickLine={false}
                axisLine={false}
                width={64}
                tickFormatter={(value: number) => compactCurrency.format(value)}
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
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => compactCurrency.format(value)}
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
          title="Revenue mix"
          description={`Disposal ${compactCurrency.format(disposalRevenue)} · Bid document ${compactCurrency.format(bidDocumentRevenue)}.`}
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
          title="Revenue share by owner"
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
          description={`Recorded vs VAT-inclusive disposal revenue (${Math.round(
            VAT_RATE * 100,
          )}%).`}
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
                  tick={axisTick()}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => compactCurrency.format(value)}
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
                  name={`With VAT (${Math.round(VAT_RATE * 100)}%)`}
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
      </div>

    </div>
  );
}
