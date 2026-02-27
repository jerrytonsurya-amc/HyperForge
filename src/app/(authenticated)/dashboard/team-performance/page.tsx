
"use client";

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAllBlogsForAdmin, getAllWorkspaceMembersForAdmin, type BlogDocument, type WorkspaceMember, getAllWorkspacesForAdmin, type Workspace } from '@/lib/firebase/firestoreService';
import { Timestamp } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  List,
  CheckCircle,
  Calendar as CalendarIcon,
  Search,
  Download,
  Filter,
  Clock,
  Square,
  Loader2,
  ListChecks,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from 'recharts';
import { differenceInDays, addDays, format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { DateRange } from 'react-day-picker';
import { cn } from '@/lib/utils';
import Link from 'next/link';


const stageLevelItemsData = [
    { stage: 'Total Requirements', count: 300 },
    { stage: 'Compliance Review', count: 200 },
    { stage: 'SEO Corrections', count: 154 },
    { stage: 'Published', count: 15 },
];

const PIE_CHART_COLORS = ['#3b82f6', '#f97316', '#84cc16', '#a855f7'];

const StatCard = ({ title, value, icon: Icon, subtext, isLoading, href }: { title: string, value: string, icon: React.ElementType, subtext?: string, isLoading?: boolean, href?: string }) => {
    const cardContent = (
        <Card className="hover:bg-muted/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
            {isLoading ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            ) : (
                <>
                <div className="text-2xl font-bold">{value}</div>
                {subtext && <p className="text-xs text-muted-foreground">{subtext}</p>}
                </>
            )}
            </CardContent>
        </Card>
    );

    if (href) {
        return <Link href={href}>{cardContent}</Link>;
    }
    return cardContent;
};

const WorkflowStatusIcon = ({ status }: { status: boolean | { status: 'alert', value: number } }) => {
    if (typeof status === 'boolean') {
        return status ? <CheckCircle className="h-5 w-5 text-green-500" /> : <Square className="h-5 w-5 text-muted-foreground" />;
    }
    if (status.status === 'alert') {
        return (
            <div className="flex items-center gap-1 text-yellow-500">
                <ListChecks className="h-5 w-5" />
                <span className="text-xs">({status.value})</span>
            </div>
        );
    }
    return <Square className="h-5 w-5 text-muted-foreground" />;
};


