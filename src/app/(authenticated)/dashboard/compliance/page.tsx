
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, ShieldCheck, Eye, ListFilter } from "lucide-react";
import { useAuth } from '@/contexts/AuthContext';
import { getGloballyApprovedBlogs, type BlogDocument } from '@/lib/firebase/firestoreService';
import { useQuery } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { Badge } from "@/components/ui/badge";

// Helper to create snippet (client-side)
const createSnippetFromHtml = (html: string | undefined, maxLength: number = 100): string => {
  if (typeof window === 'undefined' || !html) return "No content preview available.";
  try {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;
    const text = tempDiv.textContent || tempDiv.innerText || "";
    if (!text.trim()) return "No content preview available.";
    return text.length > maxLength ? text.substring(0, maxLength) + "..." : text;
  } catch (error) {
    return "Content preview unavailable.";
  }
};

// Helper to format date
const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getComplianceStatusBadgeVariant = (status: BlogDocument['complianceStatus']) => {
  switch (status) {
    case 'compliant': return 'default'; // Green
    case 'nonCompliant': return 'destructive'; // Red
    case 'pending':
    case 'needsManualReview':
        return 'secondary';
    default: return 'outline';
  }
};

export default function CompliancePage() {
  const { user, loading: authLoading } = useAuth();

  const { data: approvedBlogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
    queryKey: ['globallyApprovedBlogs'],
    queryFn: () => {
      if (!user) throw new Error("User not authenticated");
      return getGloballyApprovedBlogs();
    },
    enabled: !!user && !authLoading,
  });

  if (authLoading || (blogsLoading && !approvedBlogs && !blogsError)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (blogsError) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-destructive">
          <p>Error loading blogs for compliance: {blogsError.message}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" /> Compliance Review Queue
          </h1>
          <p className="text-muted-foreground">Review workspace-approved blogs for final compliance checks.</p>
        </div>
        {/* Future: Add filtering options here if needed */}
        {/* <Button variant="outline"><ListFilter className="mr-2 h-4 w-4" /> Filter </Button> */}
      </div>

      {!approvedBlogs || approvedBlogs.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">No blogs are currently awaiting compliance review.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {approvedBlogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg flex flex-col">
              <CardHeader>
                <CardTitle className="font-headline text-lg line-clamp-2">{blog.title}</CardTitle>
                <CardDescription className="text-xs space-y-0.5">
                  <span>By: {blog.writerName}</span> <br />
                  <span>Workspace Approved: {formatDate(blog.updatedAt)}</span> <br />
                  <span>
                    Compliance Status: <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.complianceStatus?.replace('needsManualReview', 'Needs Review') || 'Pending'}</Badge>
                  </span>
                  {blog.complianceOfficerName && (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'nonCompliant') && (
                     <span className="block">Finalized by: {blog.complianceOfficerName}</span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {createSnippetFromHtml(blog.contentHtml)}
                </p>
              </CardContent>
              <CardFooter className="flex justify-end gap-2 mt-auto pt-4">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/dashboard/blogs/${blog.id}?view=compliance`}>
                    <Eye className="mr-2 h-4 w-4" /> Review for Compliance
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

