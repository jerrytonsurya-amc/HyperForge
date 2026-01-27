
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { PenSquare } from "lucide-react";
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
          <PenSquare className="h-10 w-10" />
          <span className="text-3xl font-semibold">HyperForge</span>
        </Link>
        <p className="text-muted-foreground text-center">AI assistant</p>
      </div>
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
