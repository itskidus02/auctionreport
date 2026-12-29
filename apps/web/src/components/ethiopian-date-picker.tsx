"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@auctionreport/ui/components/popover";
import { cn } from "@auctionreport/ui/lib/utils";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import {
  ETHIOPIAN_DATE_FORMAT_OPTIONS,
  ETHIOPIAN_MONTHS,
  ETHIOPIAN_WEEKDAYS,
  GREGORIAN_DATE_FORMAT_OPTIONS,
  GREGORIAN_MONTHS,
  GREGORIAN_WEEKDAYS,
  type CalendarSystem,
  type EthiopianDate,
  type EthiopianDateFormat,
  type GregorianDateFormat,
  ethiopianToGregorian,
  ethiopianToJdn,
  formatEthiopianDate,
  formatEthiopianMonthRangeForGregorian,
  formatGregorianDate,
  formatGregorianFull,
  formatGregorianMonthRange,
  formatGregorianMonthShort,
  getEthiopianDayOfWeek,
  getEthiopianDaysInMonth,
  getEthiopianEvangelist,
  getEthiopianMonthInfo,
  getGregorianDaysInMonth,
  getGregorianMonthInfo,
  getTodayEthiopian,
  gregorianToEthiopian,
  isEthiopianLeapYear,
  isGregorianLeapYear,
  isSameEthiopianDate,
  isSameGregorianDate,
  jdnToEthiopian,
  parseLetterDate,
  shiftEthiopianMonth,
  shiftGregorianMonth,
} from "@/lib/ethiopian-calendar";

type PickerView = "days" | "months" | "years";

type EthiopianCell = {
  key: string;
  date: EthiopianDate;
  gregorian: Date;
  subLabel: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
};

type GregorianCell = {
  key: string;
  date: Date;
  ethiopian: EthiopianDate;
  subLabel: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
};

const YEAR_PAGE_SIZE = 12;

function getEthiopianYearPageStart(year: number): number {
  return Math.floor((year - 4) / YEAR_PAGE_SIZE) * YEAR_PAGE_SIZE + 4;
}

function getGregorianYearPageStart(year: number): number {
  return Math.floor((year - 2) / YEAR_PAGE_SIZE) * YEAR_PAGE_SIZE + 2;
}

function buildEthiopianMonthGrid(
  viewYear: number,
  viewMonth: number,
  selected: EthiopianDate | null,
  today: EthiopianDate,
): EthiopianCell[] {
  const daysInMonth = getEthiopianDaysInMonth(viewYear, viewMonth);
  const firstWeekday = getEthiopianDayOfWeek({
    year: viewYear,
    month: viewMonth,
    day: 1,
  });

  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const firstJdn = ethiopianToJdn({ year: viewYear, month: viewMonth, day: 1 });
  const cells: EthiopianCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const jdn = firstJdn - firstWeekday + i;
    const eth = jdnToEthiopian(jdn);
    const greg = ethiopianToGregorian(eth);
    const isCurrentMonth = eth.year === viewYear && eth.month === viewMonth;
    const isBoundary =
      greg.getDate() === 1 || (isCurrentMonth && eth.day === 1);

    cells.push({
      key: `ec-${eth.year}-${eth.month}-${eth.day}`,
      date: eth,
      gregorian: greg,
      subLabel: isBoundary
        ? `${formatGregorianMonthShort(greg)} ${greg.getDate()}`
        : String(greg.getDate()),
      isCurrentMonth,
      isToday: isSameEthiopianDate(eth, today),
      isSelected: isSameEthiopianDate(eth, selected),
    });
  }

  return cells;
}

