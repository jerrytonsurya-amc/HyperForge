
"use client";

import { useState } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, Search, AlertCircle, BarChart } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { getGscReport, type GscReportRow } from '@/lib/gsc/actions';
import { useToast } from '@/hooks/use-toast';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ScrollArea } from '@/components/ui/scroll-area';

export default function GscAnalyticsPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [siteUrl, setSiteUrl] = useState('');
    const [submittedSiteUrl, setSubmittedSiteUrl] = useState('');

    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });

    const { data: reportData, isLoading, isError, error, refetch, isFetching } = useQuery<GscReportRow[], Error>({
      queryKey: ['gscReport', user?.uid, submittedSiteUrl, dateRange],
      queryFn: () => {
        if (!user?.uid || !submittedSiteUrl || !dateRange?.from || !dateRange?.to) {
          return Promise.resolve([]);
        }
        return getGscReport(user.uid, submittedSiteUrl, { from: dateRange.from, to: dateRange.to });
      },
      enabled: false,
      refetchOnWindowFocus: false,
      retry: false,
    });

    const handleFetchData = () => {
        if (!siteUrl.trim()) {
            toast({ title: "Site URL Required", description: "Please enter your Site URL from Google Search Console.", variant: "destructive" });
            return;
        }
        setSubmittedSiteUrl(siteUrl);
        setTimeout(() => refetch(), 0);
    };
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">GSC Analytics Report</h1>
                    <p className="text-muted-foreground">Page performance from Google Search Console.</p>
                </div>
                <div className="flex items-end gap-2">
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

             <Card>
                <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex-grow">
                        <CardTitle>Enter Site URL</CardTitle>
                        <CardDescription>Enter the full URL of your site as it appears in GSC (e.g., https://example.com/).</CardDescription>
                    </div>
                     <div className="flex items-end gap-2 w-full sm:w-auto">
                        <div className="flex-grow sm:flex-grow-0">
                            <Label htmlFor="siteUrlInput" className="sr-only">Site URL</Label>
                            <Input
                                id="siteUrlInput"
                                placeholder="https://example.com"
                                value={siteUrl}
                                onChange={(e) => setSiteUrl(e.target.value)}
                            />
                        </div>
                        <Button onClick={handleFetchData} disabled={isFetching || !siteUrl}>
                            {isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <BarChart className="mr-2 h-4 w-4"/>}
                            Fetch Data
                        </Button>
                    </div>
                </CardHeader>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Page Performance</CardTitle>
                    <CardDescription>
                        Search performance metrics for individual pages on your site.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading || isFetching ? (
                        <div className="h-64 flex items-center justify-center">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : isError ? (
                         <Alert variant="destructive" className="text-left">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Error Fetching Data</AlertTitle>
                            <AlertDescription>
                                {(error as Error).message || 'An unknown error occurred.'}
                            </AlertDescription>
                        </Alert>
                    ) : !submittedSiteUrl ? (
                         <div className="h-64 flex items-center justify-center">
                           <p className="text-muted-foreground text-center">Enter a Site URL and click 'Fetch Data' to see results.</p>
                         </div>
                    ) : !reportData || reportData.length === 0 ? (
                        <div className="h-64 flex items-center justify-center">
                            <p className="text-muted-foreground text-center">No data found for this site in the selected date range.</p>
                        </div>
                    ) : (
                        <ScrollArea className="h-[500px]">
                            <Table>
                                <TableHeader className="sticky top-0 bg-background z-10">
                                    <TableRow>
                                        <TableHead>Page URL</TableHead>
                                        <TableHead className="text-right">Clicks</TableHead>
                                        <TableHead className="text-right">Impressions</TableHead>
                                        <TableHead className="text-right">CTR</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reportData.map((row) => (
                                        <TableRow key={row.page}>
                                            <TableCell className="font-medium max-w-sm truncate" title={row.page}>{row.page}</TableCell>
                                            <TableCell className="text-right">{row.clicks.toLocaleString()}</TableCell>
                                            <TableCell className="text-right">{row.impressions.toLocaleString()}</TableCell>
                                            <TableCell className="text-right">{(row.ctr * 100).toFixed(2)}%</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
