
"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getAllBlogsForAdmin, getAllWorkspacesForAdmin, getAllWorkspaceMembersForAdmin, getRequirements, saveRequirement, type BlogDocument, type Workspace, type WorkspaceMember, type RequirementDocument } from "@/lib/firebase/firestoreService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Eye, BookOpen, ThumbsUp, ThumbsDown, ShieldCheck as ShieldCheckIcon, ShieldX, Users, FileText, ArrowDown, ArrowUp, Calendar as CalendarIcon, X, User, Trophy, TrafficCone, Download, ListChecks, PlusCircle, Briefcase } from "lucide-react";
import { Timestamp } from "firebase/firestore";
import { DateRange } from "react-day-picker";
import { addDays, format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import * as XLSX from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";


const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "N/A";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

type CombinedStatus = 
  | 'Draft'
  | 'In Review'
  | 'Review Approved'
  | 'Review Disapproved'
  | 'Pending Compliance'
  | 'Compliance Approved'
  | 'Compliance Disapproved';

const getCombinedStatus = (blog: BlogDocument): CombinedStatus => {
    if (blog.complianceStatus === 'compliant') return 'Compliance Approved';
    if (blog.complianceStatus === 'nonCompliant') return 'Compliance Disapproved';
    if (blog.reviewStatus === 'approved') {
        if (blog.complianceStatus === 'pending' || blog.complianceStatus === 'needsManualReview') {
            return 'Pending Compliance';
        }
        return 'Review Approved';
    }
    if (blog.reviewStatus === 'rejected') return 'Review Disapproved';
    if (blog.reviewStatus === 'inReview') return 'In Review';
    return 'Draft';
};

const getCombinedStatusBadgeVariant = (status: CombinedStatus) => {
    switch (status) {
      case 'Compliance Approved':
      case 'Review Approved':
        return 'default'; // Green
      case 'Compliance Disapproved':
      case 'Review Disapproved':
        return 'destructive'; // Red
      case 'Pending Compliance':
      case 'In Review':
        return 'secondary'; // Yellow-ish/Gray
      case 'Draft':
      default:
        return 'outline'; // Default outline
    }
};


const StatCard = ({ title, value, icon: Icon, comparisonValue, previousValue, comparisonLabel }: { title: string, value: string | number, icon: React.ElementType, comparisonValue?: number, previousValue?: string | number, comparisonLabel?: string }) => {
  const hasComparison = typeof comparisonValue === 'number' && isFinite(comparisonValue);
  const isPositive = hasComparison && comparisonValue >= 0;
  const isNegative = hasComparison && comparisonValue < 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {hasComparison ? (
          <div className="text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
                <span className={cn("font-semibold", isPositive && "text-green-600", isNegative && "text-red-600")}>
                    {isPositive ? <ArrowUp className="inline h-3 w-3" /> : <ArrowDown className="inline h-3 w-3" />}
                    {Math.abs(comparisonValue)}%
                </span>
                <span>vs. prev. period</span>
            </div>
             {typeof previousValue !== 'undefined' ? <div className="mt-1">({previousValue} in comparison)</div> : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

function calculateMetrics(blogs: BlogDocument[] | undefined) {
    if (!blogs) return {
      totalBlogs: 0,
      sentForReview: 0,
      reviewApproved: 0,
      reviewDisapproved: 0,
      complianceApproved: 0,
      complianceDisapproved: 0,
    };
    return {
      totalBlogs: blogs.length,
      sentForReview: blogs.filter(b => b.workspaceId).length,
      reviewApproved: blogs.filter(b => b.reviewStatus === 'approved').length,
      reviewDisapproved: blogs.filter(b => b.reviewStatus === 'rejected').length,
      complianceApproved: blogs.filter(b => b.complianceStatus === 'compliant').length,
      complianceDisapproved: blogs.filter(b => b.complianceStatus === 'nonCompliant').length,
    };
}


export default function AdminDashboardPage() {
  const { user, userRole, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: addDays(new Date(), -29),
    to: new Date(),
  });
  const [comparisonDateRange, setComparisonDateRange] = useState<DateRange | undefined>();
  const [compare, setCompare] = useState(false);
  const [selectedAuthor, setSelectedAuthor] = useState<string>('all');
  const [selectedWorkspace, setSelectedWorkspace] = useState<string>('all');
  
  const [isRequirementsDialogOpen, setIsRequirementsDialogOpen] = useState(false);
  const [newRequirementsCount, setNewRequirementsCount] = useState<number | string>('');
  const [newRequirementsDateRange, setNewRequirementsDateRange] = useState<DateRange | undefined>();
  const [newRequirementsWorkspaceId, setNewRequirementsWorkspaceId] = useState<string>('');


  useEffect(() => {
    if (!authLoading && userRole !== ROLES.ADMIN) {
      router.replace('/dashboard');
    }
  }, [userRole, authLoading, router]);

  const { data: allBlogs, isLoading: blogsLoading, error: blogsError } = useQuery<BlogDocument[], Error>({
    queryKey: ['allBlogsAdmin'],
    queryFn: getAllBlogsForAdmin,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const { data: workspaces, isLoading: workspacesLoading, error: workspacesError } = useQuery<Workspace[], Error>({
    queryKey: ['allWorkspacesAdmin'],
    queryFn: getAllWorkspacesForAdmin,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const { data: allMembers, isLoading: membersLoading, error: membersError } = useQuery<WorkspaceMember[], Error>({
    queryKey: ['allWorkspaceMembersAdmin'],
    queryFn: getAllWorkspaceMembersForAdmin,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const { data: allRequirements, isLoading: requirementsLoading, error: requirementsError } = useQuery<RequirementDocument[], Error>({
    queryKey: ['allRequirements'],
    queryFn: getRequirements,
    enabled: !authLoading && userRole === ROLES.ADMIN,
  });

  const { mutate: saveNewRequirement, isPending: isSavingRequirement } = useMutation({
    mutationFn: async () => {
      const count = Number(newRequirementsCount);
      if (!user?.uid) throw new Error("User not authenticated.");
      if (isNaN(count) || count <= 0) throw new Error("Requirements count must be a positive number.");
      if (!newRequirementsDateRange?.from || !newRequirementsDateRange?.to) throw new Error("Please select a valid date range.");
      if (!newRequirementsWorkspaceId) throw new Error("Please select a workspace.");
      
      await saveRequirement({
        count: count,
        startDate: newRequirementsDateRange.from,
        endDate: newRequirementsDateRange.to,
        userId: user.uid,
        workspaceId: newRequirementsWorkspaceId,
      });
    },
    onSuccess: () => {
      toast({ title: "Requirements Saved" });
      queryClient.invalidateQueries({ queryKey: ['allRequirements'] });
      setIsRequirementsDialogOpen(false);
      setNewRequirementsCount("");
      setNewRequirementsDateRange(undefined);
      setNewRequirementsWorkspaceId('');
    },
    onError: (error: Error) => {
      toast({ title: "Save Failed", description: error.message, variant: "destructive" });
    }
  });


  const uniqueAuthors = useMemo(() => {
    if (!allBlogs || !allMembers) return [];
    
    const authorMap = new Map<string, { id: string, name: string }>();

    allMembers.forEach(member => {
        if (member.userId) {
            authorMap.set(member.userId, { id: member.userId, name: member.email });
        }
    });

    allBlogs.forEach(blog => {
        if (blog.userId && blog.writerName) {
            if (!authorMap.has(blog.userId)) {
                authorMap.set(blog.userId, { id: blog.userId, name: blog.writerName });
            } else {
                const existing = authorMap.get(blog.userId)!;
                if (!existing.name.includes('@') && blog.writerName && !blog.writerName.includes('@')) {
                } else if (blog.writerName && !blog.writerName.includes('@')) {
                    authorMap.set(blog.userId, { ...existing, name: blog.writerName });
                }
            }
        }
    });
    return Array.from(authorMap.values()).sort((a,b) => a.name.localeCompare(b.name));
  }, [allBlogs, allMembers]);

  const workspaceMap = useMemo(() => {
    if (!workspaces) return new Map<string, string>();
    return new Map(workspaces.map(ws => [ws.id, ws.name]));
  }, [workspaces]);

  const { filteredBlogs, comparisonPeriodBlogs } = useMemo(() => {
    if (!allBlogs) {
        return { filteredBlogs: [], comparisonPeriodBlogs: [] };
    }

    const filterBlogsByDate = (blogs: BlogDocument[], range: DateRange | undefined) => {
        if (!range?.from || !range?.to) {
            return [];
        }
        const from = range.from;
        const to = new Date(range.to.getTime());
        to.setHours(23, 59, 59, 999);

        return blogs.filter(blog => {
            const blogDate = (blog.createdAt as Timestamp)?.toDate();
            return blogDate && blogDate >= from && blogDate <= to;
        });
    };

    let currentPeriodBlogs = allBlogs;
    if (selectedAuthor !== 'all') {
        currentPeriodBlogs = currentPeriodBlogs.filter(b => b.userId === selectedAuthor);
    }
    if (selectedWorkspace !== 'all') {
        currentPeriodBlogs = currentPeriodBlogs.filter(b => b.workspaceId === selectedWorkspace);
    }
    currentPeriodBlogs = filterBlogsByDate(currentPeriodBlogs, dateRange);

    let prevPeriodBlogs = allBlogs;
     if (selectedAuthor !== 'all') {
        prevPeriodBlogs = prevPeriodBlogs.filter(b => b.userId === selectedAuthor);
    }
    if (selectedWorkspace !== 'all') {
        prevPeriodBlogs = prevPeriodBlogs.filter(b => b.workspaceId === selectedWorkspace);
    }
    prevPeriodBlogs = compare ? filterBlogsByDate(prevPeriodBlogs, comparisonDateRange) : [];

    return { filteredBlogs: currentPeriodBlogs, comparisonPeriodBlogs: prevPeriodBlogs };
  }, [allBlogs, dateRange, compare, comparisonDateRange, selectedAuthor, selectedWorkspace]);

  const currentMetrics = useMemo(() => calculateMetrics(filteredBlogs), [filteredBlogs]);
  const previousMetrics = useMemo(() => calculateMetrics(comparisonPeriodBlogs), [comparisonPeriodBlogs]);

  const { totalRequirementsInPeriod, previousTotalRequirements } = useMemo(() => {
    if (!allRequirements) {
      return { totalRequirementsInPeriod: 0, previousTotalRequirements: 0 };
    }

    const calculateTotalForRange = (range: DateRange | undefined, workspaceFilter: string) => {
        if (!range?.from || !range?.to) return 0;
        const from = range.from;
        const to = new Date(range.to.getTime());
        to.setHours(23, 59, 59, 999);

        let relevantRequirements = allRequirements.filter(req => {
            const reqStart = (req.startDate as Timestamp).toDate();
            const reqEnd = (req.endDate as Timestamp).toDate();
            return reqStart <= to && reqEnd >= from;
        });
        
        if (workspaceFilter !== 'all') {
            relevantRequirements = relevantRequirements.filter(req => req.workspaceId === workspaceFilter);
        }

        return relevantRequirements.reduce((sum, req) => sum + req.count, 0);
    }
    
    return {
      totalRequirementsInPeriod: calculateTotalForRange(dateRange, selectedWorkspace),
      previousTotalRequirements: compare ? calculateTotalForRange(comparisonDateRange, selectedWorkspace) : 0,
    };
  }, [allRequirements, dateRange, compare, comparisonDateRange, selectedWorkspace]);

  const topPerformers = useMemo(() => {
    if (!filteredBlogs || !allMembers || !workspaceMap || !allBlogs) return [];
  
    const articleCounts = new Map<string, { name: string, count: number }>();
    const authorNames = new Map<string, string>();
  
    allMembers.forEach(member => {
        authorNames.set(member.userId, member.email);
    });
    
    allBlogs.forEach(blog => {
      if (blog.writerName && !blog.writerName.includes('@')) {
        authorNames.set(blog.userId, blog.writerName);
      }
    });
  
    filteredBlogs.forEach(blog => {
      if (blog.userId) {
        const name = authorNames.get(blog.userId) || blog.writerName || 'Unknown Author';
        const current = articleCounts.get(blog.userId) || { name, count: 0 };
        current.count += 1;
        articleCounts.set(blog.userId, current);
      }
    });
  
    const authorWorkspaces = new Map<string, Set<string>>();
    allMembers.forEach(member => {
      if (!authorWorkspaces.has(member.userId)) {
        authorWorkspaces.set(member.userId, new Set());
      }
      authorWorkspaces.get(member.userId)?.add(workspaceMap.get(member.workspaceId) || 'Unknown');
    });
  
    return Array.from(articleCounts.entries())
      .map(([userId, data]) => ({
        authorId: userId,
        authorName: data.name,
        articleCount: data.count,
        workspaces: Array.from(authorWorkspaces.get(userId) || []),
      }))
      .sort((a, b) => b.articleCount - a.articleCount);
  }, [filteredBlogs, allMembers, allBlogs, workspaceMap]);

  const handleDownloadExcel = () => {
    if (!filteredBlogs || filteredBlogs.length === 0) {
      toast({
        title: "No Data to Export",
        description: "There are no articles in the current filtered view to export.",
        variant: "destructive"
      });
      return;
    }
  
    const workbook = XLSX.utils.book_new();
  
    // Sheet 1: All Articles (Detailed)
    const articlesData = filteredBlogs.map(blog => ({
      "Title": blog.title,
      "Author": blog.writerName || 'N/A',
      "Workspace": blog.workspaceId ? (workspaceMap.get(blog.workspaceId) || 'Unknown Workspace') : 'Personal',
      "Overall Status": getCombinedStatus(blog),
      "Created On": formatDate(blog.createdAt),
      "Review Status": blog.reviewStatus || 'N/A',
      "Reviewer": blog.reviewerName || 'N/A',
      "Compliance Status": blog.complianceStatus || 'N/A',
      "Compliance Officer": blog.complianceOfficerName || 'N/A',
      "Compliance Rejection Reason": blog.complianceRejectionReason || 'N/A',
      "AI Authenticity Score": blog.authenticityScore ?? 'N/A',
    }));
  
    const articlesWorksheet = XLSX.utils.json_to_sheet(articlesData);
    if (articlesData.length > 0) {
        const articles_max_width = articlesData.reduce((w, r) => Math.max(w, ...Object.values(r).map(val => String(val).length)), 15);
        articlesWorksheet["!cols"] = Object.keys(articlesData[0]).map(() => ({ wch: articles_max_width }));
    }
    XLSX.utils.book_append_sheet(workbook, articlesWorksheet, "All Articles");
    
    // Sheet 2: Summary Metrics
    const summaryMetricsData = [
      { Metric: "Total Requirements", Value: totalRequirementsInPeriod },
      { Metric: "Total Articles", Value: currentMetrics.totalBlogs },
      { Metric: "Review Approved", Value: currentMetrics.reviewApproved },
      { Metric: "Review Disapproved", Value: currentMetrics.reviewDisapproved },
      { Metric: "Compliance Approved", Value: currentMetrics.complianceApproved },
      { Metric: "Compliance Disapproved", Value: currentMetrics.complianceDisapproved },
      { Metric: "Total Workspaces (Overall)", Value: workspaces?.length ?? 0 },
    ];
    const summaryWorksheet = XLSX.utils.json_to_sheet(summaryMetricsData, { skipHeader: true });
  
    // Add Top Performers to the same summary sheet
    XLSX.utils.sheet_add_aoa(summaryWorksheet, [[]], { origin: -1 }); // Add a blank row
    XLSX.utils.sheet_add_aoa(summaryWorksheet, [["Top Performers"]], { origin: -1 });
    const performersData = topPerformers.map(p => ({
        "Author": p.authorName,
        "Article Count": p.articleCount,
        "Workspaces": p.workspaces.join(", ")
    }));
    XLSX.utils.sheet_add_json(summaryWorksheet, performersData, { origin: -1 });
    
    summaryWorksheet["!cols"] = [{ wch: 25 }, { wch: 15 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(workbook, summaryWorksheet, "Summary Metrics");
  
  
    XLSX.writeFile(workbook, `HyperForge_Admin_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
  
    toast({
      title: "Export Successful",
      description: "A multi-sheet Excel file has been downloaded."
    });
  };

  const getComparisonPercentage = (current: number, previous: number) => {
    if (previous === 0) {
      return current > 0 ? 100 : 0;
    }
    return Math.round(((current - previous) / previous) * 100);
  };

  const authorWorkspaceCount = useMemo(() => {
    if (selectedWorkspace !== 'all') return 1;

    if (selectedAuthor === 'all' || !allMembers) {
        return workspaces?.length ?? 0;
    }
    const authorWorkspaces = new Set<string>();
    allMembers.forEach(member => {
        if (member.userId === selectedAuthor) {
            authorWorkspaces.add(member.workspaceId);
        }
    });
    return authorWorkspaces.size;
  }, [selectedAuthor, allMembers, workspaces, selectedWorkspace]);
  
  const isLoading = authLoading || blogsLoading || workspacesLoading || membersLoading || requirementsLoading;

  if (isLoading || userRole !== ROLES.ADMIN) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  if (blogsError || workspacesError || membersError || requirementsError) {
    return (
      <Card>
        <CardContent className="p-6 text-center text-destructive">
          <p>Error loading admin data: {blogsError?.message || workspacesError?.message || membersError?.message || requirementsError?.message}</p>
        </CardContent>
      </Card>
    );
  }
  
  const showComparisonMetrics = compare && (comparisonPeriodBlogs.length > 0 || !comparisonDateRange || !comparisonDateRange.from || !comparisonDateRange.to);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-headline font-semibold">Admin Dashboard</h1>
          <p className="text-muted-foreground">Platform-wide overview of all content and activities.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedAuthor} onValueChange={setSelectedAuthor}>
                <SelectTrigger className="w-[180px]">
                    <User className="mr-2 h-4 w-4" />
                    <SelectValue placeholder="Select an author" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Authors</SelectItem>
                    {uniqueAuthors.map(author => (
                        <SelectItem key={author.id} value={author.id}>{author.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select value={selectedWorkspace} onValueChange={setSelectedWorkspace}>
                <SelectTrigger className="w-[180px]">
                    <Briefcase className="mr-2 h-4 w-4" />
                    <SelectValue placeholder="Select a workspace" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Workspaces</SelectItem>
                    {workspaces?.map(ws => (
                        <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>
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

            <div className="flex items-center space-x-2">
                <Switch 
                    id="compare-switch"
                    checked={compare}
                    onCheckedChange={(checked) => {
                        setCompare(checked);
                        if (!checked) {
                            setComparisonDateRange(undefined);
                        }
                    }} 
                />
                <Label htmlFor="compare-switch">Compare</Label>
            </div>

            {compare && (
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        id="date-comparison"
                        variant={"outline"}
                        className={cn(
                        "w-[260px] justify-start text-left font-normal",
                        !comparisonDateRange && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {comparisonDateRange?.from ? (
                        comparisonDateRange.to ? (
                            <>
                            {format(comparisonDateRange.from, "LLL dd, y")} -{" "}
                            {format(comparisonDateRange.to, "LLL dd, y")}
                            </>
                        ) : (
                            format(comparisonDateRange.from, "LLL dd, y")
                        )
                        ) : (
                        <span>Pick comparison date</span>
                        )}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={comparisonDateRange?.from}
                        selected={comparisonDateRange}
                        onSelect={setComparisonDateRange}
                        numberOfMonths={2}
                    />
                    </PopoverContent>
                </Popover>
            )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requirements</CardTitle>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsRequirementsDialogOpen(true)}>
                <PlusCircle className="h-4 w-4" />
                <span className="sr-only">Add Requirements</span>
              </Button>
              <ListChecks className="h-4 w-4 text-muted-foreground" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalRequirementsInPeriod}</div>
            {showComparisonMetrics ? (
              <div className="text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                    <span className={cn("font-semibold", getComparisonPercentage(totalRequirementsInPeriod, previousTotalRequirements) >= 0 ? "text-green-600" : "text-red-600")}>
                        {getComparisonPercentage(totalRequirementsInPeriod, previousTotalRequirements) >= 0 ? <ArrowUp className="inline h-3 w-3" /> : <ArrowDown className="inline h-3 w-3" />}
                        {Math.abs(getComparisonPercentage(totalRequirementsInPeriod, previousTotalRequirements))}%
                    </span>
                    <span>vs. prev. period</span>
                </div>
                 <div className="mt-1">({previousTotalRequirements} in comparison)</div>
              </div>
            ) : null}
          </CardContent>
        </Card>
        <StatCard title="Total Articles" value={currentMetrics.totalBlogs} icon={BookOpen} previousValue={showComparisonMetrics ? previousMetrics.totalBlogs : undefined} comparisonValue={showComparisonMetrics ? getComparisonPercentage(currentMetrics.totalBlogs, previousMetrics.totalBlogs) : undefined} />
        <StatCard title="Review Approved" value={currentMetrics.reviewApproved} icon={ThumbsUp} previousValue={showComparisonMetrics ? previousMetrics.reviewApproved : undefined} comparisonValue={showComparisonMetrics ? getComparisonPercentage(currentMetrics.reviewApproved, previousMetrics.reviewApproved) : undefined} />
        <StatCard title="Review Disapproved" value={currentMetrics.reviewDisapproved} icon={ThumbsDown} previousValue={showComparisonMetrics ? previousMetrics.reviewDisapproved : undefined} comparisonValue={showComparisonMetrics ? getComparisonPercentage(currentMetrics.reviewDisapproved, previousMetrics.reviewDisapproved) : undefined} />
        <StatCard title="Compliance Approved" value={currentMetrics.complianceApproved} icon={ShieldCheckIcon} previousValue={showComparisonMetrics ? previousMetrics.complianceApproved : undefined} comparisonValue={showComparisonMetrics ? getComparisonPercentage(currentMetrics.complianceApproved, previousMetrics.complianceApproved) : undefined} />
        <StatCard title="Compliance Disapproved" value={currentMetrics.complianceDisapproved} icon={ShieldX} previousValue={showComparisonMetrics ? previousMetrics.complianceDisapproved : undefined} comparisonValue={showComparisonMetrics ? getComparisonPercentage(currentMetrics.complianceDisapproved, previousMetrics.complianceDisapproved) : undefined} />
        <StatCard title="Total Workspaces" value={authorWorkspaceCount} icon={Users} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><FileText /> All Articles</CardTitle>
                <CardDescription>A list of every article on the platform within the selected date and author filter.</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={handleDownloadExcel}>
                <Download className="mr-2 h-4 w-4" />
                Export to Excel
              </Button>
            </CardHeader>
            <CardContent>
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Workspace</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>AI Score</TableHead>
                    <TableHead>Created On</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {filteredBlogs && filteredBlogs.length > 0 ? filteredBlogs.map(blog => {
                    const combinedStatus = getCombinedStatus(blog);
                    return (
                        <TableRow key={blog.id}>
                            <TableCell className="font-medium line-clamp-1" title={blog.title}>{blog.title}</TableCell>
                            <TableCell>{blog.writerName || 'N/A'}</TableCell>
                            <TableCell>{blog.workspaceId ? (workspaceMap.get(blog.workspaceId) || 'Unknown Workspace') : 'Personal'}</TableCell>
                            <TableCell>
                                <Badge variant={getCombinedStatusBadgeVariant(combinedStatus)} className="capitalize">
                                    {combinedStatus}
                                </Badge>
                            </TableCell>
                            <TableCell>{typeof blog.authenticityScore === 'number' ? `${blog.authenticityScore}%` : 'N/A'}</TableCell>
                            <TableCell>{formatDate(blog.createdAt)}</TableCell>
                            <TableCell className="text-right">
                                <Button variant="outline" size="sm" asChild>
                                <Link href={`/dashboard/blogs/${blog.id}?from=admin`}>
                                    <Eye className="mr-2 h-4 w-4" /> View
                                </Link>
                                </Button>
                            </TableCell>
                        </TableRow>
                    );
                }) : (
                    <TableRow>
                    <TableCell colSpan={7} className="text-center">No articles found for the selected filters.</TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Trophy /> Top Performers</CardTitle>
                <CardDescription>Authors ranked by article count in the selected period.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {topPerformers.length > 0 ? topPerformers.map(performer => (
                    <div key={performer.authorId} className="flex items-center gap-4">
                        <Avatar className="h-10 w-10">
                            <AvatarFallback>{performer.authorName.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm truncate" title={performer.authorName}>{performer.authorName}</p>
                            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2">
                               <span>{performer.articleCount} article(s)</span>
                               {performer.workspaces.length > 0 && (
                                    <span className="truncate" title={performer.workspaces.join(', ')}>
                                        · {performer.workspaces.join(', ')}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                )) : (
                    <p className="text-sm text-muted-foreground text-center">No author performance data for the selected period.</p>
                )}
            </CardContent>
        </Card>
      </div>

       <Dialog open={isRequirementsDialogOpen} onOpenChange={setIsRequirementsDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Add New Requirements</DialogTitle>
                <DialogDescription>Set the total number of requirements for a specific date range.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div>
                    <Label htmlFor="req-count">Number of Requirements</Label>
                    <Input id="req-count" type="number" value={newRequirementsCount} onChange={e => setNewRequirementsCount(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g., 50" />
                </div>
                 <div>
                    <Label>Workspace</Label>
                    <Select value={newRequirementsWorkspaceId} onValueChange={setNewRequirementsWorkspaceId}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a workspace" />
                        </SelectTrigger>
                        <SelectContent>
                            {workspaces?.map(ws => (
                                <SelectItem key={ws.id} value={ws.id}>{ws.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Date Range</Label>
                    <Popover>
                        <PopoverTrigger asChild>
                            <Button
                                variant={"outline"}
                                className={cn(
                                "w-full justify-start text-left font-normal",
                                !newRequirementsDateRange && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {newRequirementsDateRange?.from ? (
                                newRequirementsDateRange.to ? (
                                    <>
                                    {format(newRequirementsDateRange.from, "LLL dd, y")} -{" "}
                                    {format(newRequirementsDateRange.to, "LLL dd, y")}
                                    </>
                                ) : (
                                    format(newRequirementsDateRange.from, "LLL dd, y")
                                )
                                ) : (
                                <span>Pick a date range</span>
                                )}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                                initialFocus
                                mode="range"
                                selected={newRequirementsDateRange}
                                onSelect={setNewRequirementsDateRange}
                                numberOfMonths={1}
                            />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsRequirementsDialogOpen(false)}>Cancel</Button>
                <Button onClick={() => saveNewRequirement()} disabled={isSavingRequirement}>
                    {isSavingRequirement && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Requirement
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </div>
  );
}

    