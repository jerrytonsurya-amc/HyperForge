
"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, Send } from "lucide-react";

interface BlogCardActionsProps {
  blogId: string;
  blogTitle: string; // Added to pass to dialog
  onDelete: (blogId: string) => void;
  onSendToWorkspace: () => void; // Callback to open dialog
  isDeleting?: boolean;
}

export function BlogCardActions({ blogId, blogTitle, onDelete, onSendToWorkspace, isDeleting }: BlogCardActionsProps) {
  return (
    <>
      <Button variant="outline" size="sm" asChild disabled={isDeleting}>
        <Link href={`/dashboard/blogs/${blogId}`}>Edit</Link>
      </Button>
      <Button variant="outline" size="sm" onClick={onSendToWorkspace} disabled={isDeleting}>
        <Send className="mr-2 h-4 w-4" /> Send to Review
      </Button>
      <Button variant="destructive" size="sm" onClick={() => onDelete(blogId)} disabled={isDeleting}>
        {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Delete" }
      </Button>
    </>
  );
}
