
"use client";

import { useState, useEffect } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, AlertCircle } from 'lucide-react';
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
import { fetchAndSaveGa4Report } from '@/lib/ga4/actions';
import { getGa4ConnectionDetails, type Ga4ConnectionDetails } from '@/lib/firebase/firestoreService';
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

export default function Ga4AnalyticsPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const queryClient = useQueryClient();

    const [selectedPropertyId, setSelectedPropertyId] = useState('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });

    const { data: connectionDetails, isLoading: isLoadingConnection, isError: isConnectionError, error: connectionError } = useQuery<Ga4ConnectionDetails | null, Error>({
        queryKey: ['ga4ConnectionDetails', user?.uid],
        queryFn: () => {
            if (!user?.uid) return null;
            return getGa4ConnectionDetails(user.uid);
        },
        enabled: !!user,
        staleTime: 5 * 60 * 1000,
    });
    
    useEffect(() => {
        if (connectionDetails) {
            if (!selectedPropertyId && connectionDetails.initialPropertyId) {
                setSelectedPropertyId(connectionDetails.initialPropertyId);
            } else if (!selectedPropertyId && connectionDetails.properties && connectionDetails.properties.length > 0) {
                 setSelectedPropertyId(connectionDetails.properties[0].property.split('/')[1]);
            }
        }
    }, [connectionDetails, selectedPropertyId]);

    const { mutate: fetchNewReport, isPending: isFetching } = useMutation({
        mutationFn: () => {
            if (!user?.uid || !selectedPropertyId || !dateRange?.from || !dateRange?.to) {
                throw new Error("Missing required information to fetch report.");
            }
            toast({ title: "Fetching Data...", description: "Retrieving the latest report from Google Analytics."});
            return fetchAndSaveGa4Report(user.uid, selectedPropertyId, { from: dateRange.from, to: dateRange.to });
        },
        onSuccess: () => {
            toast({ title: "Report Updated", description: "Latest data from GA4 has been fetched and saved." });
            queryClient.invalidateQueries({ queryKey: ['ga4ConnectionDetails', user?.uid] });
        },
        onError: (error: Error) => {
            toast({ title: "Fetch Failed", description: error.message, variant: "destructive" });
        },
    });

    useEffect(() => {
        if (selectedPropertyId && dateRange?.from && dateRange?.to) {
            fetchNewReport();
        }
    }, [selectedPropertyId, dateRange, fetchNewReport]);


    const reportData = connectionDetails?.initialLocationReport || [];
    
    const totalSessions = reportData.reduce((sum, row) => sum + parseInt(row.sessions, 10), 0);

    const isLoading = isLoadingConnection || isFetching;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">GA4 Data</h1>
                    <p className="text-muted-foreground">View sessions for your website property by country.</p>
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
                        <CardTitle>Select GA4 Property</CardTitle>
                        <CardDescription>Data will be automatically fetched when you change the property or date range.</CardDescription>
                    </div>
                     <div className="flex items-end gap-2 w-full sm:w-auto">
                        <div className="flex-grow sm:flex-grow-0 sm:w-[300px]">
                            <Label htmlFor="propertyIdSelect" className="sr-only">Property</Label>
                            {isLoadingConnection && !connectionDetails ? (
                                <div className="flex items-center h-10 px-3 text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Loading properties...</div>
                            ) : isConnectionError ? (
                                <Alert variant="destructive" className="py-2 px-3">
                                    <AlertDescription className="text-xs">
                                        {(connectionError as Error).message || 'Could not load properties.'}
                                    </AlertDescription>
                                </Alert>
                            ) : !connectionDetails?.properties || connectionDetails.properties.length === 0 ? (
                                <Alert variant="destructive" className="py-2 px-3">
                                    <AlertDescription className="text-xs">
                                       No properties found for your connected account.
                                    </AlertDescription>
                                </Alert>
                            ) : (
                                <Select value={selectedPropertyId} onValueChange={setSelectedPropertyId}>
                                    <SelectTrigger id="propertyIdSelect">
                                        <SelectValue placeholder="Select a property" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {connectionDetails.properties.map(prop => (
                                            <SelectItem key={prop.property} value={prop.property.split('/')[1]}>
                                                {prop.displayName} ({prop.property.split('/')[1]})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                    </div>
                </CardHeader>
            </Card>
            
            <div className="grid gap-6 md:grid-cols-3">
                <Card className="md:col-span-1">
                    <CardHeader>
                        <CardTitle>Total Sessions</CardTitle>
                        <CardDescription>
                            Total number of sessions for the selected date range.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-48 flex items-center justify-center">
                        {isLoading && !isConnectionError ? (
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
                                {connectionDetails ? (
                                    <>
                                        <div className="text-5xl font-bold">{totalSessions.toLocaleString()}</div>
                                        <p className="text-xs text-muted-foreground">sessions</p>
                                    </>
                                ) : (
                                    "Connect your GA4 account to see data."
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card className="md:col-span-2">
                    <CardHeader>
                        <CardTitle>Sessions by Country</CardTitle>
                        <CardDescription>
                            Top countries by sessions for the selected date range.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-64">
                         {isLoading && !isConnectionError ? (
                            <div className="flex h-full w-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground"/></div>
                        ) : isConnectionError ? (
                            <div className="flex h-full w-full items-center justify-center text-destructive text-sm">Error loading location data.</div>
                        ) : !reportData || reportData.length === 0 ? (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground text-sm">No data to display. Select a property to fetch data.</div>
                        ) : (
                            <ScrollArea className="h-full">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Country</TableHead>
                                            <TableHead className="text-right">Sessions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {reportData.map((row, index) => (
                                            <TableRow key={`${row.country}-${index}`}>
                                                <TableCell>{row.country}</TableCell>
                                                <TableCell className="text-right">{parseInt(row.sessions, 10).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
