
"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2 } from "lucide-react";

interface BlogCardActionsProps {
  blogId: string;
  onDelete: (blogId: string) => void;
  isDeleting?: boolean;
}

export function BlogCardActions({ blogId, onDelete, isDeleting }: BlogCardActionsProps) {
  return (
    <>
      <Button variant="outline" size="sm" asChild disabled={isDeleting}>
        <Link href={`/dashboard/blogs/${blogId}`}>Edit</Link>
      </Button>
      <Button variant="destructive" size="sm" onClick={() => onDelete(blogId)} disabled={isDeleting}>
        {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Delete" }
      </Button>
    </>
  );
}
