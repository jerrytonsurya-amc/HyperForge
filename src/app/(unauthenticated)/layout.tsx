
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Bot } from "lucide-react";
import Link from "next/link";

export default function UnauthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="mb-8 flex flex-col items-center">
        <Link href="/" className="flex items-center gap-2 text-primary font-headline mb-2">
          <Bot className="h-10 w-10" />
          <span className="text-3xl font-semibold">Textify AI Assistant</span>
        </Link>
        <p className="text-muted-foreground text-center">AI-powered toolkit for marketing professionals</p>
      </div>
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
