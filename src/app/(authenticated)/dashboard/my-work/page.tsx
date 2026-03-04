

"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { 
    getUserBlogs, 
    getRequirements, 
    type RequirementDocument, 
    getGscConnectionDetails, 
    type GscConnectionDetails, 
    type BlogDocument,
    getGa4ConnectionDetails,
    type Ga4ConnectionDetails
} from "@/lib/firebase/firestoreService";
import { fetchGscReport } from "@/lib/gsc/actions";
import { fetchGa4RevenueForArticles } from "@/lib/ga4/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Loader2, File as FileIcon, MessageSquare, ShieldCheck, CheckCircle, Target, Check, BarChart, TrendingUp, Users, LineChart, PlusCircle, ExternalLink, Calendar as CalendarIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { DateRange } from "react-day-picker";
import { Timestamp } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format, addDays, formatDistanceToNow, startOfQuarter, endOfQuarter, isToday, isTomorrow, isPast } from 'date-fns';
import { cn } from "@/lib/utils";


const WorkflowCard = ({ title, value, icon: Icon }: { title: string, value: number, icon: React.ElementType }) => (
    <Link href="/dashboard/blogs" className="block h-full flex-1">
        <Card className="text-center hover:bg-muted transition-colors h-full">
            <CardHeader className="p-4">
                <Icon className="h-8 w-8 mx-auto text-primary" />
            </CardHeader>
            <CardContent className="p-4 pt-0">
                <p className="text-xs text-muted-foreground">{title}</p>
                <p className="text-2xl font-bold">{value}</p>
            </CardContent>
        </Card>
    </Link>
);


const MetricCard = ({ title, value, footer, children }: { title: string, value: string | number | React.ReactNode, footer?: string, children?: React.ReactNode }) => (
    <Link href="/dashboard/blogs">
        <Card className="h-full hover:bg-muted transition-colors">
            <CardHeader className="pb-2">
                <CardDescription>{title}</CardDescription>
                <CardTitle className="text-4xl font-bold">{value}</CardTitle>
            </CardHeader>
            <CardContent>
                {children}
                {footer && <p className="text-xs text-muted-foreground">{footer}</p>}
            </CardContent>
        </Card>
    </Link>
);

const getStatusBadge = (blog: BlogDocument) => {
    if (blog.complianceStatus === 'nonCompliant') {
        return <Badge variant="destructive">Needs Edits</Badge>;
    }
    if (blog.reviewStatus === 'inReview') {
        return <Badge variant="secondary">In Review</Badge>;
    }
    if (blog.reviewStatus === 'draft' || !blog.reviewStatus) {
        return <Badge variant="outline">Draft</Badge>;
    }
    return <Badge variant="outline">{blog.reviewStatus}</Badge>;
};