export default function TeamPerformanceDashboardPage() {
    const { data: allBlogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
        queryKey: ['allBlogsAdminForPerformance'],
        queryFn: getAllBlogsForAdmin,
    });

    const { data: allMembers, isLoading: membersLoading, error: membersError } = useQuery<WorkspaceMember[], Error>({
        queryKey: ['allWorkspaceMembersAdmin'],
        queryFn: getAllWorkspaceMembersForAdmin,
    });

    const { data: workspaces, isLoading: workspacesLoading } = useQuery<Workspace[], Error>({
        queryKey: ['allWorkspacesAdminForPerformance'],
        queryFn: getAllWorkspacesForAdmin,
    });

    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('all');
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
      from: addDays(new Date(), -29),
      to: new Date(),
    });

    const filteredBlogs = useMemo(() => {
        if (!allBlogs) return [];

        let blogs = allBlogs;

        if (selectedWorkspaceId !== 'all') {
            blogs = blogs.filter(b => b.workspaceId === selectedWorkspaceId);
        }

        if (dateRange?.from) {
            const from = dateRange.from;
            const to = dateRange.to || new Date();
            const toEndDate = new Date(to.getTime());
            toEndDate.setHours(23, 59, 59, 999);

            blogs = blogs.filter(blog => {
                const activityDate = (blog.createdAt as Timestamp)?.toDate();
                return activityDate && activityDate >= from && activityDate <= toEndDate;
            });
        }
        
        return blogs;
    }, [allBlogs, selectedWorkspaceId, dateRange]);
    
    const filteredMembers = useMemo(() => {
        if (!allMembers) return [];
        if (selectedWorkspaceId !== 'all') {
            return allMembers.filter(m => m.workspaceId === selectedWorkspaceId);
        }
        return allMembers;
    }, [allMembers, selectedWorkspaceId]);

    const metrics = useMemo(() => {
        if (!filteredBlogs) {
            return {
                toDo: 0,
                inProgress: 0,
                published: 0,
                avgTat: 0,
            };
        }

        const toDo = filteredBlogs.filter(b => b.reviewStatus === 'brief').length;
        const inProgress = filteredBlogs.filter(b => b.reviewStatus === 'inReview').length;
        const published = filteredBlogs.filter(b => b.complianceStatus === 'published').length;

        // For TAT calculation, we need to look up briefs in the unfiltered list
        const blogsMap = new Map<string, BlogDocument>((allBlogs || []).map(b => [b.id, b]));

        const publishedFromBriefs = filteredBlogs.filter(
            b => b.complianceStatus === 'published' && b.publishedAt && b.briefId && blogsMap.has(b.briefId)
        );

        let totalDays = 0;
        if (publishedFromBriefs.length > 0) {
            const totalMilliseconds = publishedFromBriefs.reduce((sum, blog) => {
                const brief = blogsMap.get(blog.briefId!);
                if (brief && brief.createdAt) {
                    const publishedDate = (blog.publishedAt as Timestamp).toDate();
                    const createdDate = (brief.createdAt as Timestamp).toDate();
                    return sum + (publishedDate.getTime() - createdDate.getTime());
                }
                return sum;
            }, 0);
            
            const avgMilliseconds = totalMilliseconds / publishedFromBriefs.length;
            totalDays = Math.round(avgMilliseconds / (1000 * 60 * 60 * 24));
        }
        
        return {
            toDo,
            inProgress,
            published,
            avgTat: totalDays,
        };
    }, [filteredBlogs, allBlogs]);

    const workflowData = useMemo(() => {
        if (!filteredBlogs) return [];
    
        const now = new Date();
    
        return filteredBlogs.map(blog => {
            let seoStatus: boolean | { status: 'alert', value: number } = false;
            let contentStatus: boolean | { status: 'alert', value: number } = false;
            let complianceStatus: boolean | { status: 'alert', value: number } = false;
            let publishStatus: boolean | { status: 'alert', value: number } = false;
            let currentStage = 'Brief';
            let owner = blog.writerName || 'Unassigned';
            let status = 'Brief';
            let daysInStage = 0;
            let totalTat: number | string = '-';
    
            const lastUpdated = (blog.updatedAt as Timestamp)?.toDate();
            if (lastUpdated) {
                daysInStage = differenceInDays(now, lastUpdated);
            }
    
            // SEO: Passed if not in 'brief' stage
            if (blog.reviewStatus && blog.reviewStatus !== 'brief') {
                seoStatus = true;
            }

            // CONTENT
            if (blog.reviewStatus === 'approved' || blog.complianceStatus) {
                contentStatus = true;
            } else if (blog.reviewStatus === 'rejected') {
                contentStatus = { status: 'alert', value: daysInStage };
            } else if (blog.reviewStatus === 'inReview' && blog.dueDate && differenceInDays(now, blog.dueDate.toDate()) > 0) {
                contentStatus = { status: 'alert', value: differenceInDays(now, blog.dueDate.toDate()) };
            }

            // COMPLIANCE
            if (blog.complianceStatus === 'compliant' || blog.complianceStatus === 'published') {
                complianceStatus = true;
            } else if (blog.complianceStatus === 'nonCompliant') {
                complianceStatus = { status: 'alert', value: daysInStage };
            }

            // PUBLISH
            if (blog.complianceStatus === 'published') {
                publishStatus = true;
            } else if (blog.complianceStatus === 'compliant') {
                publishStatus = { status: 'alert', value: daysInStage };
            }

            // CURRENT STAGE & OWNER
            if (blog.complianceStatus === 'published') {
                currentStage = 'Published'; status = 'Published'; owner = 'CMS Team';
            } else if (blog.complianceStatus === 'compliant') {
                currentStage = 'Publish'; status = 'Publishing'; owner = 'CMS Team';
            } else if (blog.complianceStatus === 'nonCompliant') {
                currentStage = 'Compliance'; status = 'Revision Needed'; owner = blog.writerName || 'Content Team';
            } else if (blog.reviewStatus === 'approved') { // This includes pending compliance, non-compliant, etc.
                currentStage = 'Compliance'; status = 'In Review'; owner = 'Compliance Team';
            } else if (blog.reviewStatus === 'rejected') {
                currentStage = 'Content'; status = 'Revision Needed'; owner = blog.writerName || 'Content Team';
            } else if (blog.reviewStatus === 'inReview') {
                currentStage = 'Content'; status = 'In Review'; owner = 'Review Team';
            } else if (blog.reviewStatus === 'draft') {
                currentStage = 'Content'; status = 'Draft'; owner = blog.writerName || 'Content Team';
            } else {
                currentStage = 'Brief'; status = 'Brief'; owner = blog.writerName || 'Unassigned';
            }

            // TOTAL TAT
            if (blog.complianceStatus === 'published' && blog.publishedAt) {
                const briefCreatedAt = (allBlogs || []).find(b => b.id === blog.briefId)?.createdAt;
                const startDate = briefCreatedAt || blog.createdAt;
                if (startDate) {
                    totalTat = differenceInDays(blog.publishedAt.toDate(), startDate.toDate());
                }
            }
    
            return {
                title: blog.title,
                seo: seoStatus,
                content: contentStatus,
                compliance: complianceStatus,
                publish: publishStatus,
                currentStage,
                days: daysInStage,
                totalTat,
                owner,
                status,
            };
        });
    }, [filteredBlogs, allBlogs]);

    const teamWorkload = useMemo(() => {
        if (!filteredBlogs || !filteredMembers) return [];
    
        let unassignedCount = 0;
        const briefCounts = new Map<string, number>();
    
        filteredBlogs.forEach(blog => {
            if (blog.reviewStatus === 'brief') {
                if (blog.userId) {
                    briefCounts.set(blog.userId, (briefCounts.get(blog.userId) || 0) + 1);
                } else {
                    unassignedCount++;
                }
            }
        });
    
        const uniqueMembers = new Map<string, string>();
        filteredMembers.forEach(member => {
            if (!uniqueMembers.has(member.userId)) {
                uniqueMembers.set(member.userId, member.email);
            }
        });
    
        const memberWorkload = Array.from(uniqueMembers.entries()).map(([userId, email]) => ({
            stage: email.split('@')[0], // Display name before @
            count: briefCounts.get(userId) || 0,
        }));
    
        const sortedWorkload = memberWorkload.sort((a, b) => b.count - a.count);
        
        const finalWorkload = [];
        if (unassignedCount > 0) {
            finalWorkload.push({ stage: 'Unassigned', count: unassignedCount });
        }
        finalWorkload.push(...sortedWorkload);
        
        return finalWorkload;
    
    }, [filteredBlogs, filteredMembers]);

    const teamStageCounts = useMemo(() => {
        if (!filteredBlogs) {
            return {
                brief: 0,
                contentReview: 0,
                complianceReview: 0,
                readyToPublish: 0,
                published: 0,
            };
        }

        const counts = {
            brief: 0,
            contentReview: 0,
            complianceReview: 0,
            readyToPublish: 0,
            published: 0,
        };

        filteredBlogs.forEach(blog => {
            if (blog.complianceStatus === 'published') {
                counts.published++;
            } else if (blog.complianceStatus === 'compliant') {
                counts.readyToPublish++;
            } else if (blog.reviewStatus === 'approved') { // This includes pending compliance, non-compliant, etc.
                counts.complianceReview++;
            } else if (blog.reviewStatus === 'inReview' || blog.reviewStatus === 'draft' || blog.reviewStatus === 'rejected') {
                counts.contentReview++;
            } else if (blog.reviewStatus === 'brief') {
                counts.brief++;
            }
        });

        return counts;

    }, [filteredBlogs]);

    const blogsByStageChartData = useMemo(() => {
        if (!teamStageCounts) return [];
        return [
            { name: 'Compliance', value: teamStageCounts.complianceReview },
            { name: 'Content', value: teamStageCounts.contentReview },
            { name: 'SEO Review', value: teamStageCounts.brief },
            { name: 'Published', value: teamStageCounts.readyToPublish + teamStageCounts.published },
        ].filter(item => item.value > 0);
    }, [teamStageCounts]);

    const isLoading = blogsLoading || membersLoading || workspacesLoading;
    const workspaceLink = selectedWorkspaceId === 'all' ? '/dashboard/workspaces' : `/dashboard/workspaces/${selectedWorkspaceId}`;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <h1 className="text-2xl font-headline font-semibold">Team Performance Dashboard</h1>
                <div className="flex flex-wrap items-center gap-2">
                    <Select value={selectedWorkspaceId} onValueChange={setSelectedWorkspaceId} disabled={isLoading}>
                        <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="Select Workspace" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Workspaces</SelectItem>
                            {workspaces?.map((ws) => (
                                <SelectItem key={ws.id} value={ws.id}>
                                    {ws.name}
                                </SelectItem>
                            ))}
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

            {/* Stat Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard title="To Do" value={metrics.toDo.toString()} icon={List} isLoading={isLoading} href={workspaceLink} />
                <StatCard title="In Progress" value={metrics.inProgress.toString()} icon={Clock} isLoading={isLoading} subtext={`${metrics.inProgress} units in review`} href={workspaceLink} />
                <StatCard title="Published" value={metrics.published.toString()} icon={CheckCircle} isLoading={isLoading} href={workspaceLink} />
                <StatCard title="Avg. TAT" value={`${metrics.avgTat} Days`} icon={CalendarIcon} isLoading={isLoading} href={workspaceLink} />
            </div>

            {/* Workflow Tracking */}
            <Card>
                <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <CardTitle>Workflow Tracking</CardTitle>
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Search blog..." className="pl-8" />
                            </div>
                            <Button variant="outline" size="icon"><Filter className="h-4 w-4" /></Button>
                            <Button variant="outline"><Download className="mr-2 h-4 w-4" /> Export CSV</Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Blog Title</TableHead>
                                <TableHead>SEO</TableHead>
                                <TableHead>Content</TableHead>
                                <TableHead>Compliance</TableHead>
                                <TableHead>Publish</TableHead>
                                <TableHead>Current Stage</TableHead>
                                <TableHead>Days</TableHead>
                                <TableHead>Total TAT</TableHead>
                                <TableHead>Owner</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow>
                                    <TableCell colSpan={10} className="h-24 text-center">
                                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                                    </TableCell>
                                </TableRow>
                            ) : workflowData.map((row, index) => (
                                <TableRow key={index}>
                                    <TableCell className="font-medium">{row.title}</TableCell>
                                    <TableCell><WorkflowStatusIcon status={row.seo} /></TableCell>
                                    <TableCell><WorkflowStatusIcon status={row.content} /></TableCell>
                                    <TableCell><WorkflowStatusIcon status={row.compliance} /></TableCell>
                                    <TableCell><WorkflowStatusIcon status={row.publish} /></TableCell>
                                    <TableCell>{row.currentStage}</TableCell>
                                    <TableCell>{row.days}</TableCell>
                                    <TableCell>{row.totalTat}</TableCell>
                                    <TableCell>{row.owner}</TableCell>
                                    <TableCell>
                                        <Badge variant={row.status === 'In Review' ? 'secondary' : row.status === 'Revision Needed' ? 'destructive' : row.status === 'Publishing' ? 'default' : 'outline'}>
                                            {row.status}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            {/* Workload Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-1">
                    <CardHeader>
                        <CardTitle className="text-sm font-semibold">INDIVIDUAL WORKLOAD</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {isLoading ? (
                            <div className="flex justify-center items-center h-full">
                                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                        ) : (
                            <ul className="space-y-3">
                                {teamWorkload.map(item => (
                                    <li key={item.stage} className="flex justify-between items-center text-sm">
                                        <span className="truncate" title={item.stage}>{item.stage}</span>
                                        <Badge variant="secondary" className="px-3 py-1">{item.count}</Badge>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>

                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm font-semibold">Team Workload</CardTitle>
                        </CardHeader>
                        <CardContent>
                           {isLoading ? (
                                <div className="flex justify-center items-center h-full">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>STAGE</TableHead>
                                            <TableHead className="text-right">COUNT</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        <TableRow>
                                            <TableCell>Brief</TableCell>
                                            <TableCell className="text-right">{teamStageCounts.brief}</TableCell>
                                        </TableRow>
                                        <TableRow>
                                            <TableCell>Content Review</TableCell>
                                            <TableCell className="text-right">{teamStageCounts.contentReview}</TableCell>
                                        </TableRow>
                                         <TableRow>
                                            <TableCell>Compliance Review</TableCell>
                                            <TableCell className="text-right">{teamStageCounts.complianceReview}</TableCell>
                                        </TableRow>
                                        <TableRow>
                                            <TableCell>Ready to Publish</TableCell>
                                            <TableCell className="text-right">{teamStageCounts.readyToPublish}</TableCell>
                                        </TableRow>
                                        <TableRow>
                                            <TableCell>Published</TableCell>
                                            <TableCell className="text-right">{teamStageCounts.published}</TableCell>
                                        </TableRow>
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm font-semibold">STAGE LEVEL ITEMS</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>STAGE</TableHead>
                                        <TableHead>COUNT</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {stageLevelItemsData.map(row => (
                                        <TableRow key={row.stage}>
                                            <TableCell>{row.stage}</TableCell>
                                            <TableCell>{row.count}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Blogs by Stage */}
             <Card className="w-full sm:w-1/2 lg:w-1/3">
                <CardHeader>
                    <CardTitle className="text-sm font-semibold">BLOGS BY STAGE</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                    {isLoading ? (
                        <div className="flex justify-center items-center h-full">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : blogsByStageChartData.length === 0 ? (
                        <div className="flex justify-center items-center h-full text-sm text-muted-foreground">
                            No blog data available.
                        </div>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={blogsByStageChartData}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    outerRadius={80}
                                    fill="#8884d8"
                                    dataKey="value"
                                >
                                    {blogsByStageChartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={PIE_CHART_COLORS[index % PIE_CHART_COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend wrapperStyle={{fontSize: "12px"}}/>
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>

            {/* Footer */}
            <footer className="text-center text-sm text-muted-foreground pt-8">
                © {new Date().getFullYear()} AI Blog Platform Management Dashboard
                <div className="flex justify-center gap-4 mt-2">
                    <a href="#" className="hover:underline">Privacy Policy</a>
                    <a href="#" className="hover:underline">Service Status</a>
                    <a href="#" className="hover:underline">Support</a>
                </div>
            </footer>
        </div>
    );
}
