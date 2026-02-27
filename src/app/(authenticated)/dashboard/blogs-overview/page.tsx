

"use client"

import { useState, useMemo, useEffect } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { CalendarIcon, TrendingUp, ClipboardList, FileClock, PieChart as PieChartIcon, CalendarDays, History, Loader2, AlertCircle, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getGscConnectionDetails, type GscConnectionDetails, getAllBlogsForAdmin, type BlogDocument } from '@/lib/firebase/firestoreService';
import { fetchGscTopKeywordsReport, type GscKeywordReportRow } from '@/lib/gsc/actions';
import { useQuery } from '@tanstack/react-query';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Timestamp } from 'firebase/firestore';
import { categorizeBlogTitles } from '@/ai/flows/categorize-blog-titles-flow';


const PIE_CHART_COLORS = ['#3b82f6', '#f97316', '#84cc16', '#a855f7'];

const formatDate = (timestamp: Timestamp | Date | undefined): string => {
  if (!timestamp) return "-";
  const date = timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
  return date.toLocaleDateString();
};

const getWorkflowStatus = (blog: BlogDocument): { text: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' } => {
    if (blog.complianceStatus === 'published') return { text: 'Published', variant: 'default' };
    if (blog.complianceStatus === 'nonCompliant' || blog.reviewStatus === 'rejected') return { text: 'Revision Needed', variant: 'destructive' };
    if (blog.complianceStatus === 'compliant') return { text: 'Ready to Publish', variant: 'default' };
    if (blog.reviewStatus === 'approved') return { text: 'Compliance Review', variant: 'secondary' };
    if (blog.reviewStatus === 'inReview') return { text: 'Content Review', variant: 'secondary' };
    if (blog.reviewStatus === 'brief') return { text: 'Brief', variant: 'outline' };
    return { text: 'Draft', variant: 'outline' };
};


