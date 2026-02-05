
"use client";

import { useState, useEffect } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { getGscReport } from '@/lib/gsc/actions';
import { getGscConnectionDetails, type GscConnectionDetails, type GscReportRow } from '@/lib/firebase/firestoreService';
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
    const [selectedSiteUrl, setSelectedSiteUrl] = useState('');
    const [submittedSiteUrl, setSubmittedSiteUrl] = useState('');
    const [tableData, setTableData] = useState<GscReportRow[]>([]);

    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });

    const { data: connectionDetails, isLoading: isLoadingConnection, isError: isConnectionError, error: connectionError } = useQuery<GscConnectionDetails | null, Error>({
        queryKey: ['gscConnectionDetails', user?.uid],
        queryFn: () => {
            if (!user?.uid) return null;
            return getGscConnectionDetails(user.uid);
        },
        enabled: !!user,
        staleTime: Infinity,
    });

    const { data: reportData, isLoading: isFetchingOnDemand, isError: isReportError, error: reportError, refetch, isFetching } = useQuery<GscReportRow[], Error>({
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
    
    // Auto-select the site and load initial data
    useEffect(() => {
        if (connectionDetails) {
            if (connectionDetails.initialReport && connectionDetails.initialReportSite) {
                setTableData(connectionDetails.initialReport);
                setSubmittedSiteUrl(connectionDetails.initialReportSite);
                if (!selectedSiteUrl) {
                    setSelectedSiteUrl(connectionDetails.initialReportSite);
                }
            } else if (connectionDetails.sites && connectionDetails.sites.length > 0 && !selectedSiteUrl) {
                setSelectedSiteUrl(connectionDetails.sites[0]);
            }
        }
    }, [connectionDetails, selectedSiteUrl]);

    // Handle data from on-demand fetching
    useEffect(() => {
        if (reportData) {
            setTableData(reportData);
        }
    }, [reportData]);


    const handleFetchData = () => {
        if (!selectedSiteUrl) {
            toast({ title: "Site URL Required", description: "Please select a site from the dropdown.", variant: "destructive" });
            return;
        }
        setSubmittedSiteUrl(selectedSiteUrl);
        setTableData([]); // Clear old data while fetching
        setTimeout(() => refetch(), 0);
    };

    const isLoading = isFetching || isFetchingOnDemand;
    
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
                        <CardTitle>Select Site</CardTitle>
                        <CardDescription>Select your site property from the list below.</CardDescription>
                    </div>
                     <div className="flex items-end gap-2 w-full sm:w-auto">
                        <div className="flex-grow sm:flex-grow-0 sm:w-[300px]">
                            <Label htmlFor="siteUrlSelect" className="sr-only">Site URL</Label>
                            {isLoadingConnection ? (
                                <div className="flex items-center h-10 px-3 text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Loading sites...</div>
                            ) : isConnectionError ? (
                                <Alert variant="destructive" className="py-2 px-3">
                                    <AlertDescription className="text-xs">
                                        {(connectionError as Error).message || 'Could not load sites.'}
                                    </AlertDescription>
                                </Alert>
                            ) : !connectionDetails?.sites || connectionDetails.sites.length === 0 ? (
                                <Alert variant="destructive" className="py-2 px-3">
                                    <AlertDescription className="text-xs">
                                       No sites found for your connected account.
                                    </AlertDescription>
                                </Alert>
                            ) : (
                                <Select value={selectedSiteUrl} onValueChange={setSelectedSiteUrl}>
                                    <SelectTrigger id="siteUrlSelect">
                                        <SelectValue placeholder="Select a site" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {connectionDetails.sites.map(site => (
                                            <SelectItem key={site} value={site}>
                                                {site}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <Button onClick={handleFetchData} disabled={isFetching || !selectedSiteUrl}>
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
                    {isLoading ? (
                        <div className="h-64 flex items-center justify-center">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : isReportError ? (
                         <Alert variant="destructive" className="text-left">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Error Fetching Data</AlertTitle>
                            <AlertDescription>
                                {(reportError as Error).message || 'An unknown error occurred.'}
                            </AlertDescription>
                        </Alert>
                    ) : !submittedSiteUrl && tableData.length === 0 ? (
                         <div className="h-64 flex items-center justify-center">
                           <p className="text-muted-foreground text-center">Select a site and click 'Fetch Data' to see results.</p>
                         </div>
                    ) : tableData.length === 0 ? (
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
                                        <TableHead className="text-right">Position</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tableData.map((row, index) => (
                                        <TableRow key={row.page + index}>
                                            <TableCell className="font-medium max-w-sm truncate" title={row.page}>{row.page}</TableCell>
                                            <TableCell className="text-right">{row.clicks.toLocaleString()}</TableCell>
                                            <TableCell className="text-right">{row.impressions.toLocaleString()}</TableCell>
                                            <TableCell className="text-right">{(row.ctr * 100).toFixed(2)}%</TableCell>
                                            <TableCell className="text-right">{row.position.toFixed(2)}</TableCell>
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
