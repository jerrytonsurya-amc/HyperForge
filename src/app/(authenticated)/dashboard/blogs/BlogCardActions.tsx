
"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { LucideIcon } from "lucide-react"; // Import if icons are used directly here

interface BlogCardActionsProps {
  blogId: string;
  onDelete: (blogId: string) => void;
}

export function BlogCardActions({ blogId, onDelete }: BlogCardActionsProps) {
  return (
    <>
      <Button variant="outline" size="sm" asChild>
        <Link href={`/dashboard/blogs/${blogId}`}>Edit</Link>
      </Button>
      <Button variant="destructive" size="sm" onClick={() => onDelete(blogId)}>
        Delete
      </Button>
    </>
  );
}