export default function BlogsOverviewDashboard() {
  const { user } = useAuth();
  const [date, setDate] = useState<DateRange | undefined>({
    from: addDays(new Date(), -180),
    to: new Date(),
  });
  const [selectedGscSiteUrl, setSelectedGscSiteUrl] = useState<string>('');

  const { data: gscConnectionDetails, isLoading: gscConnectionLoading } = useQuery<GscConnectionDetails | null, Error>({
    queryKey: ['gscConnectionDetails', user?.uid],
    queryFn: () => user?.uid ? getGscConnectionDetails(user.uid) : null,
    enabled: !!user,
  });

  const { data: allBlogs, isLoading: blogsLoading } = useQuery<BlogDocument[], Error>({
    queryKey: ['allBlogsForOverview', user?.uid],
    queryFn: getAllBlogsForAdmin,
    enabled: !!user,
  });
  
  const blogsPerMonthData = useMemo(() => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthCounts = monthNames.map(month => ({ month, count: 0 }));

    if (allBlogs) {
      const currentYear = new Date().getFullYear();
      const publishedBlogs = allBlogs.filter(blog => blog.complianceStatus === 'published' && blog.publishedAt);
      
      publishedBlogs.forEach(blog => {
        const publishedDate = (blog.publishedAt as Timestamp).toDate();
        if (publishedDate.getFullYear() === currentYear) {
          const monthIndex = publishedDate.getMonth();
          monthCounts[monthIndex].count++;
        }
      });
    }
    
    return monthCounts;
  }, [allBlogs]);

  const peakMonth = useMemo(() => {
    if (!blogsPerMonthData || blogsPerMonthData.length === 0) return null;
    return blogsPerMonthData.reduce((prev, current) => (prev.count > current.count) ? prev : current);
  }, [blogsPerMonthData]);

  useEffect(() => {
    if (gscConnectionDetails?.sites && gscConnectionDetails.sites.length > 0 && !selectedGscSiteUrl) {
        const siteToSelect = gscConnectionDetails.initialReportSite || gscConnectionDetails.sites[0];
        if (siteToSelect) {
            setSelectedGscSiteUrl(siteToSelect);
        }
    }
  }, [gscConnectionDetails, selectedGscSiteUrl]);
  
  const { data: gscKeywordsData, isLoading: gscKeywordsLoading, isError: gscKeywordsError } = useQuery<GscKeywordReportRow[], Error>({
    queryKey: ['gscTopKeywordsReport', selectedGscSiteUrl, date],
    queryFn: () => {
      if (!gscConnectionDetails?.refreshToken || !selectedGscSiteUrl || !date?.from || !date?.to) {
        return Promise.resolve([]);
      }
      return fetchGscTopKeywordsReport(gscConnectionDetails.refreshToken, selectedGscSiteUrl, { from: date.from, to: date.to });
    },
    enabled: !!gscConnectionDetails?.refreshToken && !!selectedGscSiteUrl && !!date?.from && !!date?.to,
  });

  const topKeywordsData = useMemo(() => {
    if (!gscKeywordsData) return [];
    return gscKeywordsData.slice(0, 5);
  }, [gscKeywordsData]);

  const requireRevisionData = useMemo(() => {
    if (!allBlogs) return [];

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    return allBlogs
      .filter(blog => {
        const lastUpdated = (blog.updatedAt as Timestamp)?.toDate();
        // Check if blog is published and if the last update was more than 90 days ago.
        return blog.complianceStatus === 'published' && lastUpdated && lastUpdated < ninetyDaysAgo;
      })
      .map(blog => ({
        title: blog.title,
        lastUpdated: (blog.updatedAt as Timestamp)?.toDate().toLocaleDateString(),
        owner: blog.writerName || 'N/A',
      }))
      .sort((a, b) => new Date(a.lastUpdated).getTime() - new Date(b.lastUpdated).getTime()); // Sort by oldest first
  }, [allBlogs]);

  const publishedBlogTitles = useMemo(() => {
      if (!allBlogs) return [];
      return allBlogs
          .filter(blog => blog.complianceStatus === 'published' && blog.title)
          .map(blog => blog.title);
  }, [allBlogs]);

  const { data: categoryData, isLoading: categoryLoading, isError: categoryError } = useQuery<{name: string, value: number}[], Error>({
      queryKey: ['blogCategories', publishedBlogTitles],
      queryFn: async () => {
          if (publishedBlogTitles.length === 0) {
              return [];
          }
          const result = await categorizeBlogTitles({ titles: publishedBlogTitles });
          return result.categories.sort((a, b) => b.value - a.value); // Sort descending
      },
      enabled: !blogsLoading && publishedBlogTitles.length > 0,
  });
  
  const recentBlogs = useMemo(() => {
    if (!allBlogs) return [];
    return allBlogs
      .sort((a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0))
      .slice(0, 5);
  }, [allBlogs]);


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-headline font-semibold">Blogs Overview Dashboard</h1>
        <div className="flex flex-wrap items-center gap-2">
           <Select value={selectedGscSiteUrl} onValueChange={setSelectedGscSiteUrl} disabled={gscConnectionLoading || !gscConnectionDetails?.sites}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <Search className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Select GSC Site" />
            </SelectTrigger>
            <SelectContent>
              {gscConnectionLoading && <div className="flex items-center p-2"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Loading...</div>}
              {gscConnectionDetails?.sites?.map(site => (
                <SelectItem key={site} value={site}>{site}</SelectItem>
              ))}
              {!gscConnectionLoading && !gscConnectionDetails?.sites && (
                <div className="p-2 text-sm text-muted-foreground">No sites found.</div>
              )}
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full sm:w-[240px] justify-start text-left font-normal",
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date?.from ? (
                  date.to ? (
                    <>
                      {format(date.from, "LLL dd, y")} - {format(date.to, "LLL dd, y")}
                    </>
                  ) : (
                    format(date.from, "LLL dd, y")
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
                defaultMonth={date?.from}
                selected={date}
                onSelect={setDate}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
      
      <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base font-semibold"><ClipboardList className="h-5 w-5" /> Top Keywords</CardTitle>
              <CardDescription>Top queries from GSC for your articles in the selected period.</CardDescription>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="link" size="sm" disabled={!gscKeywordsData || gscKeywordsData.length === 0}>View All</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>All Top Keywords for Articles</DialogTitle>
                  <DialogDescription>
                    All keywords for pages containing '/articles/' in the selected period, sorted by clicks.
                  </DialogDescription>
                </DialogHeader>
                <ScrollArea className="h-96">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Keyword</TableHead>
                        <TableHead>Target Page</TableHead>
                        <TableHead className="text-right">Clicks</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                        {gscKeywordsData && gscKeywordsData.length > 0 ? (
                            gscKeywordsData.map((item, index) => (
                                <TableRow key={`${item.keyword}-${index}`}>
                                    <TableCell className="font-medium">{item.keyword}</TableCell>
                                    <TableCell className="truncate max-w-xs" title={item.page}>
                                        <a href={item.page} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                            {item.page}
                                        </a>
                                    </TableCell>
                                    <TableCell className="text-right">{item.clicks}</TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={3} className="text-center">No keyword data.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            {gscKeywordsLoading ? (
                <div className="flex justify-center items-center h-24">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            ) : gscKeywordsError ? (
                <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>Could not load keyword data from Google Search Console.</AlertDescription>
                </Alert>
            ) : !gscConnectionDetails ? (
                 <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Connect to Google Search Console</AlertTitle>
                    <AlertDescription>
                        To see your top keywords, please connect your GSC account in the integrations page.
                    </AlertDescription>
                </Alert>
            ) : topKeywordsData.length === 0 ? (
                 <p className="text-sm text-muted-foreground text-center py-4">No keyword data found for this period.</p>
            ) : (
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Target Page</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {topKeywordsData.map((item, index) => (
                    <TableRow key={`${item.keyword}-${index}`}>
                        <TableCell className="font-medium">{item.keyword}</TableCell>
                        <TableCell className="truncate max-w-xs" title={item.page}>
                            <a href={item.page} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                {item.page}
                            </a>
                        </TableCell>
                    </TableRow>
                    ))}
                </TableBody>
                </Table>
            )}
          </CardContent>
        </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><FileClock className="h-5 w-5" /> Require Revision</CardTitle>
            <CardDescription>Articles that haven't been updated in over 90 days.</CardDescription>
          </CardHeader>
          <CardContent>
          {blogsLoading ? (
               <div className="flex justify-center items-center h-24">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
            ) : requireRevisionData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No articles require revision at this time.</p>
            ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Blog Title</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead>Owner</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requireRevisionData.map((item) => (
                  <TableRow key={item.title}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell>{item.lastUpdated}</TableCell>
                    <TableCell>{item.owner}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            )}
          </CardContent>
        </Card>

        <Card>
            <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><PieChartIcon className="h-5 w-5" /> Distribution by Category</CardTitle>
            <CardDescription>AI-generated categories based on published blog titles.</CardDescription>
            </CardHeader>
            <CardContent>
            <div className="h-48">
                {categoryLoading ? (
                    <div className="flex h-full items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : categoryError ? (
                    <div className="flex h-full items-center justify-center text-destructive text-sm">
                        <AlertCircle className="mr-2 h-4 w-4" /> Could not categorize blogs.
                    </div>
                ) : !categoryData || categoryData.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                        No data to categorize.
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryData} layout="vertical" margin={{ left: 10, right: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={80} tick={{ fontSize: 12 }} />
                        <Tooltip cursor={{ fill: 'transparent' }} />
                        <Bar dataKey="value" barSize={20} radius={[0, 4, 4, 0]}>
                            {categoryData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={PIE_CHART_COLORS[index % PIE_CHART_COLORS.length]} />
                            ))}
                        </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </div>
            </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><CalendarDays className="h-5 w-5" /> Blogs per Month</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Published Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {blogsPerMonthData.map((item) => (
                  <TableRow key={item.month}>
                    <TableCell className="font-medium">{item.month}</TableCell>
                    <TableCell className="text-right">{item.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><TrendingUp className="h-5 w-5" /> Blogs MOM Growth</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={blogsPerMonthData}>
                  <defs>
                    <linearGradient id="colorUv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#8884d8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-lg border bg-background p-2 shadow-sm">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex flex-col">
                                <span className="text-[0.70rem] uppercase text-muted-foreground">
                                  Month
                                </span>
                                <span className="font-bold text-muted-foreground">
                                  {payload[0].payload.month}
                                </span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[0.70rem] uppercase text-muted-foreground">
                                  Blogs
                                </span>
                                <span className="font-bold">
                                  {payload[0].value}
                                </span>
                              </div>
                            </div>
                          </div>
                        )
                      }
                      return null
                    }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#8884d8" fill="url(#colorUv)" strokeWidth={2} />
                  {peakMonth && peakMonth.count > 0 && (
                    <ReferenceDot
                      x={peakMonth.month}
                      y={peakMonth.count}
                      r={5}
                      fill="#8884d8"
                      stroke="white"
                      strokeWidth={2}
                      label={{
                        value: `Peak: ${peakMonth.count}`,
                        position: 'top',
                        fill: '#000',
                        fontSize: 12,
                        dy: -10,
                        background: { fill: '#fde047', padding: [4, 8, 4, 8], radius: 4 }
                      } as any}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

      </div>
      
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><History className="h-5 w-5" /> Recent Blogs</CardTitle>
            <Button variant="link">View All</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Blog Title</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Last Updated</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blogsLoading ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={4} className="h-12 text-center">
                      <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                    </TableCell>
                  </TableRow>
                ))
              ) : recentBlogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    No recent blogs to display.
                  </TableCell>
                </TableRow>
              ) : (
                recentBlogs.map((blog) => {
                  const status = getWorkflowStatus(blog);
                  const ownerName = blog.writerName || 'N/A';
                  return (
                    <TableRow key={blog.id}>
                      <TableCell className="font-medium">{blog.title}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6">
                            <AvatarFallback className="text-xs">
                              {ownerName.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          {ownerName}
                        </div>
                      </TableCell>
                      <TableCell>{formatDate(blog.updatedAt)}</TableCell>
                      <TableCell>
                        <Badge variant={status.variant}>{status.text}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
