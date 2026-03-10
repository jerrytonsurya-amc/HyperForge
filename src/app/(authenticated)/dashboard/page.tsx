

"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getWorkspaceBlogs, getUserWorkspaces, type Workspace, type BlogDocument, getWorkspaceMembers, type WorkspaceMember, getRequirements, type RequirementDocument, getGscConnectionDetails, type GscConnectionDetails, getGa4ConnectionDetails, type Ga4ConnectionDetails } from "@/lib/firebase/firestoreService";
import { fetchGscReport, fetchGscPageReport, type GscReportRow, fetchPageSpeedScore } from "@/lib/gsc/actions";
import { fetchGa4RevenueForArticles } from "@/lib/ga4/actions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { Loader2, Users, Compass, CheckCircle, Bot, FileEdit, ThumbsUp, ThumbsDown, ShieldCheck, ShieldX, Trophy, Calendar as CalendarIcon, Sparkles, Search, DollarSign, Rocket } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { format, addDays } from 'date-fns';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { DateRange } from "react-day-picker";
import { Timestamp } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";


const StatCard = ({ title, value, subtext1, subtext2, href }: { title: string, value: string, subtext1?: string, subtext2?: string, href?: string }) => {
    const cardContent = (
        <Card className="h-full">
            <CardHeader className="pb-2">
                <CardDescription>{title}</CardDescription>
                <CardTitle className="text-4xl font-bold">{value}</CardTitle>
            </CardHeader>
            { (subtext1 || subtext2) && (
                <CardContent>
                    {subtext1 && <p className="text-xs text-muted-foreground">{subtext1}</p>}
                    {subtext2 && <p className="text-xs text-muted-foreground">{subtext2}</p>}
                </CardContent>
            )}
        </Card>
    );

    if (href) {
        return <Link href={href}>{cardContent}</Link>
    }
    return cardContent;
};


