
"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { getWorkspaceBlogs, getUserWorkspaces, type Workspace, type BlogDocument } from "@/lib/firebase/firestoreService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, BarChart3, TrendingUp, Compass, CheckCircle, Bot } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { format, startOfWeek } from 'date-fns';
import dynamic from "next/dynamic";

const ResponsiveContainer = dynamic(
    () => import('recharts').then((mod) => mod.ResponsiveContainer),
    { 
        ssr: false,
        loading: () => <div className="h-full w-full flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground"/></div>
    }
);

// A gauge-like stat card for average scores
const StatGaugeCard = ({ title, value, icon: Icon, description, lowerIsBetter = false }: { title: string, value: number, icon: React.ElementType, description: string, lowerIsBetter?: boolean }) => {
    let scoreColor = "bg-destructive";

    if(lowerIsBetter) {
      if (value < 15) scoreColor = "bg-green-500";
      else if (value < 50) scoreColor = "bg-yellow-500";
    } else {
      if (value > 75) scoreColor = "bg-green-500";
      else if (value > 40) scoreColor = "bg-yellow-500";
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
            <Progress value={value} className={cn("h-2 flex-1", scoreColor)} />
          </div>
          <p className="text-xs text-muted-foreground mt-2">{description}</p>
        </CardContent>
      </Card>
    );
};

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

    const metrics = useMemo(() => {
        if (!blogs || blogs.length === 0) {
            return {
                avgSeoScore: 0,
                avgAiScore: 0,
                avgInfoGainScore: 0,
                avgReadinessScore: 0,
                seoTrend: [],
                metricAverages: [],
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
                metricAverages: [],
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

        const metricAverages = [
            { subject: 'SEO', value: avgSeoScore, fullMark: 100 },
            { subject: 'AI Score', value: avgAiScore, fullMark: 100 },
            { subject: 'Info Gain', value: avgInfoGainScore, fullMark: 100 },
            { subject: 'Readiness', value: avgReadinessScore, fullMark: 100 },
        ];
        
        return {
            avgSeoScore,
            avgAiScore,
            avgInfoGainScore,
            avgReadinessScore,
            seoTrend,
            metricAverages,
        };
    }, [blogs]);

    const isLoading = authLoading || workspacesLoading || (!!selectedWorkspaceId && blogsLoading);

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

            {selectedWorkspaceId && !blogsLoading && (!blogs || blogs.length === 0) ? (
                <Card>
                    <CardContent className="p-6 text-center text-muted-foreground">
                        No blog data available for this workspace to generate reports.
                    </CardContent>
                </Card>
            ) : (
            <>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <StatGaugeCard title="Avg. SEO Score" value={metrics.avgSeoScore} icon={TrendingUp} description="Average on-page SEO effectiveness." />
                    <StatGaugeCard title="Avg. AI Score" value={metrics.avgAiScore} icon={Bot} description="Average AI content score. Lower is better." lowerIsBetter />
                    <StatGaugeCard title="Avg. Information Gain" value={metrics.avgInfoGainScore} icon={Compass} description="Average score for originality and value." />
                    <StatGaugeCard title="Avg. Readiness Score" value={metrics.avgReadinessScore} icon={CheckCircle} description="Average score for publish-readiness." />
                </div>
                
                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>SEO Score Trend</CardTitle>
                            <CardDescription>Average SEO score of articles created per week.</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[300px] w-full">
                           <ResponsiveContainer>
                                <LineChart data={metrics.seoTrend} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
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
                            <CardTitle>Content Metrics Breakdown</CardTitle>
                            <CardDescription>Average scores across key quality metrics.</CardDescription>
                        </CardHeader>
                        <CardContent className="h-[300px] w-full">
                            <ResponsiveContainer>
                                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={metrics.metricAverages}>
                                    <PolarGrid />
                                    <PolarAngleAxis dataKey="subject" fontSize={12} />
                                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                                    <Radar name="Average Score" dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.6} />
                                    <Tooltip contentStyle={{ background: "hsl(var(--background))", border: "1px solid hsl(var(--border))" }} />
                                </RadarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>
            </>
            )}
        </div>
    );
}
