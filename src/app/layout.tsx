import type { Metadata } from "next";

import { Toaster } from "@/components/ui/sonner";
import { getSessionUser } from "@/lib/actions/auth.actions";
import { WelcomeDialog } from "@/components/shared/WelcomeDialog";
import "./globals.css";

const helveticaFamily = '"Helvetica Neue", Helvetica, Arial, sans-serif';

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
      className="h-full antialiased scroll-smooth"
      style={{
        '--font-sans': helveticaFamily,
        '--font-heading': helveticaFamily,
      } as React.CSSProperties}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans selection:bg-primary/20 selection:text-primary bg-background" suppressHydrationWarning>
        <div className="fixed inset-0 -z-10 bg-background"></div>
        {needsName ? <WelcomeDialog /> : children}
        <Toaster />
      </body>
    </html>
  );
}