export default function TeamDashboardPage() {
    const { user, userRole, loading: authLoading } = useAuth();
    const router = useRouter();
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
      from: addDays(new Date(), -29),
      to: new Date(),
    });
    const [selectedGscSiteUrl, setSelectedGscSiteUrl] = useState<string>('');
    const [isViewAllContentOpen, setIsViewAllContentOpen] = useState(false);


    // Role-based access control
    useEffect(() => {
        if (!authLoading && userRole) {
            const isAllowed = [ROLES.ADMIN, ROLES.REVIEWER, ROLES.WRITER, ROLES.COMPLIANCE].includes(userRole);
            if (!isAllowed) {
                router.replace('/dashboard/blogs'); // A sensible default if they land here without role
            }
        }
    }, [userRole, authLoading, router]);

    const { data: workspaces, isLoading: workspacesLoading } = useQuery<Workspace[], Error>({
        queryKey: ['userWorkspaces', user?.uid],
        queryFn: () => user?.uid ? getUserWorkspaces(user.uid) : [],
        enabled: !!user,
    });

    // Set default workspace
    useEffect(() => {
        if (workspaces && workspaces.length > 0 && !selectedWorkspaceId) {
            setSelectedWorkspaceId(workspaces[0].id);
        }
    }, [workspaces, selectedWorkspaceId]);

    const { data: blogs, isLoading: blogsLoading } = useQuery<BlogDocument[], Error>({
        queryKey: ['workspaceBlogs', selectedWorkspaceId],
        queryFn: () => selectedWorkspaceId ? getWorkspaceBlogs(selectedWorkspaceId) : [],
        enabled: !!selectedWorkspaceId,
    });
    
    const { data: members, isLoading: membersLoading } = useQuery<WorkspaceMember[], Error>({
        queryKey: ['workspaceMembers', selectedWorkspaceId],
        queryFn: () => selectedWorkspaceId ? getWorkspaceMembers(selectedWorkspaceId) : [],
        enabled: !!selectedWorkspaceId,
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
        staleTime: 5 * 60 * 1000,
    });

    const { data: ga4ConnectionDetails, isLoading: ga4ConnectionLoading } = useQuery<Ga4ConnectionDetails | null, Error>({
        queryKey: ['ga4ConnectionDetails', user?.uid],
        queryFn: () => user?.uid ? getGa4ConnectionDetails(user.uid) : null,
        enabled: !!user,
        staleTime: 5 * 60 * 1000,
    });
    
    useEffect(() => {
        if (gscConnectionDetails?.sites && gscConnectionDetails.sites.length > 0) {
            const siteToSelect = gscConnectionDetails.initialReportSite || gscConnectionDetails.sites[0];
            if (siteToSelect) {
                setSelectedGscSiteUrl(siteToSelect);
            }
        }
    }, [gscConnectionDetails]);

    const { data: gscReportData, isLoading: gscReportLoading, isError: gscReportError } = useQuery<{ totalClicks: number; totalImpressions: number; } | null, Error>({
        queryKey: ['gscReport', selectedGscSiteUrl, dateRange],
        queryFn: () => {
            if (!gscConnectionDetails?.refreshToken || !selectedGscSiteUrl || !dateRange?.from || !dateRange?.to) {
                return null;
            }
            return fetchGscReport(gscConnectionDetails.refreshToken, selectedGscSiteUrl, { from: dateRange.from, to: dateRange.to });
        },
        enabled: !!gscConnectionDetails?.refreshToken && !!selectedGscSiteUrl && !!dateRange?.from && !!dateRange?.to,
    });

    const ga4PropertyId = ga4ConnectionDetails?.initialPropertyId;
    const { data: ga4ReportData, isLoading: ga4ReportLoading, isError: ga4ReportError } = useQuery<{ totalRevenue: number; totalLeads: number; totalSessions: number; } | null, Error>({
        queryKey: ['ga4RevenueReport', ga4PropertyId, dateRange],
        queryFn: () => {
            if (!ga4ConnectionDetails?.refreshToken || !ga4PropertyId || !dateRange?.from || !dateRange?.to) {
                return null;
            }
            return fetchGa4RevenueForArticles(
                ga4ConnectionDetails.refreshToken,
                ga4PropertyId,
                { from: dateRange.from, to: dateRange.to }
            );
        },
        enabled: !!ga4ConnectionDetails?.refreshToken && !!ga4PropertyId && !!dateRange?.from && !!dateRange?.to,
    });

    const { data: highImpactContentData, isLoading: highImpactContentLoading, isError: highImpactContentError } = useQuery<GscReportRow[], Error>({
        queryKey: ['gscPageReport', selectedGscSiteUrl, dateRange],
        queryFn: () => {
            if (!gscConnectionDetails?.refreshToken || !selectedGscSiteUrl || !dateRange?.from || !dateRange?.to) {
                return [];
            }
            return fetchGscPageReport(gscConnectionDetails.refreshToken, selectedGscSiteUrl, { from: dateRange.from, to: dateRange.to });
        },
        enabled: !!gscConnectionDetails?.refreshToken && !!selectedGscSiteUrl && !!dateRange?.from && !!dateRange?.to,
    });
    
    const { data: pageSpeedData, isLoading: pageSpeedLoading } = useQuery({
        queryKey: ['pageSpeedScores', highImpactContentData],
        queryFn: async () => {
            if (!highImpactContentData || highImpactContentData.length === 0) {
                return new Map<string, number | null>();
            }
            const scorePromises = highImpactContentData.map(row => 
                fetchPageSpeedScore(row.page).then(score => ({ url: row.page, score }))
            );
            const scores = await Promise.all(scorePromises);
            const scoreMap = new Map<string, number | null>();
            scores.forEach(item => {
                scoreMap.set(item.url, item.score);
            });
            return scoreMap;
        },
        enabled: !!highImpactContentData && highImpactContentData.length > 0,
        staleTime: 60 * 60 * 1000, // Cache for 1 hour
    });


    const filteredHighImpactContent = useMemo(() => {
        if (!highImpactContentData) return [];
        return highImpactContentData.filter(row => row.page.includes('/articles/'));
    }, [highImpactContentData]);

    const activeBlogsInPeriod = useMemo(() => {
      if (!blogs) return [];
      if (!dateRange?.from || !dateRange?.to) return blogs;

      const from = dateRange.from;
      const to = new Date(dateRange.to.getTime());
      to.setHours(23, 59, 59, 999);

      return blogs.filter(blog => {
          const activityDate = (blog.updatedAt as Timestamp)?.toDate() || (blog.createdAt as Timestamp)?.toDate();
          return activityDate && activityDate >= from && activityDate <= to;
      });
    }, [blogs, dateRange]);


    const metrics = useMemo(() => {
        if (!blogs || !members) { // Use raw `blogs` for some calcs
            return {
                blogsGenerated: 0,
                parkedForReview: 0,
                complianceApproved: 0,
                published: 0,
                activeUsers: 0,
                blogsPublished: 0,
                blogsPerUser: "0.0",
                approvalRate: 0,
                avgSeoScore: 0,
                avgAiScore: 0,
                totalRequirementsInPeriod: 0,
                totalTraffic: 0,
                avgCtr: 0,
                totalRevenue: 0,
                totalLeads: 0,
                conversionRate: 0,
            };
        }

        // "Blogs Generated" is specifically blogs CREATED in the date range.
        const blogsGenerated = blogs.filter(b => {
            if (!dateRange?.from || !dateRange?.to) return true;
            const createdDate = (b.createdAt as Timestamp)?.toDate();
            const toEndDate = new Date(dateRange.to.getTime());
            toEndDate.setHours(23, 59, 59, 999);
            return createdDate && createdDate >= dateRange.from && createdDate <= toEndDate;
        }).length;
        
        // Other metrics are based on blogs ACTIVE in the period.
        const parkedForReview = activeBlogsInPeriod.filter(b => b.reviewStatus === 'inReview').length;
        const complianceApproved = activeBlogsInPeriod.filter(b => b.complianceStatus === 'compliant').length;
        const published = activeBlogsInPeriod.filter(b => b.complianceStatus === 'published').length;

        const activeUsers = members.length;
        const blogsPublished = published;
        const blogsPerUser = activeUsers > 0 ? (blogsPublished / activeUsers).toFixed(1) : "0.0";
        
        const reviewedCount = activeBlogsInPeriod.filter(b => b.reviewStatus === 'approved' || b.reviewStatus === 'rejected').length;
        const approvedCount = activeBlogsInPeriod.filter(b => b.reviewStatus === 'approved').length;
        const approvalRate = reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : 0;

        const blogsWithScores = activeBlogsInPeriod.filter(b => typeof b.seoScore === 'number' && typeof b.authenticityScore === 'number');
        const avgSeoScore = blogsWithScores.length > 0 ? Math.round(blogsWithScores.reduce((sum, b) => sum + b.seoScore!, 0) / blogsWithScores.length) : 0;
        const avgAiScore = blogsWithScores.length > 0 ? Math.round(blogsWithScores.reduce((sum, b) => sum + b.authenticityScore!, 0) / blogsWithScores.length) : 0;

        let totalRequirementsInPeriod = 0;
        if (requirements && selectedWorkspaceId) {
            const calculateTotalForRange = (range: DateRange | undefined, workspaceFilter: string) => {
                if (!range?.from || !range?.to) return 0;
                const from = range.from;
                const to = new Date(range.to.getTime());
                to.setHours(23, 59, 59, 999);

                let relevantRequirements = requirements.filter(req => {
                    const reqStart = (req.startDate as Timestamp).toDate();
                    const reqEnd = (req.endDate as Timestamp).toDate();
                    return reqStart <= to && reqEnd >= from;
                });
                
                relevantRequirements = relevantRequirements.filter(req => req.workspaceId === workspaceFilter);

                return relevantRequirements.reduce((sum, req) => sum + req.count, 0);
            }
            totalRequirementsInPeriod = calculateTotalForRange(dateRange, selectedWorkspaceId);
        }

        const totalTraffic = gscReportData?.totalClicks ?? 0;
        const avgCtr = (gscReportData?.totalClicks && gscReportData?.totalImpressions && gscReportData.totalImpressions > 0)
            ? (gscReportData.totalClicks / gscReportData.totalImpressions) * 100
            : 0;

        const totalRevenue = ga4ReportData?.totalRevenue ?? 0;
        const totalLeads = ga4ReportData?.totalLeads ?? 0;
        const totalSessions = ga4ReportData?.totalSessions ?? 0;
        const conversionRate = totalSessions > 0 ? (totalLeads / totalSessions) * 100 : 0;

        return {
            blogsGenerated,
            parkedForReview,
            complianceApproved,
            published,
            activeUsers,
            blogsPublished,
            blogsPerUser,
            approvalRate,
            avgSeoScore,
            avgAiScore,
            totalRequirementsInPeriod,
            totalTraffic,
            avgCtr,
            totalRevenue,
            totalLeads,
            conversionRate,
        };

    }, [blogs, activeBlogsInPeriod, members, dateRange, requirements, selectedWorkspaceId, gscReportData, ga4ReportData]);
    
    const userLeaderboard = useMemo(() => {
        if (!activeBlogsInPeriod || !members) return [];

        const authorStats: { [userId: string]: { blogs: number; approved: number; rejected: number; aiScores: number[] } } = {};
        activeBlogsInPeriod.forEach(blog => {
            if (!blog.userId) return;
            if (!authorStats[blog.userId]) {
                authorStats[blog.userId] = { blogs: 0, approved: 0, rejected: 0, aiScores: [] };
            }
            authorStats[blog.userId].blogs++;
            if (blog.reviewStatus === 'approved') authorStats[blog.userId].approved++;
            if (blog.reviewStatus === 'rejected') authorStats[blog.userId].rejected++;
            if (typeof blog.authenticityScore === 'number') {
                authorStats[blog.userId].aiScores.push(blog.authenticityScore);
            }
        });

        const memberMap = new Map(members.map(m => [m.userId, m.email]));

        return Object.entries(authorStats).map(([userId, stats]) => {
            const totalReviewed = stats.approved + stats.rejected;
            return {
                name: memberMap.get(userId) || 'Unknown User',
                blogs: stats.blogs,
                rate: totalReviewed > 0 ? Math.round((stats.approved / totalReviewed) * 100) : 0,
                aiScore: stats.aiScores.length > 0 ? Math.round(stats.aiScores.reduce((a, b) => a + b, 0) / stats.aiScores.length) : 0,
            }
        }).sort((a, b) => b.blogs - a.blogs).slice(0, 5);

    }, [activeBlogsInPeriod, members]);

    const isLoading = authLoading || workspacesLoading || gscConnectionLoading || ga4ConnectionLoading || (!!selectedWorkspaceId && (blogsLoading || membersLoading || requirementsLoading));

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
                    <h1 className="text-2xl font-headline font-semibold flex items-center gap-2"><Users className="h-6 w-6 text-primary" /> Dashboard</h1>
                    <p className="text-muted-foreground">High-level metrics for your selected workspace.</p>
                </div>
                <div className="flex items-end gap-2">
                    <div className="min-w-[200px] sm:min-w-[250px]">
                        <Label htmlFor="workspace-select-reports">Select Workspace</Label>
                        <Select value={selectedWorkspaceId} onValueChange={setSelectedWorkspaceId}>
                            <SelectTrigger id="workspace-select-reports">
                                <SelectValue placeholder="Select a workspace" />
                            </SelectTrigger>
                            <SelectContent>
                                {workspaces?.map((ws) => (
                                    <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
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

            {selectedWorkspaceId && (!activeBlogsInPeriod || activeBlogsInPeriod.length === 0) ? (
                <Card>
                    <CardContent className="p-6 text-center text-muted-foreground">
                        No blog data available for this workspace in the selected date range.
                    </CardContent>
                </Card>
            ) : (
            <>
                {/* Workflow Funnel */}
                <div className="space-y-2">
                    <h2 className="text-lg font-semibold tracking-tight">Workflow Funnel</h2>
                    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
                        <StatCard title="TOTAL REQUIREMENTS" value={metrics.totalRequirementsInPeriod.toString()} href="/dashboard/admin" />
                        <StatCard title="BLOGS GENERATED" value={metrics.blogsGenerated.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                        <StatCard title="PARKED FOR REVIEW" value={metrics.parkedForReview.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                        <StatCard title="COMPLIANCE APPR." value={metrics.complianceApproved.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                        <StatCard title="PUBLISHED" value={metrics.published.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                        <StatCard title="AVG TIME TO PUBLISH" value="-" subtext1="Data not available" href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                    </div>
                </div>

                {/* User Metrics */}
                <div className="space-y-2">
                    <h2 className="text-lg font-semibold tracking-tight">User Metrics</h2>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                         <StatCard title="ACTIVE USERS" value={metrics.activeUsers.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined} />
                         <StatCard title="BLOGS PUBLISHED" value={metrics.blogsPublished.toString()} subtext1={`${metrics.blogsPerUser} blogs / user`} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined}/>
                         <StatCard title="APPROVAL RATE" value={`${metrics.approvalRate}%`} subtext1="High quality output" href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined}/>
                         <StatCard title="AVG SEO SCORE" value={`${metrics.avgSeoScore}`} subtext1="/100" href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined}/>
                         <StatCard title="AVG AI SCORE" value={metrics.avgAiScore.toString()} href={selectedWorkspaceId ? `/dashboard/workspaces/${selectedWorkspaceId}` : undefined}/>
                    </div>
                </div>
                
                 {/* Business Metrics */}
                <div className="space-y-2">
                    <h2 className="text-lg font-semibold tracking-tight">Business Metrics</h2>
                     <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                        <StatCard 
                            title="TOTAL TRAFFIC" 
                            value={gscReportLoading ? "..." : (metrics.totalTraffic?.toLocaleString() ?? "-")} 
                            subtext1={!gscConnectionDetails ? 'Connect GSC' : (gscReportError ? "Error loading" : (selectedGscSiteUrl ? `from ${new URL(selectedGscSiteUrl).hostname}` : "No site selected"))} 
                            href={!gscConnectionDetails ? "/dashboard/ga4-integration" : undefined}
                        />
                        <StatCard 
                            title="AVG CTR" 
                            value={gscReportLoading ? "..." : `${metrics.avgCtr?.toFixed(2) ?? '-'}%`}
                            subtext1={!gscConnectionDetails ? 'Connect GSC' : (gscReportError ? "Error loading" : `Impressions: ${(gscReportData?.totalImpressions ?? 0).toLocaleString()}`)}
                            href={!gscConnectionDetails ? "/dashboard/ga4-integration" : undefined}
                        />
                        <StatCard 
                            title="LEADS" 
                            value={ga4ReportLoading ? "..." : (metrics.totalLeads?.toLocaleString() ?? "-")}
                            subtext1={!ga4ConnectionDetails ? 'Connect GA4' : (ga4ReportError ? "Error loading" : "From Article Pages")}
                            href={!ga4ConnectionDetails ? "/dashboard/ga4-integration" : undefined}
                        />
                        <StatCard 
                            title="CONVERSIONS" 
                            value={ga4ReportLoading ? "..." : `${metrics.conversionRate?.toFixed(2) ?? '-'}%`}
                            subtext1={!ga4ConnectionDetails ? 'Connect GA4' : (ga4ReportError ? "Error loading" : "Conversion Rate")}
                            href={!ga4ConnectionDetails ? "/dashboard/ga4-integration" : undefined}
                        />
                        <StatCard 
                            title="REVENUE" 
                            value={ga4ReportLoading ? "..." : `${metrics.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (INR)`}
                            subtext1={!ga4ConnectionDetails ? 'Connect GA4' : (ga4ReportError ? "Error loading" : "From Article Pages")}
                            href={!ga4ConnectionDetails ? "/dashboard/ga4-integration" : undefined}
                        />
                    </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-5">
                     {/* High Impact Content */}
                    <div className="lg:col-span-3">
                        <Card>
                            <CardHeader>
                                <div className="flex justify-between items-center">
                                    <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" /> High Impact Content</CardTitle>
                                    <Dialog open={isViewAllContentOpen} onOpenChange={setIsViewAllContentOpen}>
                                        <DialogTrigger asChild>
                                            <Button variant="link" className="text-xs">View All</Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-4xl">
                                            <DialogHeader>
                                                <DialogTitle>High Impact Content</DialogTitle>
                                                <DialogDescription>
                                                    Top performing pages from Google Search Console for the selected period.
                                                </DialogDescription>
                                            </DialogHeader>
                                            <ScrollArea className="h-96">
                                                <Table>
                                                    <TableHeader>
                                                        <TableRow>
                                                            <TableHead>URL</TableHead>
                                                            <TableHead className="text-right">Clicks</TableHead>
                                                            <TableHead className="text-right">CTR</TableHead>
                                                            <TableHead className="text-right">Speed</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {highImpactContentLoading && (
                                                            <TableRow>
                                                                <TableCell colSpan={4} className="h-24 text-center">
                                                                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                        {!highImpactContentLoading && filteredHighImpactContent?.map(row => {
                                                            const score = pageSpeedData?.get(row.page);
                                                            const isLoadingRow = pageSpeedLoading && score === undefined;
                                                            return (
                                                                <TableRow key={row.page}>
                                                                    <TableCell className="font-medium truncate max-w-sm">
                                                                        <a href={row.page} target="_blank" rel="noopener noreferrer" className="hover:underline" title={row.page}>
                                                                            {row.page}
                                                                        </a>
                                                                    </TableCell>
                                                                    <TableCell className="text-right">{row.clicks.toLocaleString()}</TableCell>
                                                                    <TableCell className="text-right">{(row.ctr * 100).toFixed(1)}%</TableCell>
                                                                    <TableCell className="text-right">
                                                                        {isLoadingRow ? (
                                                                            <Loader2 className="h-4 w-4 animate-spin ml-auto"/>
                                                                        ) : typeof score === 'number' ? (
                                                                            <Badge className={cn(
                                                                                score > 89 ? 'bg-green-600' : score > 49 ? 'bg-yellow-500' : 'bg-red-600',
                                                                                "text-white"
                                                                            )}>
                                                                                {score}
                                                                            </Badge>
                                                                        ) : (
                                                                            <Badge variant="outline">-</Badge>
                                                                        )}
                                                                    </TableCell>
                                                                </TableRow>
                                                            )
                                                        })}
                                                        {!highImpactContentLoading && (!filteredHighImpactContent || filteredHighImpactContent.length === 0) && (
                                                             <TableRow>
                                                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                                                    No article page data from GSC for this period.
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                    </TableBody>
                                                </Table>
                                            </ScrollArea>
                                        </DialogContent>
                                    </Dialog>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Blog URL</TableHead>
                                            <TableHead className="text-right">Clicks</TableHead>
                                            <TableHead className="text-right">CTR</TableHead>
                                            <TableHead className="text-right">Speed</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {highImpactContentLoading ? (
                                            Array.from({ length: 5 }).map((_, index) => (
                                                <TableRow key={index}>
                                                    <TableCell colSpan={4} className="py-2"><Loader2 className="h-4 w-4 animate-spin mx-auto"/></TableCell>
                                                </TableRow>
                                            ))
                                        ) : highImpactContentError ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center text-destructive py-4">Could not load content.</TableCell>
                                            </TableRow>
                                        ) : !filteredHighImpactContent || filteredHighImpactContent.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center text-muted-foreground py-4">No article content data from GSC for this period.</TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredHighImpactContent.slice(0, 5).map((row) => {
                                                const pageUrl = row.page;
                                                const formattedCTR = (row.ctr * 100).toFixed(1) + '%';
                                                
                                                let ctrColor = "bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300";
                                                if (row.ctr * 100 > 5) {
                                                    ctrColor = "bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300";
                                                } else if (row.ctr * 100 < 2) {
                                                    ctrColor = "bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300";
                                                }

                                                const score = pageSpeedData?.get(row.page);
                                                const isLoadingRow = pageSpeedLoading && score === undefined;

                                                return (
                                                <TableRow key={row.page}>
                                                    <TableCell className="font-medium truncate" title={pageUrl}>
                                                        <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                                            {pageUrl}
                                                        </a>
                                                    </TableCell>
                                                    <TableCell className="text-right">{row.clicks.toLocaleString()}</TableCell>
                                                    <TableCell className="text-right"><Badge variant="secondary" className={cn(ctrColor)}>{formattedCTR}</Badge></TableCell>
                                                    <TableCell className="text-right">
                                                        {isLoadingRow ? (
                                                            <Loader2 className="h-4 w-4 animate-spin ml-auto"/>
                                                        ) : typeof score === 'number' ? (
                                                            <Badge className={cn(
                                                                score > 89 ? 'bg-green-600' : score > 49 ? 'bg-yellow-500' : 'bg-red-600',
                                                                "text-white"
                                                            )}>
                                                                {score}
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline">-</Badge>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                                )
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                    {/* User Leaderboard */}
                    <div className="lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5" /> User Leaderboard</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Name</TableHead>
                                            <TableHead className="text-right">Blogs</TableHead>
                                            <TableHead className="text-right">Rate</TableHead>
                                            <TableHead className="text-right">AI Score</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {userLeaderboard.length > 0 ? userLeaderboard.map(author => (
                                            <TableRow key={author.name}>
                                                <TableCell className="flex items-center gap-2 p-2">
                                                     <Avatar className="h-8 w-8">
                                                        <AvatarFallback>{author.name.charAt(0).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <span className="font-medium truncate" title={author.name}>{author.name.split('@')[0]}</span>
                                                </TableCell>
                                                <TableCell className="text-right">{author.blogs}</TableCell>
                                                <TableCell className="text-right text-green-500">{author.rate}%</TableCell>
                                                <TableCell className="text-right">{author.aiScore}</TableCell>
                                            </TableRow>
                                        )) : (
                                            <TableRow>
                                                <TableCell colSpan={4} className="text-center text-muted-foreground">No author data available.</TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </>
            )}
        </div>
    );
}
