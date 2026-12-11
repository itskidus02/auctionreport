import type { Metadata } from "next";
import { Poppins } from "next/font/google";

import "../index.css";
import ConditionalFooter from "@/components/conditional-footer";
import Header from "@/components/header";
import Providers from "@/components/providers";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Auction Report",
    template: "%s · Auction Report",
  },
  description:
    "Bring every auction, lot, and report into one clear workspace. Sign in with Google to get started.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${poppins.variable} antialiased`}>
        <Providers>
          <div className="flex min-h-svh flex-col">
            <Header />
            <div className="flex flex-1 flex-col">{children}</div>
            <ConditionalFooter />
          </div>
        </Providers>
      </body>
    </html>
  );
}
