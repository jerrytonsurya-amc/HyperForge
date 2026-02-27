"use client"

import { useState, useMemo, useEffect } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceDot } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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


const topPerformingBlogsData = [
  { title: 'Top 10 Investment Plans', sessions: 12450, leads: 4200, revenue: 1200 },
  { title: 'How to Save on Mortgage', sessions: 8920, leads: 3150, revenue: 2300 },
  { title: 'Credit Card Hacks', sessions: 7100, leads: 2840, revenue: 2300 },
];

const requireRevisionData = [
  { title: 'Old Tax Laws 2022', sessions: '-15%', leads: 450, revenue: 100 },
  { title: 'Deprecated API Guide', sessions: '-40%', leads: 1200, revenue: 150 },
];

const distributionData = [
  { name: 'Fixed Deposit', value: 156 },
  { name: 'Loans', value: 92 },
  { name: 'Insurance', value: 64 },
];

const blogsPerMonthData = [
  { month: 'Jan', count: 100 },
  { month: 'Feb', count: 120 },
  { month: 'Mar', count: 150 },
  { month: 'Apr', count: 180 },
  { month: 'May', count: 120 },
  { month: 'Jun', count: 110 },
  { month: 'Jul', count: 300 },
];

const recentBlogsData = [
  { title: 'FD Interest Guide', created: '2023-12-01', published: '2023-12-15', owner: 'Shreyas', revisions: 3, lastRevision: '2023-12-15', status: 'LIVE' },
  { title: 'Loan Tax Benefits', created: '2024-01-10', published: '2024-01-20', owner: 'Sujith', revisions: 5, lastRevision: '2024-01-20', status: 'LIVE' },
  { title: 'Credit Score Tips', created: '2024-02-05', published: '-', owner: 'Vinay', revisions: 2, lastRevision: '2024-01-20', status: 'REVIEWING' },
];

const ownerColors: { [key: string]: string } = {
  Shreyas: 'bg-blue-200',
  Sujith: 'bg-yellow-200',
  Vinay: 'bg-purple-200',
};

const PIE_CHART_COLORS = ['#3b82f6', '#f97316', '#84cc16', '#a855f7'];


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
      queryKey: ['allBlogsAdminForOverview'],
      queryFn: getAllBlogsForAdmin,
  });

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
    if (!gscKeywordsData || !allBlogs) return [];

    const blogUrlMap = new Map<string, string>();
    allBlogs.forEach(blog => {
        if (blog.blogUrl) {
            try {
                const normalizedUrl = new URL(blog.blogUrl).href;
                blogUrlMap.set(normalizedUrl, blog.title);
            } catch (e) {
                console.warn(`Invalid blogUrl found in Firestore: ${blog.blogUrl}`);
            }
        }
    });
    
    const relevantKeywords = gscKeywordsData.map(keywordRow => {
        try {
            const normalizedPageUrl = new URL(keywordRow.page).href;
            const blogTitle = blogUrlMap.get(normalizedPageUrl);
            return {
                keyword: keywordRow.keyword,
                target: blogTitle,
                clicks: keywordRow.clicks,
            };
        } catch(e) {
            return null;
        }
    }).filter((item): item is { keyword: string; target: string; clicks: number } => !!item && !!item.target);

    // Get unique keywords and sum their clicks
    const keywordMap = new Map<string, { target: string, clicks: number }>();
    relevantKeywords.forEach(item => {
        const existing = keywordMap.get(item.keyword);
        if (!existing || item.clicks > existing.clicks) {
            keywordMap.set(item.keyword, { target: item.target, clicks: item.clicks });
        }
    });

    return Array.from(keywordMap.entries())
        .map(([keyword, data]) => ({ keyword, target: data.target }))
        .slice(0, 5); // Take top 5 unique keywords
        
  }, [gscKeywordsData, allBlogs]);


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

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><ClipboardList className="h-5 w-5" /> Top Keywords</CardTitle>
          </CardHeader>
          <CardContent>
            {(gscKeywordsLoading || blogsLoading) ? (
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
                 <p className="text-sm text-muted-foreground text-center py-4">No matching keyword data found for published blogs in this period.</p>
            ) : (
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Target Blog Title</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {topKeywordsData.map((item) => (
                    <TableRow key={item.keyword}>
                        <TableCell className="font-medium">{item.keyword}</TableCell>
                        <TableCell>{item.target}</TableCell>
                    </TableRow>
                    ))}
                </TableBody>
                </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><TrendingUp className="h-5 w-5" /> Top Performing Blogs</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Blog Title</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead className="text-right">Leads</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topPerformingBlogsData.map((blog) => (
                  <TableRow key={blog.title}>
                    <TableCell className="font-medium">{blog.title}</TableCell>
                    <TableCell className="text-right">{blog.sessions.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{blog.leads.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{blog.revenue.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><FileClock className="h-5 w-5" /> Require Revision</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Blog Title</TableHead>
                  <TableHead className="text-right">Sessions</TableHead>
                  <TableHead className="text-right">Leads</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requireRevisionData.map((item) => (
                  <TableRow key={item.title}>
                    <TableCell className="font-medium">{item.title}</TableCell>
                    <TableCell className="text-right text-red-500 font-semibold">{item.sessions}</TableCell>
                    <TableCell className="text-right">{item.leads.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{item.revenue.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold"><PieChartIcon className="h-5 w-5" /> Distribution by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distributionData} layout="vertical" margin={{ left: 10, right: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={80} />
                  <Tooltip cursor={{ fill: 'transparent' }} />
                  <Bar dataKey="value" fill="#8884d8" barSize={20} radius={[0, 4, 4, 0]}>
                    {distributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_CHART_COLORS[index % PIE_CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
                  <ReferenceDot
                    x="Jul"
                    y={300}
                    r={5}
                    fill="#8884d8"
                    stroke="white"
                    strokeWidth={2}
                    label={{
                      value: "New Peak: 300",
                      position: 'top',
                      fill: '#000',
                      fontSize: 12,
                      dy: -10,
                      background: { fill: '#fde047', padding: [4, 8, 4, 8], radius: 4 }
                    } as any}
                  />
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
                <TableHead>Created</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>No. of Revisions</TableHead>
                <TableHead>Last Revision</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentBlogsData.map((blog) => (
                <TableRow key={blog.title}>
                  <TableCell className="font-medium">{blog.title}</TableCell>
                  <TableCell>{blog.created}</TableCell>
                  <TableCell>{blog.published}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                       <Avatar className="h-6 w-6">
                        <AvatarFallback className={cn("text-xs", ownerColors[blog.owner])}>
                            {blog.owner.charAt(0)}
                        </AvatarFallback>
                       </Avatar>
                       {blog.owner}
                    </div>
                  </TableCell>
                  <TableCell>{blog.revisions}</TableCell>
                  <TableCell>{blog.lastRevision}</TableCell>
                  <TableCell>
                    <Badge variant={blog.status === 'LIVE' ? 'default' : 'secondary'}>
                      {blog.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
