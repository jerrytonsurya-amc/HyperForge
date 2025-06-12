
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Loader2, ShieldCheck, Eye, ListTodo, CheckCircle, XCircle } from "lucide-react";
import { useAuth, ROLES } from '@/contexts/AuthContext';
import { getBlogsForCompliancePipeline, type BlogDocument } from '@/lib/firebase/firestoreService'; 
import { useQuery } from '@tanstack/react-query';
import { Timestamp } from 'firebase/firestore';
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useToast } from "@/hooks/use-toast";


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

const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "Unknown date";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getComplianceStatusBadgeVariant = (status: BlogDocument['complianceStatus']) => {
  switch (status) {
    case 'compliant': return 'default'; 
    case 'nonCompliant': return 'destructive'; 
    case 'pending':
    case 'needsManualReview':
        return 'secondary';
    default: return 'outline';
  }
};

interface KanbanColumnProps {
  title: string;
  icon: React.ElementType;
  blogs: BlogDocument[];
  columnId: 'backlog' | 'approved' | 'disapproved';
}

const KanbanColumn: React.FC<KanbanColumnProps> = ({ title, icon: Icon, blogs, columnId }) => {
  return (
    <Card className="flex-1 min-w-[300px] md:min-w-[350px] shadow-md bg-muted/30">
      <CardHeader className="border-b">
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          {title}
          <Badge variant="secondary" className="ml-auto">{blogs.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4 h-[calc(100vh-20rem)] overflow-y-auto">
        {blogs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No blogs in this category.</p>
        ) : (
          blogs.map((blog) => (
            <Card key={blog.id} className="shadow-lg bg-background">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline text-md line-clamp-2">{blog.title}</CardTitle>
                <CardDescription className="text-xs space-y-0.5">
                  <span>By: {blog.writerName}</span> <br />
                  <span>Last Updated: {formatDate(blog.updatedAt)}</span> <br /> 
                  <span>
                    Compliance Status: <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.complianceStatus?.replace('needsManualReview', 'Needs Review') || 'Pending'}</Badge>
                  </span>
                  {blog.complianceOfficerName && (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'nonCompliant') && (
                     <span className="block">Finalized by: {blog.complianceOfficerName}</span>
                  )}
                   {blog.complianceStatus === 'nonCompliant' && blog.complianceRejectionReason && (
                     <p className="text-xs text-destructive mt-1">
                        Reason: {blog.complianceRejectionReason}
                    </p>
                  )}
                  {blog.reviewStatus && blog.reviewStatus !== 'approved' && ( 
                    <span className="block mt-0.5">Workspace Status: <Badge variant="outline" className="capitalize ml-1 text-xs px-1.5 py-0.5">{blog.reviewStatus}</Badge></span>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0 pb-3">
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {createSnippetFromHtml(blog.contentHtml, 80)}
                </p>
              </CardContent>
              <CardFooter className="pt-0 pb-3 flex justify-end">
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/dashboard/blogs/${blog.id}?view=compliance`}>
                    <Eye className="mr-2 h-4 w-4" /> 
                    {columnId === 'backlog' ? 'Review' : 'View Details'}
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))
        )}
      </CardContent>
    </Card>
  );
};


export default function CompliancePage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (!authLoading && userRole && ![ROLES.ADMIN, ROLES.COMPLIANCE].includes(userRole)) {
      toast({ title: "Access Denied", description: "You do not have permission to access the Compliance board.", variant: "destructive" });
      router.replace('/dashboard'); 
    }
  }, [userRole, authLoading, router, toast]);


  const { data: pipelineBlogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
    queryKey: ['blogsForCompliancePipeline'], 
    queryFn: () => {
      if (!user) throw new Error("User not authenticated");
      return getBlogsForCompliancePipeline(); 
    },
    enabled: !!user && !authLoading && (userRole === ROLES.ADMIN || userRole === ROLES.COMPLIANCE),
  });

  if (authLoading || (userRole && ![ROLES.ADMIN, ROLES.COMPLIANCE].includes(userRole))) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (blogsLoading && !pipelineBlogs && !blogsError && (userRole === ROLES.ADMIN || userRole === ROLES.COMPLIANCE)) {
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

  const compliantBlogs = pipelineBlogs?.filter(b => b.complianceStatus === 'compliant') || [];
  const nonCompliantBlogs = pipelineBlogs?.filter(b => b.complianceStatus === 'nonCompliant') || [];
  
  const processedIds = new Set([...compliantBlogs.map(b => b.id), ...nonCompliantBlogs.map(b => b.id)]);

  const backlogBlogs = pipelineBlogs?.filter(
    blog => 
      !processedIds.has(blog.id) && 
      blog.reviewStatus === 'approved' && 
      (!blog.complianceStatus || blog.complianceStatus === 'pending' || blog.complianceStatus === 'needsManualReview')
  ) || [];


  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-headline font-semibold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" /> Compliance Review Board
          </h1>
          <p className="text-muted-foreground">Manage and review workspace-approved blogs for final compliance.</p>
        </div>
      </div>

      <div className="flex flex-1 gap-6 overflow-x-auto pb-4">
        <KanbanColumn title="Backlog (Needs Review)" icon={ListTodo} blogs={backlogBlogs} columnId="backlog" />
        <KanbanColumn title="Approved (Compliant)" icon={CheckCircle} blogs={compliantBlogs} columnId="approved" />
        <KanbanColumn title="Disapproved (Non-Compliant)" icon={XCircle} blogs={nonCompliantBlogs} columnId="disapproved" />
      </div>
    </div>
  );
}