function buildGregorianMonthGrid(
  viewYear: number,
  viewMonth: number,
  selected: Date | null,
  today: Date,
): GregorianCell[] {
  const daysInMonth = getGregorianDaysInMonth(viewYear, viewMonth);
  const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const cells: GregorianCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const greg = new Date(viewYear, viewMonth - 1, 1 - firstWeekday + i);
    const eth = gregorianToEthiopian(greg);
    const isCurrentMonth =
      greg.getFullYear() === viewYear && greg.getMonth() + 1 === viewMonth;
    const isBoundary = eth.day === 1 || (isCurrentMonth && greg.getDate() === 1);

    cells.push({
      key: `gc-${greg.getFullYear()}-${greg.getMonth() + 1}-${greg.getDate()}`,
      date: greg,
      ethiopian: eth,
      subLabel: isBoundary
        ? `${getEthiopianMonthInfo(eth.month).shortEnglish} ${eth.day}`
        : String(eth.day),
      isCurrentMonth,
      isToday: isSameGregorianDate(greg, today),
      isSelected: isSameGregorianDate(greg, selected),
    });
  }

  return cells;
}

/** Dual Ethiopian (E.C.) and Gregorian (G.C.) calendar date picker. */
export function EthiopianDatePicker({
  id,
  value,
  onChange,
  className,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (formatted: string) => void;
  className?: string;
  disabled?: boolean;
}) {
  const todayGregorian = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayEthiopian = useMemo(() => getTodayEthiopian(), []);
  const parsed = useMemo(() => parseLetterDate(value), [value]);

  const [open, setOpen] = useState(false);
  const [calendar, setCalendar] = useState<CalendarSystem>(
    () => parsed?.calendar ?? "ec",
  );
  const [view, setView] = useState<PickerView>("days");

  const [ecFormat, setEcFormat] = useState<EthiopianDateFormat>(
    () => parsed?.ecFormat ?? "standard",
  );
  const [gcFormat, setGcFormat] = useState<GregorianDateFormat>(
    () => parsed?.gcFormat ?? "standard",
  );

  const [ecViewYear, setEcViewYear] = useState<number>(
    () => parsed?.ethiopian.year ?? todayEthiopian.year,
  );
  const [ecViewMonth, setEcViewMonth] = useState<number>(
    () => parsed?.ethiopian.month ?? todayEthiopian.month,
  );
  const [ecYearPageStart, setEcYearPageStart] = useState<number>(() =>
    getEthiopianYearPageStart(parsed?.ethiopian.year ?? todayEthiopian.year),
  );

  const [gcViewYear, setGcViewYear] = useState<number>(
    () => parsed?.gregorian.getFullYear() ?? todayGregorian.getFullYear(),
  );
  const [gcViewMonth, setGcViewMonth] = useState<number>(
    () => (parsed?.gregorian.getMonth() ?? todayGregorian.getMonth()) + 1,
  );
  const [gcYearPageStart, setGcYearPageStart] = useState<number>(() =>
    getGregorianYearPageStart(
      parsed?.gregorian.getFullYear() ?? todayGregorian.getFullYear(),
    ),
  );

  const gridRef = useRef<HTMLDivElement>(null);

  const activeCalendar: CalendarSystem = open
    ? calendar
    : (parsed?.calendar ?? calendar);

  const selectedEc = parsed?.ethiopian ?? null;
  const selectedGc = parsed?.gregorian ?? null;

  // Sync calendar system, viewed month/year, and format when opening so direct
  // edits made on the A4 letter sheet are reflected without resetting browsing.
  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setView("days");
      if (parsed) {
        setCalendar(parsed.calendar);
        setEcViewYear(parsed.ethiopian.year);
        setEcViewMonth(parsed.ethiopian.month);
        setEcYearPageStart(getEthiopianYearPageStart(parsed.ethiopian.year));
        setGcViewYear(parsed.gregorian.getFullYear());
        setGcViewMonth(parsed.gregorian.getMonth() + 1);
        setGcYearPageStart(
          getGregorianYearPageStart(parsed.gregorian.getFullYear()),
        );
        if (parsed.ecFormat) setEcFormat(parsed.ecFormat);
        if (parsed.gcFormat) setGcFormat(parsed.gcFormat);
      } else {
        setEcViewYear(todayEthiopian.year);
        setEcViewMonth(todayEthiopian.month);
        setEcYearPageStart(getEthiopianYearPageStart(todayEthiopian.year));
        setGcViewYear(todayGregorian.getFullYear());
        setGcViewMonth(todayGregorian.getMonth() + 1);
        setGcYearPageStart(
          getGregorianYearPageStart(todayGregorian.getFullYear()),
        );
      }
    }
    setOpen(nextOpen);
  }

  function handleCalendarSwitch(next: CalendarSystem) {
    if (next === calendar) return;
    setCalendar(next);
    setView("days");

    const baseEc = selectedEc ?? todayEthiopian;
    const baseGc = selectedGc ?? todayGregorian;

    if (next === "ec") {
      setEcViewYear(baseEc.year);
      setEcViewMonth(baseEc.month);
      setEcYearPageStart(getEthiopianYearPageStart(baseEc.year));
      onChange(formatEthiopianDate(baseEc, ecFormat));
    } else {
      setGcViewYear(baseGc.getFullYear());
      setGcViewMonth(baseGc.getMonth() + 1);
      setGcYearPageStart(getGregorianYearPageStart(baseGc.getFullYear()));
      onChange(formatGregorianDate(baseGc, gcFormat));
    }
  }

  const ecCells = useMemo(
    () =>
      buildEthiopianMonthGrid(
        ecViewYear,
        ecViewMonth,
        selectedEc,
        todayEthiopian,
      ),
    [ecViewYear, ecViewMonth, selectedEc, todayEthiopian],
  );

  const gcCells = useMemo(
    () =>
      buildGregorianMonthGrid(
        gcViewYear,
        gcViewMonth,
        selectedGc,
        todayGregorian,
      ),
    [gcViewYear, gcViewMonth, selectedGc, todayGregorian],
  );

  const ecMonthInfo = getEthiopianMonthInfo(ecViewMonth);
  const ecEvangelist = getEthiopianEvangelist(ecViewYear);
  const ecIsLeap = isEthiopianLeapYear(ecViewYear);
  const ecPagumeDays = getEthiopianDaysInMonth(ecViewYear, 13);
  const ecGregorianRange = useMemo(
    () => formatGregorianMonthRange(ecViewYear, ecViewMonth),
    [ecViewYear, ecViewMonth],
  );

  const gcMonthInfo = getGregorianMonthInfo(gcViewMonth);
  const gcIsLeap = isGregorianLeapYear(gcViewYear);
  const gcEthiopianRange = useMemo(
    () => formatEthiopianMonthRangeForGregorian(gcViewYear, gcViewMonth),
    [gcViewYear, gcViewMonth],
  );

  function selectEthiopianDate(next: EthiopianDate) {
    onChange(formatEthiopianDate(next, ecFormat));
    setEcViewYear(next.year);
    setEcViewMonth(next.month);
    const greg = ethiopianToGregorian(next);
    setGcViewYear(greg.getFullYear());
    setGcViewMonth(greg.getMonth() + 1);
    setOpen(false);
  }

  function selectGregorianDate(next: Date) {
    onChange(formatGregorianDate(next, gcFormat));
    setGcViewYear(next.getFullYear());
    setGcViewMonth(next.getMonth() + 1);
    const eth = gregorianToEthiopian(next);
    setEcViewYear(eth.year);
    setEcViewMonth(eth.month);
    setOpen(false);
  }

  function handleSelectToday() {
    if (calendar === "ec") {
      selectEthiopianDate(todayEthiopian);
    } else {
      selectGregorianDate(todayGregorian);
    }
  }

  function handlePrev() {
    if (calendar === "ec") {
      if (view === "days") {
        const prev = shiftEthiopianMonth(ecViewYear, ecViewMonth, -1);
        setEcViewYear(prev.year);
        setEcViewMonth(prev.month);
      } else if (view === "months") {
        setEcViewYear((y) => y - 1);
      } else {
        setEcYearPageStart((s) => s - YEAR_PAGE_SIZE);
      }
    } else if (view === "days") {
      const prev = shiftGregorianMonth(gcViewYear, gcViewMonth, -1);
      setGcViewYear(prev.year);
      setGcViewMonth(prev.month);
    } else if (view === "months") {
      setGcViewYear((y) => y - 1);
    } else {
      setGcYearPageStart((s) => s - YEAR_PAGE_SIZE);
    }
  }

  function handleNext() {
    if (calendar === "ec") {
      if (view === "days") {
        const next = shiftEthiopianMonth(ecViewYear, ecViewMonth, 1);
        setEcViewYear(next.year);
        setEcViewMonth(next.month);
      } else if (view === "months") {
        setEcViewYear((y) => y + 1);
      } else {
        setEcYearPageStart((s) => s + YEAR_PAGE_SIZE);
      }
    } else if (view === "days") {
      const next = shiftGregorianMonth(gcViewYear, gcViewMonth, 1);
      setGcViewYear(next.year);
      setGcViewMonth(next.month);
    } else if (view === "months") {
      setGcViewYear((y) => y + 1);
    } else {
      setGcYearPageStart((s) => s + YEAR_PAGE_SIZE);
    }
  }

  function handleEthiopianDayKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    date: EthiopianDate,
  ) {
    let delta = 0;
    if (event.key === "ArrowLeft") delta = -1;
    else if (event.key === "ArrowRight") delta = 1;
    else if (event.key === "ArrowUp") delta = -7;
    else if (event.key === "ArrowDown") delta = 7;
    else return;

    event.preventDefault();
    const target = jdnToEthiopian(ethiopianToJdn(date) + delta);
    if (target.year !== ecViewYear || target.month !== ecViewMonth) {
      setEcViewYear(target.year);
      setEcViewMonth(target.month);
    }
    const targetKey = `ec-${target.year}-${target.month}-${target.day}`;
    window.requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-cell-date="${targetKey}"]`)
        ?.focus();
    });
  }

  function handleGregorianDayKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    date: Date,
  ) {
    let delta = 0;
    if (event.key === "ArrowLeft") delta = -1;
    else if (event.key === "ArrowRight") delta = 1;
    else if (event.key === "ArrowUp") delta = -7;
    else if (event.key === "ArrowDown") delta = 7;
    else return;

    event.preventDefault();
    const target = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + delta,
    );
    if (
      target.getFullYear() !== gcViewYear ||
      target.getMonth() + 1 !== gcViewMonth
    ) {
      setGcViewYear(target.getFullYear());
      setGcViewMonth(target.getMonth() + 1);
    }
    const targetKey = `gc-${target.getFullYear()}-${target.getMonth() + 1}-${target.getDate()}`;
    window.requestAnimationFrame(() => {
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-cell-date="${targetKey}"]`)
        ?.focus();
    });
  }

  const triggerTitle =
    selectedEc && selectedGc
      ? activeCalendar === "ec"
        ? `${value} (E.C.) · G.C. ${formatGregorianFull(selectedGc)}`
        : `${value} (G.C.) · E.C. ${formatEthiopianDate(selectedEc, "standard")}`
      : value || "Select date";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            id={id}
            type="button"
            disabled={disabled}
            title={triggerTitle}
            aria-label={`Letter date (${activeCalendar === "ec" ? "Ethiopian" : "Gregorian"}): ${value || "not set"}`}
            className={cn(
              "flex h-9 w-full min-w-0 items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 text-left text-sm text-foreground transition-colors outline-none hover:border-ring/50 hover:bg-secondary/40 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50",
              open && "border-ring ring-2 ring-ring/20",
              className,
            )}
          />
        }
      >
        <CalendarDays
          aria-hidden="true"
          className="size-4 shrink-0 text-primary"
        />
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !value && "text-muted-foreground",
          )}
        >
          {value || "Select date"}
        </span>
        <span className="shrink-0 rounded bg-accent px-1 py-0.5 text-[10px] font-semibold leading-none text-accent-foreground">
          {activeCalendar === "ec" ? "EC" : "GC"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[324px] overflow-hidden rounded-xl border border-border bg-popover p-0 shadow-xl"
      >
        {/* Calendar System Switcher */}
        <div className="border-b border-border bg-secondary/50 p-2">
          <div
            role="group"
            aria-label="Calendar system"
            className="grid grid-cols-2 gap-1 rounded-lg bg-secondary p-0.5"
          >
            <button
              type="button"
              aria-pressed={calendar === "ec"}
              onClick={() => handleCalendarSwitch("ec")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                calendar === "ec"
                  ? "bg-background text-primary shadow-xs ring-1 ring-border/80"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>E.C.</span>
              <span
                className={cn(
                  "text-[11px] font-normal",
                  calendar === "ec"
                    ? "text-foreground/75"
                    : "text-muted-foreground",
                )}
              >
                Ethiopian
              </span>
            </button>
            <button
              type="button"
              aria-pressed={calendar === "gc"}
              onClick={() => handleCalendarSwitch("gc")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                calendar === "gc"
                  ? "bg-background text-primary shadow-xs ring-1 ring-border/80"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span>G.C.</span>
              <span
                className={cn(
                  "text-[11px] font-normal",
                  calendar === "gc"
                    ? "text-foreground/75"
                    : "text-muted-foreground",
                )}
              >
                Gregorian
              </span>
            </button>
          </div>
        </div>

        {/* Header */}
        <div className="border-b border-border bg-card px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={
                view === "days"
                  ? "Previous month"
                  : view === "months"
                    ? "Previous year"
                    : "Previous 12 years"
              }
              className="flex size-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>

            <div className="flex min-w-0 items-center justify-center gap-1">
              {view === "years" ? (
                <span className="px-2 py-1 text-sm font-semibold tabular-nums text-foreground">
                  {calendar === "ec"
                    ? `${ecYearPageStart} – ${ecYearPageStart + YEAR_PAGE_SIZE - 1} ዓ.ም`
                    : `${gcYearPageStart} – ${gcYearPageStart + YEAR_PAGE_SIZE - 1}`}
                </span>
              ) : (
                <>
                  {view === "days" ? (
                    <button
                      type="button"
                      onClick={() => setView("months")}
                      aria-label="Choose month"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
                    >
                      <span>
                        {calendar === "ec"
                          ? ecMonthInfo.amharic
                          : gcMonthInfo.full}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className="size-3.5 text-muted-foreground"
                      />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      if (calendar === "ec") {
                        setEcYearPageStart(getEthiopianYearPageStart(ecViewYear));
                      } else {
                        setGcYearPageStart(getGregorianYearPageStart(gcViewYear));
                      }
                      setView("years");
                    }}
                    aria-label="Choose year"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
                  >
                    <span>{calendar === "ec" ? ecViewYear : gcViewYear}</span>
                    {view === "months" && calendar === "ec" ? (
                      <span className="text-xs font-medium text-muted-foreground">
                        ዓ.ም
                      </span>
                    ) : null}
                    <ChevronDown
                      aria-hidden="true"
                      className="size-3.5 text-muted-foreground"
                    />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleNext}
              aria-label={
                view === "days"
                  ? "Next month"
                  : view === "months"
                    ? "Next year"
                    : "Next 12 years"
              }
              className="flex size-8 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>

          <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            {calendar === "ec" ? (
              view === "days" ? (
                <>
                  <span className="tabular-nums">{ecGregorianRange}</span>
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span
                    title={`Year of ${ecEvangelist.english}${ecIsLeap ? " (Leap year)" : ""}`}
                  >
                    {ecViewMonth === 13
                      ? ecIsLeap
                        ? "6 days · Leap"
                        : "5 days"
                      : `ዘመነ ${ecEvangelist.amharic}`}
                  </span>
                </>
              ) : view === "months" ? (
                <span>
                  {ecMonthInfo.english} · ዘመነ {ecEvangelist.amharic}
                  {ecIsLeap ? " (Leap year)" : ""}
                </span>
              ) : (
                <span>Select Ethiopian year (ዓ.ም)</span>
              )
            ) : view === "days" ? (
              <span className="tabular-nums">{gcEthiopianRange}</span>
            ) : view === "months" ? (
              <span>
                {gcViewYear}
                {gcIsLeap ? " · Leap year (366 days)" : " · 365 days"}
              </span>
            ) : (
              <span>Select Gregorian year (G.C.)</span>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-2.5">
          {calendar === "ec" ? (
            view === "days" ? (
              <>
                <div className="mb-1 grid grid-cols-7 gap-0.5">
                  {ETHIOPIAN_WEEKDAYS.map((weekday) => (
                    <div
                      key={weekday.index}
                      title={`${weekday.fullAmharic} (${weekday.english})`}
                      className={cn(
                        "flex h-7 items-center justify-center text-[11px] font-medium",
                        weekday.index === 0
                          ? "text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {weekday.shortAmharic}
                    </div>
                  ))}
                </div>

                <div ref={gridRef} className="grid grid-cols-7 gap-0.5">
                  {ecCells.map((cell) => {
                    const cellMonth = getEthiopianMonthInfo(cell.date.month);
                    const ariaLabel = `${cell.date.day} ${cellMonth.amharic} ${cell.date.year} (${formatGregorianFull(cell.gregorian)})`;

                    return (
                      <button
                        key={cell.key}
                        type="button"
                        data-cell-date={cell.key}
                        aria-label={ariaLabel}
                        aria-pressed={cell.isSelected}
                        title={ariaLabel}
                        onClick={() => selectEthiopianDate(cell.date)}
                        onKeyDown={(event) =>
                          handleEthiopianDayKeyDown(event, cell.date)
                        }
                        className={cn(
                          "relative flex h-10 flex-col items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                          cell.isSelected
                            ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary/95"
                            : cell.isToday
                              ? "bg-accent/70 font-semibold text-accent-foreground ring-1 ring-inset ring-primary/40 hover:bg-accent"
                              : cell.isCurrentMonth
                                ? "text-foreground hover:bg-secondary"
                                : "text-muted-foreground/45 hover:bg-secondary/70 hover:text-foreground",
                        )}
                      >
                        <span className="text-[13px] leading-none font-medium tabular-nums">
                          {cell.date.day}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 text-[9px] leading-none tabular-nums",
                            cell.isSelected
                              ? "text-primary-foreground/80"
                              : cell.isToday
                                ? "text-primary/80"
                                : cell.isCurrentMonth
                                  ? "text-muted-foreground"
                                  : "text-muted-foreground/40",
                          )}
                        >
                          {cell.subLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : view === "months" ? (
              <div className="space-y-1.5 py-0.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {ETHIOPIAN_MONTHS.slice(0, 12).map((month) => {
                    const isActive = month.number === ecViewMonth;
                    const isCurrent =
                      ecViewYear === todayEthiopian.year &&
                      month.number === todayEthiopian.month;

                    return (
                      <button
                        key={month.number}
                        type="button"
                        onClick={() => {
                          setEcViewMonth(month.number);
                          setView("days");
                        }}
                        className={cn(
                          "flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                          isActive
                            ? "border-primary bg-primary text-primary-foreground shadow-xs"
                            : isCurrent
                              ? "border-primary/40 bg-accent/60 text-accent-foreground hover:bg-accent"
                              : "border-transparent bg-secondary/40 text-foreground hover:border-border hover:bg-secondary",
                        )}
                      >
                        <span className="text-[13px] font-semibold leading-tight">
                          {month.amharic}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 text-[10px] leading-tight",
                            isActive
                              ? "text-primary-foreground/80"
                              : "text-muted-foreground",
                          )}
                        >
                          {String(month.number).padStart(2, "0")} ·{" "}
                          {month.shortEnglish}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* 13th month: Pagume */}
                <button
                  type="button"
                  onClick={() => {
                    setEcViewMonth(13);
                    setView("days");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                    ecViewMonth === 13
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : ecViewYear === todayEthiopian.year &&
                          todayEthiopian.month === 13
                        ? "border-primary/40 bg-accent/60 text-accent-foreground hover:bg-accent"
                        : "border-dashed border-border bg-secondary/35 text-foreground hover:border-primary/50 hover:bg-secondary",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-[11px] font-semibold tabular-nums",
                        ecViewMonth === 13
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      13
                    </span>
                    <span className="text-[13px] font-semibold">ጳጉሜን</span>
                    <span
                      className={cn(
                        "text-[11px]",
                        ecViewMonth === 13
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      Pagume
                    </span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-medium",
                      ecViewMonth === 13
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : ecIsLeap
                          ? "bg-accent text-accent-foreground"
                          : "bg-background text-muted-foreground",
                    )}
                  >
                    {ecPagumeDays} days{ecIsLeap ? " · Leap" : ""}
                  </span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 py-0.5">
                {Array.from({ length: YEAR_PAGE_SIZE }, (_, idx) => {
                  const year = ecYearPageStart + idx;
                  const yearEv = getEthiopianEvangelist(year);
                  const yearLeap = isEthiopianLeapYear(year);
                  const isActive = year === ecViewYear;
                  const isCurrent = year === todayEthiopian.year;

                  return (
                    <button
                      key={year}
                      type="button"
                      onClick={() => {
                        setEcViewYear(year);
                        setView("days");
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        isActive
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : isCurrent
                            ? "border-primary/40 bg-accent/60 text-accent-foreground hover:bg-accent"
                            : "border-transparent bg-secondary/40 text-foreground hover:border-border hover:bg-secondary",
                      )}
                    >
                      <span className="text-sm font-semibold tabular-nums leading-tight">
                        {year}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 text-[10px] leading-tight",
                          isActive
                            ? "text-primary-foreground/80"
                            : "text-muted-foreground",
                        )}
                      >
                        {yearEv.amharic}
                        {yearLeap ? " · 6" : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          ) : view === "days" ? (
            <>
              <div className="mb-1 grid grid-cols-7 gap-0.5">
                {GREGORIAN_WEEKDAYS.map((weekday) => (
                  <div
                    key={weekday.index}
                    title={weekday.full}
                    className={cn(
                      "flex h-7 items-center justify-center text-[11px] font-medium",
                      weekday.index === 0
                        ? "text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {weekday.short}
                  </div>
                ))}
              </div>

              <div ref={gridRef} className="grid grid-cols-7 gap-0.5">
                {gcCells.map((cell) => {
                  const ecLabel = formatEthiopianDate(
                    cell.ethiopian,
                    "standard",
                  );
                  const ariaLabel = `${formatGregorianFull(cell.date)} (${ecLabel} E.C.)`;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      data-cell-date={cell.key}
                      aria-label={ariaLabel}
                      aria-pressed={cell.isSelected}
                      title={ariaLabel}
                      onClick={() => selectGregorianDate(cell.date)}
                      onKeyDown={(event) =>
                        handleGregorianDayKeyDown(event, cell.date)
                      }
                      className={cn(
                        "relative flex h-10 flex-col items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                        cell.isSelected
                          ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary/95"
                          : cell.isToday
                            ? "bg-accent/70 font-semibold text-accent-foreground ring-1 ring-inset ring-primary/40 hover:bg-accent"
                            : cell.isCurrentMonth
                              ? "text-foreground hover:bg-secondary"
                              : "text-muted-foreground/45 hover:bg-secondary/70 hover:text-foreground",
                      )}
                    >
                      <span className="text-[13px] leading-none font-medium tabular-nums">
                        {cell.date.getDate()}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 text-[9px] leading-none tabular-nums",
                          cell.isSelected
                            ? "text-primary-foreground/80"
                            : cell.isToday
                              ? "text-primary/80"
                              : cell.isCurrentMonth
                                ? "text-muted-foreground"
                                : "text-muted-foreground/40",
                        )}
                      >
                        {cell.subLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : view === "months" ? (
            <div className="grid grid-cols-3 gap-1.5 py-0.5">
              {GREGORIAN_MONTHS.map((month) => {
                const isActive = month.number === gcViewMonth;
                const isCurrent =
                  gcViewYear === todayGregorian.getFullYear() &&
                  month.number === todayGregorian.getMonth() + 1;

                return (
                  <button
                    key={month.number}
                    type="button"
                    onClick={() => {
                      setGcViewMonth(month.number);
                      setView("days");
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-lg border px-2 py-3 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      isActive
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : isCurrent
                          ? "border-primary/40 bg-accent/60 text-accent-foreground hover:bg-accent"
                          : "border-transparent bg-secondary/40 text-foreground hover:border-border hover:bg-secondary",
                    )}
                  >
                    <span className="text-[13px] font-semibold leading-tight">
                      {month.short}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 text-[10px] leading-tight tabular-nums",
                        isActive
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      {String(month.number).padStart(2, "0")} ·{" "}
                      {getGregorianDaysInMonth(gcViewYear, month.number)}d
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 py-0.5">
              {Array.from({ length: YEAR_PAGE_SIZE }, (_, idx) => {
                const year = gcYearPageStart + idx;
                const yearLeap = isGregorianLeapYear(year);
                const isActive = year === gcViewYear;
                const isCurrent = year === todayGregorian.getFullYear();

                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => {
                      setGcViewYear(year);
                      setView("days");
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                      isActive
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : isCurrent
                          ? "border-primary/40 bg-accent/60 text-accent-foreground hover:bg-accent"
                          : "border-transparent bg-secondary/40 text-foreground hover:border-border hover:bg-secondary",
                    )}
                  >
                    <span className="text-sm font-semibold tabular-nums leading-tight">
                      {year}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 text-[10px] leading-tight",
                        isActive
                          ? "text-primary-foreground/80"
                          : "text-muted-foreground",
                      )}
                    >
                      {yearLeap ? "Leap · 366" : "365 days"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="space-y-2 border-t border-border bg-secondary/40 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 truncate text-[11px] text-muted-foreground">
              {calendar === "ec" ? (
                selectedGc ? (
                  <>
                    <span className="font-medium text-foreground/80">G.C.</span>{" "}
                    <span className="tabular-nums">
                      {formatGregorianFull(selectedGc)}
                    </span>
                  </>
                ) : (
                  <span>
                    Today: {formatEthiopianDate(todayEthiopian, "standard")}
                  </span>
                )
              ) : selectedEc ? (
                <>
                  <span className="font-medium text-foreground/80">E.C.</span>{" "}
                  <span>{formatEthiopianDate(selectedEc, "standard")}</span>
                </>
              ) : (
                <span>
                  Today: {formatGregorianDate(todayGregorian, "standard")}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleSelectToday}
              className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:outline-none"
            >
              {calendar === "ec" ? "ዛሬ · Today" : "Today"}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Format
            </span>
            <div className="grid flex-1 grid-cols-3 gap-1 rounded-lg bg-background p-0.5 ring-1 ring-border">
              {calendar === "ec"
                ? ETHIOPIAN_DATE_FORMAT_OPTIONS.map((option) => {
                    const sample = formatEthiopianDate(
                      selectedEc ?? todayEthiopian,
                      option.id,
                    );
                    const isActive = ecFormat === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        title={sample}
                        aria-pressed={isActive}
                        onClick={() => {
                          setEcFormat(option.id);
                          onChange(
                            formatEthiopianDate(
                              selectedEc ?? todayEthiopian,
                              option.id,
                            ),
                          );
                        }}
                        className={cn(
                          "rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-2xs"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })
                : GREGORIAN_DATE_FORMAT_OPTIONS.map((option) => {
                    const sample = formatGregorianDate(
                      selectedGc ?? todayGregorian,
                      option.id,
                    );
                    const isActive = gcFormat === option.id;

                    return (
                      <button
                        key={option.id}
                        type="button"
                        title={sample}
                        aria-pressed={isActive}
                        onClick={() => {
                          setGcFormat(option.id);
                          onChange(
                            formatGregorianDate(
                              selectedGc ?? todayGregorian,
                              option.id,
                            ),
                          );
                        }}
                        className={cn(
                          "rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-2xs"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
