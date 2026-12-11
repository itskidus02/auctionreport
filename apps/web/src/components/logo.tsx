import { cn } from "@auctionreport/ui/lib/utils";
import Image from "next/image";

type LogoProps = {
  className?: string;
  preload?: boolean;
};

/**
 * Company logo. The asset lives at apps/web/public/logo.png (940x290) and is
 * rendered from `/logo.png` so it can be swapped without touching code.
 */
export function Logo({ className, preload = false }: LogoProps) {
  return (
    <Image
      src="/logo.png"
      alt="Auction Report"
      width={940}
      height={290}
      preload={preload}
      className={cn("h-8 w-auto", className)}
    />
  );
}
