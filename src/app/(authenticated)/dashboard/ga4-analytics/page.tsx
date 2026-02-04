
"use client";

import { useState } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, BarChart, AlertCircle } from 'lucide-react';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { getGa4Report } from '@/lib/ga4/actions';
import { useToast } from '@/hooks/use-toast';

export default function Ga4AnalyticsPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [propertyId, setPropertyId] = useState('');
    const [submittedPropertyId, setSubmittedPropertyId] = useState('');

    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });

    const { data: reportData, isLoading, isError, error, refetch, isFetching } = useQuery({
      queryKey: ['ga4Report', user?.uid, submittedPropertyId, dateRange],
      queryFn: () => {
        if (!user?.uid || !submittedPropertyId || !dateRange?.from || !dateRange?.to) {
          return Promise.resolve([]);
        }
        return getGa4Report(user.uid, submittedPropertyId, { from: dateRange.from, to: dateRange.to });
      },
      enabled: false, // Only fetch when handleFetchData is called
      refetchOnWindowFocus: false,
       retry: false, // Don't retry on failure, let user initiate
    });

    const handleFetchData = () => {
        if (!propertyId.trim()) {
            toast({ title: "Property ID Required", description: "Please enter your Google Analytics Property ID.", variant: "destructive" });
            return;
        }
        setSubmittedPropertyId(propertyId);
        setTimeout(() => refetch(), 0); // Use timeout to ensure state update before refetch
    };


    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">GA4 Analytics Report</h1>
                    <p className="text-muted-foreground">Traffic sources for your webpages.</p>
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
                        <CardTitle>Enter GA4 Property ID</CardTitle>
                        <CardDescription>You can find this ID in your Google Analytics Admin settings.</CardDescription>
                    </div>
                     <div className="flex items-end gap-2 w-full sm:w-auto">
                        <div className="flex-grow sm:flex-grow-0">
                            <Label htmlFor="propertyIdInput" className="sr-only">Property ID</Label>
                            <Input 
                                id="propertyIdInput"
                                placeholder="e.g., 123456789" 
                                value={propertyId} 
                                onChange={(e) => setPropertyId(e.target.value)}
                            />
                        </div>
                        <Button onClick={handleFetchData} disabled={isFetching || !propertyId}>
                            {isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <BarChart className="mr-2 h-4 w-4"/>}
                            Fetch Data
                        </Button>
                    </div>
                </CardHeader>
            </Card>
            
            <Card>
                <CardHeader>
                    <CardTitle>Page Traffic Details</CardTitle>
                    <CardDescription>
                        A breakdown of traffic sources for each page in the selected date range.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Page Path</TableHead>
                                <TableHead>Source / Medium</TableHead>
                                <TableHead className="text-right">Users</TableHead>
                                <TableHead className="text-right">Sessions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading || isFetching ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                                    </TableCell>
                                </TableRow>
                            ) : isError ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center p-4">
                                         <Alert variant="destructive" className="text-left">
                                            <AlertCircle className="h-4 w-4" />
                                            <AlertTitle>Error Fetching Data</AlertTitle>
                                            <AlertDescription>
                                                {(error as Error).message || 'An unknown error occurred.'}
                                            </AlertDescription>
                                        </Alert>
                                    </TableCell>
                                </TableRow>
                            ) : reportData && reportData.length > 0 ? (
                                reportData.map((row, index) => (
                                    <TableRow key={index}>
                                        <TableCell className="font-medium">{row.pagePath}</TableCell>
                                        <TableCell>{row.source}</TableCell>
                                        <TableCell className="text-right">{row.users}</TableCell>
                                        <TableCell className="text-right">{row.sessions}</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        {submittedPropertyId ? "No data available for this property and date range." : "Enter a Property ID and click 'Fetch Data' to see results."}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
