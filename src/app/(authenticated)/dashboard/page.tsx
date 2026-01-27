
"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getWorkspaceBlogs, getUserWorkspaces, type Workspace, type BlogDocument, getWorkspaceMembers, type WorkspaceMember } from "@/lib/firebase/firestoreService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, BarChart3, TrendingUp, Compass, CheckCircle, Bot, FileEdit, ThumbsUp, ThumbsDown, ShieldCheck, ShieldX, Trophy } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { format, startOfWeek } from 'date-fns';
import dynamic from "next/dynamic";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";


const ResponsiveContainer = dynamic(
    () => import('recharts').then((mod) => mod.ResponsiveContainer),
    { 
        ssr: false,
        loading: () => <div className="h-full w-full flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground"/></div>
    }
);

// A gauge-like stat card for average scores
const StatGaugeCard = ({ title, value, icon: Icon, description, lowerIsBetter = false }: { title: string, value: number, icon: React.ElementType, description: string, lowerIsBetter?: boolean }) => {
    let scoreColorClass = "bg-destructive";

    if(lowerIsBetter) {
      if (value < 15) scoreColorClass = "bg-green-500";
      else if (value < 50) scoreColorClass = "bg-yellow-500";
    } else {
      if (value > 75) scoreColorClass = "bg-green-500";
      else if (value > 40) scoreColorClass = "bg-yellow-500";
    }
  
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center gap-2 text-sm font-medium">
            <Icon className="h-4 w-4 text-muted-foreground" /> {title}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-bold">{value}%</span>
            <Progress value={value} className={cn("h-2 flex-1", scoreColorClass)} indicatorClassName={scoreColorClass} />
          </div>
          <p className="text-xs text-muted-foreground mt-2">{description}</p>
        </CardContent>
      </Card>
    );
};

