
"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, Send, Eye } from "lucide-react";

interface BlogCardActionsProps {
  blogId: string;
  blogTitle: string; 
  workspaceId?: string | null; // To know if it's in a workspace
  onDelete: (blogId: string) => void;
  onSendToWorkspace?: () => void; // Optional: only if not in a workspace
  isDeleting?: boolean;
}

export function BlogCardActions({ blogId, blogTitle, workspaceId, onDelete, onSendToWorkspace, isDeleting }: BlogCardActionsProps) {
  return (
    <>
      <Button variant="outline" size="sm" asChild disabled={isDeleting}>
        <Link href={`/dashboard/blogs/${blogId}`}>Edit</Link>
      </Button>
      {!workspaceId && onSendToWorkspace && ( 
        <Button variant="outline" size="sm" onClick={onSendToWorkspace} disabled={isDeleting}>
          <Send className="mr-2 h-4 w-4" /> Send to Review
        </Button>
      )}
      {workspaceId && ( 
        <Button variant="outline" size="sm" asChild disabled={isDeleting}>
          {/* This link will eventually point to the blog within the workspace view or its review page */}
          <Link href={`/dashboard/workspaces/${workspaceId}`}>
            <Eye className="mr-2 h-4 w-4" /> View in Workspace
          </Link>
        </Button>
      )}
      <Button variant="destructive" size="sm" onClick={() => onDelete(blogId)} disabled={isDeleting}>
        {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Delete" }
      </Button>
    </>
  );
}
