import { cn } from "@auctionreport/ui/lib/utils";

interface AuctionIconProps {
  className?: string;
  /**
   * Explicit dimensions for nested SVG contexts (axis ticks, treemap labels),
   * where CSS size utilities on an inner <svg> are not reliable.
   */
  width?: number;
  height?: number;
}

/**
 * Custom auction brand icon used wherever money is displayed. Uses
 * `currentColor` so it inherits Tailwind text-* colour classes.
 */
export function FintrackIcon({ className, width, height }: AuctionIconProps) {
  return (
    <svg
      // Tight viewBox: paths span x:134-341, y:119-336 + half stroke-width (21px) padding
      viewBox="113 98 249 259"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      width={width}
      height={height}
      className={cn("inline-block", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={44}
      strokeLinecap="square"
    >
      {/* Arch / upside-down U */}
      <path d="M192 315 V205 C192 165 225 140 256 140 C287 140 320 165 320 205 V315" />
      {/* Left horizontal ticks */}
      <line x1="155" y1="235" x2="220" y2="235" />
      <line x1="155" y1="285" x2="220" y2="285" />
    </svg>
  );
}