export default function MyWorkPage() {
    const { user, userRole, loading: authLoading } = useAuth();
    const router = useRouter();
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
      from: addDays(new Date(), -30),
      to: new Date(),
    });

    useEffect(() => {
        if (!authLoading && userRole) {
            const isAllowed = userRole === ROLES.ADMIN || userRole === ROLES.WRITER;
            if (!isAllowed) {
                router.replace('/dashboard');
            }
        }
    }, [userRole, authLoading, router]);

    const { data: blogs, isLoading: blogsLoading } = useQuery<BlogDocument[], Error>({
        queryKey: ['userBlogs', user?.uid],
        queryFn: () => user?.uid ? getUserBlogs(user.uid) : [],
        enabled: !!user,
    });
    
    const { data: requirements, isLoading: requirementsLoading } = useQuery<RequirementDocument[], Error>({
        queryKey: ['allRequirements'],
        queryFn: getRequirements,
        enabled: !!user,
    });

    const { data: gscConnectionDetails, isLoading: gscConnectionLoading } = useQuery<GscConnectionDetails | null, Error>({
        queryKey: ['gscConnectionDetails', user?.uid],
        queryFn: () => user?.uid ? getGscConnectionDetails(user.uid) : null,
        enabled: !!user,
    });

    const { data: ga4ConnectionDetails, isLoading: ga4ConnectionLoading } = useQuery<Ga4ConnectionDetails | null, Error>({
        queryKey: ['ga4ConnectionDetails', user?.uid],
        queryFn: () => user?.uid ? getGa4ConnectionDetails(user.uid) : null,
        enabled: !!user,
    });

    const publishedBlogUrls = useMemo(() => {
        if (!blogs) return [];
        return blogs
            .filter(blog => blog.complianceStatus === 'published' && blog.blogUrl)
            .map(blog => blog.blogUrl!);
    }, [blogs]);

    const ga4PropertyId = ga4ConnectionDetails?.initialPropertyId;
    const { data: ga4ReportData, isLoading: ga4ReportLoading } = useQuery<{ totalRevenue: number; totalLeads: number; totalSessions: number; } | null, Error>({
        queryKey: ['ga4MetricsMyWork', publishedBlogUrls, dateRange],
        queryFn: () => {
            if (!ga4ConnectionDetails?.refreshToken || !ga4PropertyId || !dateRange?.from || !dateRange?.to) {
                return null;
            }
            if (publishedBlogUrls.length === 0) {
                return { totalRevenue: 0, totalLeads: 0, totalSessions: 0 };
            }
            return fetchGa4RevenueForArticles(
                ga4ConnectionDetails.refreshToken,
                ga4PropertyId,
                { from: dateRange.from, to: dateRange.to },
                publishedBlogUrls
            );
        },
        enabled: !!ga4ConnectionDetails?.refreshToken && !!ga4PropertyId && !blogsLoading,
    });
    
    const filteredBlogs = useMemo(() => {
      if (!blogs) return [];
      if (!dateRange?.from) return blogs; // Return all if no date range
      const to = dateRange.to || dateRange.from;
      const toEndDate = new Date(to.getTime());
      toEndDate.setHours(23, 59, 59, 999);

      return blogs.filter(blog => {
          const activityDate = (blog.updatedAt as Timestamp)?.toDate() || (blog.createdAt as Timestamp)?.toDate();
          return activityDate && activityDate >= dateRange.from! && activityDate <= toEndDate;
      });
    }, [blogs, dateRange]);


    const metrics = useMemo(() => {
        if (!blogs) {
            return { drafted: 0, pendingReview: 0, complianceCheck: 0, published: 0, publishedThisQuarter: 0, goalThisQuarter: 0, avgApprovalRate: 0, avgAIScore: 0, totalSessions: 0, avgTimeToPublish: 0, totalRevenue: 0, totalLeads: 0, conversionRate: 0 };
        }

        const drafted = blogs.filter(b => b.reviewStatus === 'draft').length;
        const pendingReview = blogs.filter(b => b.reviewStatus === 'inReview').length;
        const complianceCheck = blogs.filter(b => b.reviewStatus === 'approved' && (b.complianceStatus === 'pending' || b.complianceStatus === 'needsManualReview')).length;
        const published = blogs.filter(b => b.complianceStatus === 'published').length;
        
        const now = new Date();
        const quarterStart = startOfQuarter(now);
        const quarterEnd = endOfQuarter(now);

        const publishedThisQuarter = blogs.filter(b => {
            const publishedDate = (b.publishedAt as Timestamp)?.toDate();
            return b.complianceStatus === 'published' && publishedDate && publishedDate >= quarterStart && publishedDate <= quarterEnd;
        }).length;

        const goalThisQuarter = requirements?.filter(r => {
             const reqStart = (r.startDate as Timestamp).toDate();
             const reqEnd = (r.endDate as Timestamp).toDate();
             return r.authorId === user?.uid && reqStart <= quarterEnd && reqEnd >= quarterStart;
        }).reduce((sum, req) => sum + req.count, 0) || 0;

        const reviewedCount = filteredBlogs.filter(b => b.reviewStatus === 'approved' || b.reviewStatus === 'rejected').length;
        const approvedCount = filteredBlogs.filter(b => b.reviewStatus === 'approved').length;
        const avgApprovalRate = reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : 0;
        
        const blogsWithAIScore = filteredBlogs.filter(b => typeof b.authenticityScore === 'number');
        const avgAIScore = blogsWithAIScore.length > 0 ? Math.round(blogsWithAIScore.reduce((sum, b) => sum + b.authenticityScore!, 0) / blogsWithAIScore.length) : 0;

        const briefsMap = new Map<string, BlogDocument>(
            blogs.filter(b => b.reviewStatus === 'brief').map(b => [b.id, b])
        );

        const publishedFromBriefs = blogs.filter(
            b => b.complianceStatus === 'published' && b.publishedAt && b.briefId && briefsMap.has(b.briefId)
        );

        let avgTimeToPublish = 0;
        if (publishedFromBriefs.length > 0) {
            const totalMilliseconds = publishedFromBriefs.reduce((sum, blog) => {
                const brief = briefsMap.get(blog.briefId!);
                const publishedDate = (blog.publishedAt as Timestamp).toDate();
                const createdDate = (brief!.createdAt as Timestamp).toDate();
                return sum + (publishedDate.getTime() - createdDate.getTime());
            }, 0);
            avgTimeToPublish = Math.round((totalMilliseconds / publishedFromBriefs.length) / (1000 * 60 * 60 * 24));
        }
        
        const totalSessions = ga4ReportData?.totalSessions ?? 0;
        const totalLeads = ga4ReportData?.totalLeads ?? 0;
        const conversionRate = totalSessions > 0 ? (totalLeads / totalSessions) * 100 : 0;
        const totalRevenue = ga4ReportData?.totalRevenue ?? 0;

        return { drafted, pendingReview, complianceCheck, published, publishedThisQuarter, goalThisQuarter, avgApprovalRate, avgAIScore, totalSessions, avgTimeToPublish, totalRevenue, totalLeads, conversionRate };
    }, [blogs, filteredBlogs, requirements, user?.uid, ga4ReportData]);
    
    const activeDrafts = useMemo(() => {
        if (!blogs) return [];
        return blogs.filter(b => b.complianceStatus !== 'published').sort((a,b) => b.updatedAt.seconds - a.updatedAt.seconds).slice(0, 5);
    }, [blogs]);

    const myQueue = useMemo(() => {
        if (!blogs) return [];
        return blogs
            .filter(b => b.reviewStatus === 'brief')
            .sort((a, b) => (a.dueDate?.seconds ?? Infinity) - (b.dueDate?.seconds ?? Infinity));
    }, [blogs]);

    const formatDueDateText = (dueDate: Timestamp | undefined): { text: string; isUrgent: boolean } => {
        if (!dueDate) return { text: 'No due date', isUrgent: false };
        const date = dueDate.toDate();
        if (isPast(date) && !isToday(date)) return { text: 'OVERDUE', isUrgent: true };
        if (isToday(date)) return { text: 'DUE TODAY', isUrgent: true };
        if (isTomorrow(date)) return { text: 'DUE TOMORROW', isUrgent: true };
        return { text: format(date, 'MMM dd, yyyy').toUpperCase(), isUrgent: false };
    };

    const isLoading = authLoading || blogsLoading || requirementsLoading || gscConnectionLoading || ga4ConnectionLoading;

    if (isLoading) {
        return (
            <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
        );
    }
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                 <div>
                    <h1 className="text-2xl font-headline font-semibold">My Work</h1>
                </div>
                <div className="flex items-center gap-2">
                    <Button asChild>
                        <Link href="/dashboard/ai-blog-writer"><PlusCircle /> Create New Blog</Link>
                    </Button>
                    <Select defaultValue="all">
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="All Pages" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Pages</SelectItem>
                        </SelectContent>
                    </Select>
                     <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            variant={"outline"}
                            className={cn(
                            "w-[260px] justify-start text-left font-normal",
                            !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dateRange?.from ? (
                            dateRange.to ? (
                                <>
                                {format(dateRange.from, "LLL dd, y")} -{" "}
                                {format(dateRange.to, "LLL dd, y")}
                                </>
                            ) : (
                                format(dateRange.from, "LLL dd, y")
                            )
                            ) : (
                            <span>Pick a date</span>
                            )}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="end">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.from}
                            selected={dateRange}
                            onSelect={setDateRange}
                            numberOfMonths={2}
                        />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>

            {/* Workflow Funnel */}
            <div className="space-y-2">
                <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">MY WORKFLOW FUNNEL</h2>
                <div className="flex flex-wrap items-stretch gap-4">
                    <WorkflowCard title="DRAFTED" value={metrics.drafted} icon={FileIcon} />
                    <div className="flex items-center text-muted-foreground">&gt;</div>
                    <WorkflowCard title="PENDING REVIEW" value={metrics.pendingReview} icon={MessageSquare} />
                    <div className="flex items-center text-muted-foreground">&gt;</div>
                    <WorkflowCard title="COMPLIANCE CHECK" value={metrics.complianceCheck} icon={ShieldCheck} />
                    <div className="flex items-center text-muted-foreground">&gt;</div>
                    <WorkflowCard title="PUBLISHED" value={metrics.published} icon={CheckCircle} />
                    <Link href="/dashboard/blogs" className="block h-full flex-1">
                        <Card className="h-full text-center bg-blue-600 text-white hover:bg-blue-700 transition-colors">
                            <CardHeader className="p-4">
                                <p className="text-xs">EFFICIENCY METRIC</p>
                            </CardHeader>
                            <CardContent className="p-4 pt-0">
                                <p className="text-3xl font-bold">{metrics.avgTimeToPublish} {metrics.avgTimeToPublish === 1 ? 'Day' : 'Days'}</p>
                                <p className="text-xs opacity-80">Avg Time to Publish</p>
                            </CardContent>
                        </Card>
                    </Link>
                </div>
            </div>
            
            {/* Personal Metrics */}
            <div className="space-y-2">
                <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">PERSONAL METRICS</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <MetricCard title="My Blogs Published" value={metrics.publishedThisQuarter} footer={`Goal: ${metrics.goalThisQuarter} this quarter`}>
                        <Progress value={(metrics.publishedThisQuarter / (metrics.goalThisQuarter || 1)) * 100} className="h-2 mt-2" />
                    </MetricCard>
                    <MetricCard title="Avg. Approval Rate" value={`${metrics.avgApprovalRate}%`}>
                         <Progress value={metrics.avgApprovalRate} className="h-2 mt-2 bg-green-500" />
                    </MetricCard>
                     <MetricCard title="Avg. AI Efficiency Score" value={metrics.avgAIScore} footer="+12% vs last month">
                        <TrendingUp className="h-5 w-5 text-green-500" />
                    </MetricCard>
                    <MetricCard title="Total sessions" value={ga4ReportLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : `${(metrics.totalSessions / 1000).toFixed(1)}k`} footer="From your published articles">
                         <TrendingUp className="h-5 w-5 text-green-500" />
                    </MetricCard>
                </div>
            </div>

            {/* Business Impact */}
            <div className="space-y-2">
                <h2 className="text-sm font-semibold tracking-tight text-muted-foreground">BUSINESS IMPACT</h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <MetricCard 
                        title="Revenue Generated" 
                        value={ga4ReportLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : `${metrics.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        footer="Attributed to your content (INR)"
                    />
                    <MetricCard title="Leads from My Blogs" value={ga4ReportLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : metrics.totalLeads} footer="From your published articles">
                        <Users className="h-5 w-5 text-muted-foreground" />
                    </MetricCard>
                    <MetricCard title="Conversion Rate" value={ga4ReportLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : `${metrics.conversionRate.toFixed(1)}%`} footer="From your published articles">
                        <LineChart className="h-5 w-5 text-muted-foreground" />
                    </MetricCard>
                </div>
            </div>

            {/* Active Drafts & Queue */}
            <div className="grid gap-6 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>My Active Drafts</CardTitle>
                    </CardHeader>
                    <CardContent>
                         <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>TITLE</TableHead>
                                    <TableHead>STATUS</TableHead>
                                    <TableHead>LAST EDITED</TableHead>
                                    <TableHead>ACTION</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {activeDrafts.map(blog => (
                                    <TableRow key={blog.id}>
                                        <TableCell className="font-medium">{blog.title}</TableCell>
                                        <TableCell>{getStatusBadge(blog)}</TableCell>
                                        <TableCell>{formatDistanceToNow(blog.updatedAt.toDate(), { addSuffix: true })}</TableCell>
                                        <TableCell>
                                            {(blog.reviewStatus === 'draft' || blog.complianceStatus === 'nonCompliant') ? (
                                                <Link href={`/dashboard/blogs/${blog.id}`} className="text-primary hover:underline">Continue →</Link>
                                            ) : (
                                                <Link href={`/dashboard/workspaces/${blog.workspaceId}`} className="text-primary hover:underline">View</Link>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                         <div className="mt-4">
                            <Link href="/dashboard/blogs" className="text-sm text-primary hover:underline flex items-center gap-1">
                                View Full Content Catalog <ExternalLink className="h-4 w-4" />
                            </Link>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                         <CardTitle className="flex justify-between items-center">
                            <span>MY QUEUE & DEADLINES</span>
                            <span className="text-sm font-medium text-muted-foreground">{myQueue.length} ACTIVE ITEMS</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                         {myQueue.length > 0 ? myQueue.map(brief => {
                            const { text: dueDateText, isUrgent } = formatDueDateText(brief.dueDate);
                            return (
                                <div key={brief.id} className={cn("p-3 rounded-md border-l-4", isUrgent ? "bg-blue-100 dark:bg-blue-900/30 border-blue-500" : "bg-muted/30 border-muted-foreground/30")}>
                                    <p className={cn("text-xs font-semibold", isUrgent ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground")}>{dueDateText}</p>
                                    <p className="font-semibold">{brief.title}</p>
                                    {brief.primaryKeyword && <Badge variant="secondary">{brief.primaryKeyword}</Badge>}
                                </div>
                            );
                        }) : (
                            <p className="text-sm text-muted-foreground text-center py-4">You have no active briefs in your queue.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

    
