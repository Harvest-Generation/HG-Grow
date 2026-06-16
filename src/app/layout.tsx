import type { Metadata } from "next";
import { Nunito, Quicksand } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { getSessionUser } from "@/lib/actions/auth.actions";
import { WelcomeDialog } from "@/components/shared/WelcomeDialog";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-sans",
  subsets: ["latin"],
});

const quicksand = Quicksand({
  variable: "--font-heading",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Harvest Generation | Discipleship Platform",
  description: "Harvest Generation Church - Bible study progression and learner management.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const sessionUser = await getSessionUser();
  const needsName = sessionUser.success && !sessionUser.data?.fullName;
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${quicksand.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans selection:bg-blue-500/30 selection:text-blue-900 bg-slate-50" suppressHydrationWarning>
        <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-100/40 via-slate-50 to-white"></div>
        {children}
        <Toaster />
        {needsName && <WelcomeDialog />}
      </body>
    </html>
  );
}
