
"use client";

import { useState, useEffect } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, Search, AlertCircle, BarChart, Eye } from 'lucide-react';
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
import { fetchGscReport } from '@/lib/gsc/actions';
import { getGscConnectionDetails, type GscConnectionDetails } from '@/lib/firebase/firestoreService';
import { useToast } from '@/hooks/use-toast';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { FirestorePermissionError } from '@/lib/firebase/errors';
import { errorEmitter } from '@/lib/firebase/error-emitter';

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
        staleTime: 5 * 60 * 1000,
    });
    
    useEffect(() => {
        if (connectionDetails) {
            if (!selectedSiteUrl && connectionDetails.initialReportSite) {
                setSelectedSiteUrl(connectionDetails.initialReportSite);
            } else if (!selectedSiteUrl && connectionDetails.sites && connectionDetails.sites.length > 0) {
                 setSelectedSiteUrl(connectionDetails.sites[0]);
            }
        }
    }, [connectionDetails, selectedSiteUrl]);

    const { mutate: fetchNewReport, isPending: isFetching } = useMutation({
        mutationFn: (): Promise<{ totalClicks: number; totalImpressions: number }> => {
            if (!user?.uid || !selectedSiteUrl || !dateRange?.from || !dateRange?.to || !connectionDetails?.refreshToken) {
                throw new Error("Missing required information to fetch report.");
            }
            return fetchGscReport(connectionDetails.refreshToken, selectedSiteUrl, { from: dateRange.from, to: dateRange.to });
        },
        onSuccess: (data) => {
             if (user?.uid) {
                const tokenDocRef = doc(db, 'gsc_tokens', user.uid);
                const reportData = {
                    initialTotalClicks: data.totalClicks,
                    initialTotalImpressions: data.totalImpressions,
                    initialReportSite: selectedSiteUrl,
                    updatedAt: serverTimestamp(),
                };
                updateDoc(tokenDocRef, reportData).catch((serverError) => {
                     const permissionError = new FirestorePermissionError({
                        path: tokenDocRef.path,
                        operation: 'update',
                        requestResourceData: reportData,
                    });
                    errorEmitter.emit('permission-error', permissionError);
                }).finally(() => {
                    queryClient.invalidateQueries({ queryKey: ['gscConnectionDetails', user.uid] });
                });
            } else {
                 queryClient.invalidateQueries({ queryKey: ['gscConnectionDetails', user?.uid] });
            }
        },
        onError: (error: Error) => {
            console.error("GSC Fetch Failed:", error);
        },
    });

    useEffect(() => {
        if (selectedSiteUrl && dateRange?.from && dateRange?.to && connectionDetails?.refreshToken) {
            fetchNewReport();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedSiteUrl, dateRange, connectionDetails?.refreshToken]);


    const isLoading = isLoadingConnection || isFetching;
    
    const totalClicks = connectionDetails?.initialTotalClicks ?? 0;
    const totalImpressions = connectionDetails?.initialTotalImpressions ?? 0;
    
    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">GSC Data</h1>
                    <p className="text-muted-foreground">View clicks and impressions from Google Search Console.</p>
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
                        <CardDescription>Data will be automatically fetched when you change the site or date range.</CardDescription>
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
                    </div>
                </CardHeader>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><BarChart className="h-5 w-5 text-muted-foreground"/>Total Clicks</CardTitle>
                        <CardDescription>
                            Total number of clicks for the selected site and date range.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-48 flex items-center justify-center">
                        {isLoading ? (
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                        ) : isConnectionError ? (
                            <Alert variant="destructive" className="text-left w-full">
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>Error</AlertTitle>
                                <AlertDescription>
                                    {(connectionError as Error).message}
                                </AlertDescription>
                            </Alert>
                        ) : (
                            <div className="text-center">
                                <div className="text-5xl font-bold">{totalClicks.toLocaleString()}</div>
                                <p className="text-xs text-muted-foreground">clicks</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><Eye className="h-5 w-5 text-muted-foreground"/>Total Impressions</CardTitle>
                        <CardDescription>
                            Total number of impressions for the selected site and date range.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-48 flex items-center justify-center">
                        {isLoading ? (
                            <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                        ) : isConnectionError ? (
                            <Alert variant="destructive" className="text-left w-full">
                                <AlertCircle className="h-4 w-4" />
                                <AlertTitle>Error</AlertTitle>
                                <AlertDescription>
                                    {(connectionError as Error).message}
                                </AlertDescription>
                            </Alert>
                        ) : (
                            <div className="text-center">
                                <div className="text-5xl font-bold">{totalImpressions.toLocaleString()}</div>
                                <p className="text-xs text-muted-foreground">impressions</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