const SimpleStatCard = ({ title, value, icon: Icon }: { title: string, value: string | number, icon: React.ElementType }) => (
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

export default function DashboardPage() {
    const { user, userRole, loading: authLoading } = useAuth();
    const router = useRouter();
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');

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

    const qualityMetrics = useMemo(() => {
        if (!blogs || blogs.length === 0) {
            return {
                avgSeoScore: 0,
                avgAiScore: 0,
                avgInfoGainScore: 0,
                avgReadinessScore: 0,
                seoTrend: [],
            };
        }

        let totalSeo = 0, totalAi = 0, totalInfoGain = 0, totalReadiness = 0, count = 0;
        const blogsWithMetrics = blogs.filter(b => 
            typeof b.seoScore === 'number' &&
            typeof b.authenticityScore === 'number' &&
            typeof b.informationGainScore === 'number' &&
            typeof b.readinessScore === 'number'
        );

        if (blogsWithMetrics.length === 0) {
             return {
                avgSeoScore: 0,
                avgAiScore: 0,
                avgInfoGainScore: 0,
                avgReadinessScore: 0,
                seoTrend: [],
            };
        }
        
        blogsWithMetrics.forEach(blog => {
            totalSeo += blog.seoScore!;
            totalAi += blog.authenticityScore!;
            totalInfoGain += blog.informationGainScore!;
            totalReadiness += blog.readinessScore!;
            count++;
        });
        
        const seoTrendData = blogsWithMetrics
            .sort((a,b) => a.createdAt.seconds - b.createdAt.seconds)
            .reduce((acc, blog) => {
                const week = format(startOfWeek(blog.createdAt.toDate()), 'yyyy-MM-dd');
                if (!acc[week]) {
                    acc[week] = { scores: [], count: 0 };
                }
                acc[week].scores.push(blog.seoScore!);
                acc[week].count++;
                return acc;
            }, {} as Record<string, {scores: number[], count: number}>);
        
        const seoTrend = Object.entries(seoTrendData).map(([date, data]) => ({
            date: format(new Date(date), 'MMM d'),
            'SEO Score': Math.round(data.scores.reduce((a, b) => a + b, 0) / data.count),
        }));

        const avgSeoScore = Math.round(totalSeo / count);
        const avgAiScore = Math.round(totalAi / count);
        const avgInfoGainScore = Math.round(totalInfoGain / count);
        const avgReadinessScore = Math.round(totalReadiness / count);
        
        return {
            avgSeoScore,
            avgAiScore,
            avgInfoGainScore,
            avgReadinessScore,
            seoTrend,
        };
    }, [blogs]);

    const teamMetrics = useMemo(() => {
        if (!blogs || !members) {
            return {
                throughput: { inReview: 0, approved: 0, rejected: 0 },
                complianceFunnel: { compliant: 0, nonCompliant: 0 },
                authorLeaderboard: [],
            };
        }

        const throughput = {
            inReview: blogs.filter(b => b.reviewStatus === 'inReview').length,
            approved: blogs.filter(b => b.reviewStatus === 'approved').length,
            rejected: blogs.filter(b => b.reviewStatus === 'rejected').length,
        };

        const complianceFunnel = {
            compliant: blogs.filter(b => b.complianceStatus === 'compliant').length,
            nonCompliant: blogs.filter(b => b.complianceStatus === 'nonCompliant').length,
        };

        const authorStats: Record<string, { submitted: number, approved: number, rejected: number }> = {};

        blogs.forEach(blog => {
            if (!blog.userId) return;
            if (!authorStats[blog.userId]) {
                authorStats[blog.userId] = { submitted: 0, approved: 0, rejected: 0 };
            }
            authorStats[blog.userId].submitted++;
            if (blog.reviewStatus === 'approved') authorStats[blog.userId].approved++;
            if (blog.reviewStatus === 'rejected') authorStats[blog.userId].rejected++;
        });
        
        const memberMap = new Map(members.map(m => [m.userId, m.email]));

        const authorLeaderboard = Object.entries(authorStats)
            .map(([userId, stats]) => {
                const totalReviewed = stats.approved + stats.rejected;
                return {
                    authorId: userId,
                    authorName: memberMap.get(userId) || 'Unknown Author',
                    articlesSubmitted: stats.submitted,
                    approvalRate: totalReviewed > 0 ? Math.round((stats.approved / totalReviewed) * 100) : 0,
                }
            })
            .sort((a,b) => b.articlesSubmitted - a.articlesSubmitted);

        return { throughput, complianceFunnel, authorLeaderboard };

    }, [blogs, members]);

    const isLoading = authLoading || workspacesLoading || (!!selectedWorkspaceId && (blogsLoading || membersLoading));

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
                    <h1 className="text-2xl font-headline font-semibold flex items-center gap-2"><BarChart3 className="h-6 w-6 text-primary" /> Dashboard</h1>
                    <p className="text-muted-foreground">Workspace content quality and performance metrics.</p>
                </div>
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
            </div>

            {selectedWorkspaceId && (!blogs || blogs.length === 0) ? (
                <Card>
                    <CardContent className="p-6 text-center text-muted-foreground">
                        No blog data available for this workspace to generate reports.
                    </CardContent>
                </Card>
            ) : (
            <>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <StatGaugeCard title="Avg. SEO Score" value={qualityMetrics.avgSeoScore} icon={TrendingUp} description="Average on-page SEO effectiveness." />
                    <StatGaugeCard title="Avg. AI Score" value={qualityMetrics.avgAiScore} icon={Bot} description="Average AI content score. Lower is better." lowerIsBetter />
                    <StatGaugeCard title="Avg. Information Gain" value={qualityMetrics.avgInfoGainScore} icon={Compass} description="Average score for originality and value." />
                    <StatGaugeCard title="Avg. Readiness Score" value={qualityMetrics.avgReadinessScore} icon={CheckCircle} description="Average score for publish-readiness." />
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    <SimpleStatCard title="In Review" value={teamMetrics.throughput.inReview} icon={FileEdit} />
                    <SimpleStatCard title="Approved" value={teamMetrics.throughput.approved} icon={ThumbsUp} />
                    <SimpleStatCard title="Rejected" value={teamMetrics.throughput.rejected} icon={ThumbsDown} />
                    <SimpleStatCard title="Compliance Approved" value={teamMetrics.complianceFunnel.compliant} icon={ShieldCheck} />
                    <SimpleStatCard title="Compliance Rejected" value={teamMetrics.complianceFunnel.nonCompliant} icon={ShieldX} />
                </div>
                
                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>SEO Score Trend</CardTitle>
                            <CardDescription>Average SEO score of articles created per week.</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[300px] w-full">
                           <ResponsiveContainer>
                                <LineChart data={qualityMetrics.seoTrend} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                                    <YAxis fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                                    <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }} />
                                    <Legend />
                                    <Line type="monotone" dataKey="SEO Score" stroke="hsl(var(--primary))" strokeWidth={2} activeDot={{ r: 8 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                    
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Trophy /> Author Leaderboard</CardTitle>
                            <CardDescription>Author performance in this workspace.</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[300px] w-full overflow-y-auto">
                             <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Author</TableHead>
                                        <TableHead>Submitted</TableHead>
                                        <TableHead>Approval</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {teamMetrics.authorLeaderboard.length > 0 ? teamMetrics.authorLeaderboard.map(author => (
                                        <TableRow key={author.authorId}>
                                            <TableCell className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6">
                                                     <AvatarFallback>{author.authorName.charAt(0).toUpperCase()}</AvatarFallback>
                                                </Avatar>
                                                <span className="font-medium truncate" title={author.authorName}>{author.authorName}</span>
                                            </TableCell>
                                            <TableCell className="text-center">{author.articlesSubmitted}</TableCell>
                                            <TableCell className="text-center">{author.approvalRate}%</TableCell>
                                        </TableRow>
                                    )) : (
                                        <TableRow>
                                            <TableCell colSpan={3} className="text-center text-muted-foreground">No author data yet.</TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </>
            )}
        </div>
    );
}
