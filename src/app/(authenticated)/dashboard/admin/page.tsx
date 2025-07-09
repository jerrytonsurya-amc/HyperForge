
"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAllBlogsForAdmin, getAllWorkspacesForAdmin, type BlogDocument, type Workspace } from "@/lib/firebase/firestoreService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Eye, BookOpen, CheckCircle, XCircle, ThumbsUp, ThumbsDown, ShieldCheck as ShieldCheckIcon, ShieldX, Users, FileText } from "lucide-react";
import { Timestamp } from "firebase/firestore";

const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "N/A";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getReviewStatusBadgeVariant = (status: BlogDocument['reviewStatus']) => {
    switch (status) {
      case 'approved': return 'default';
      case 'rejected': return 'destructive';
      case 'inReview':
      case 'draft': 
      default: return 'outline';
    }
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

const StatCard = ({ title, value, icon: Icon }: { title: string, value: string | number, icon: React.ElementType }) => (
  <Card>
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      <Icon className="h-4 w-4 text-muted-foreground" />
    </CardHeader>
    <CardContent>
      <div className="text-2xl font-bold">{value}</div>
    </CardContent>
  </Card>
);

export default function AdminDashboardPage() {
  const { userRole, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && userRole !== ROLES.ADMIN) {
      router.replace('/dashboard');
    }
  }, [userRole, authLoading, router]);

  const { data: blogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
    queryKey: ['allBlogsAdmin'],
    queryFn: getAllBlogsForAdmin,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const { data: workspaces, isLoading: workspacesLoading, error: workspacesError } = useQuery<Workspace[], Error>({
    queryKey: ['allWorkspacesAdmin'],
    queryFn: getAllWorkspacesForAdmin,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const metrics = useMemo(() => {
    if (!blogs) return null;
    return {
      totalBlogs: blogs.length,
      sentForReview: blogs.filter(b => b.workspaceId).length,
      reviewApproved: blogs.filter(b => b.reviewStatus === 'approved').length,
      reviewDisapproved: blogs.filter(b => b.reviewStatus === 'rejected').length,
      complianceApproved: blogs.filter(b => b.complianceStatus === 'compliant').length,
      complianceDisapproved: blogs.filter(b => b.complianceStatus === 'nonCompliant').length,
    };
  }, [blogs]);

  const workspaceMap = useMemo(() => {
    if (!workspaces) return new Map<string, string>();
    return new Map(workspaces.map(ws => [ws.id, ws.name]));
  }, [workspaces]);
  
  const isLoading = authLoading || blogsLoading || workspacesLoading;

  if (isLoading || userRole !== ROLES.ADMIN) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (blogsError || workspacesError) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-destructive">
          <p>Error loading admin data: {blogsError?.message || workspacesError?.message}</p>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-headline font-semibold">Admin Dashboard</h1>
        <p className="text-muted-foreground">Platform-wide overview of all content and activities.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Articles" value={metrics?.totalBlogs ?? 0} icon={BookOpen} />
        <StatCard title="Review Approved" value={metrics?.reviewApproved ?? 0} icon={ThumbsUp} />
        <StatCard title="Review Disapproved" value={metrics?.reviewDisapproved ?? 0} icon={ThumbsDown} />
        <StatCard title="Compliance Approved" value={metrics?.complianceApproved ?? 0} icon={ShieldCheckIcon} />
        <StatCard title="Compliance Disapproved" value={metrics?.complianceDisapproved ?? 0} icon={ShieldX} />
        <StatCard title="Total Workspaces" value={workspaces?.length ?? 0} icon={Users} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileText /> All Articles</CardTitle>
          <CardDescription>A list of every article on the platform.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>Workspace</TableHead>
                <TableHead>Review Status</TableHead>
                <TableHead>Compliance Status</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blogs && blogs.length > 0 ? blogs.map(blog => (
                <TableRow key={blog.id}>
                  <TableCell className="font-medium line-clamp-1" title={blog.title}>{blog.title}</TableCell>
                  <TableCell>{blog.writerName || 'N/A'}</TableCell>
                  <TableCell>{blog.workspaceId ? (workspaceMap.get(blog.workspaceId) || 'Unknown Workspace') : 'Personal'}</TableCell>
                  <TableCell>
                    {blog.reviewStatus ? (
                      <Badge variant={getReviewStatusBadgeVariant(blog.reviewStatus)} className="capitalize">
                        {blog.reviewStatus.replace('inReview', 'In Review')}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Draft</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {blog.complianceStatus ? (
                      <Badge variant={getComplianceStatusBadgeVariant(blog.complianceStatus)} className="capitalize">
                        {blog.complianceStatus.replace('needsManualReview', 'Needs Review')}
                      </Badge>
                    ) : (
                       <Badge variant="secondary">Pending</Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatDate(blog.updatedAt || blog.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dashboard/blogs/${blog.id}?from=admin`}>
                        <Eye className="mr-2 h-4 w-4" /> View
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              )) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center">No articles found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
