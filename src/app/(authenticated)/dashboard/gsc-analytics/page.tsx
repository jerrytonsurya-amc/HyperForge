
"use client";

import { useState, useEffect } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, Search, AlertCircle, BarChart } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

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
import { fetchAndSaveGscReport } from '@/lib/gsc/actions';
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
    const queryClient = useQueryClient();

    const [selectedSiteUrl, setSelectedSiteUrl] = useState('');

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
        staleTime: 5 * 60 * 1000, // Keep data fresh for 5 mins
    });
    
    // Effect to set the initial selected site from Firestore data
    useEffect(() => {
        if (connectionDetails) {
            // Set the selected site URL only if it's not already set by the user,
            // to avoid resetting user's selection.
            if (!selectedSiteUrl && connectionDetails.initialReportSite) {
                setSelectedSiteUrl(connectionDetails.initialReportSite);
            } else if (!selectedSiteUrl && connectionDetails.sites && connectionDetails.sites.length > 0) {
                 setSelectedSiteUrl(connectionDetails.sites[0]);
            }
        }
    }, [connectionDetails, selectedSiteUrl]);

    const { mutate: fetchNewReport, isPending: isFetching } = useMutation({
        mutationFn: () => {
            if (!user?.uid || !selectedSiteUrl || !dateRange?.from || !dateRange?.to) {
                throw new Error("Missing required information to fetch report.");
            }
            return fetchAndSaveGscReport(user.uid, selectedSiteUrl, { from: dateRange.from, to: dateRange.to });
        },
        onSuccess: () => {
            toast({ title: "Report Updated", description: "Latest data has been fetched from Google and saved." });
            queryClient.invalidateQueries({ queryKey: ['gscConnectionDetails', user?.uid] });
        },
        onError: (error: Error) => {
            toast({ title: "Fetch Failed", description: error.message, variant: "destructive" });
        },
    });

    const handleFetchData = () => {
        if (!selectedSiteUrl) {
            toast({ title: "Site URL Required", description: "Please select a site from the dropdown.", variant: "destructive" });
            return;
        }
        fetchNewReport();
    };

    const isLoading = isLoadingConnection || isFetching;
    
    // Derive table data directly from the query result
    const reportData = connectionDetails?.initialReport || [];
    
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
                            {isLoadingConnection && !connectionDetails ? (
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
                        <Button onClick={handleFetchData} disabled={isLoading || !selectedSiteUrl}>
                            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <BarChart className="mr-2 h-4 w-4"/>}
                            Fetch Data
                        </Button>
                    </div>
                </CardHeader>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Page Performance</CardTitle>
                    <CardDescription>
                        Search performance metrics for individual pages on your site. Data is updated from Firestore.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoadingConnection && !isFetching ? (
                        <div className="h-64 flex items-center justify-center">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : isConnectionError ? (
                         <Alert variant="destructive" className="text-left">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Error Loading Data</AlertTitle>
                            <AlertDescription>
                                {(connectionError as Error).message || 'An unknown error occurred.'}
                            </AlertDescription>
                        </Alert>
                    ) : !connectionDetails?.initialReportSite && reportData.length === 0 && !isFetching ? (
                         <div className="h-64 flex items-center justify-center">
                           <p className="text-muted-foreground text-center">Select a site and click 'Fetch Data' to see results.</p>
                         </div>
                    ) : reportData.length === 0 && !isFetching ? (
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
                                    {reportData.map((row, index) => (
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
