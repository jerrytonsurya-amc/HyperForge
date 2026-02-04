
"use client";

import { useState } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2 } from 'lucide-react';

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

// Mock data for display purposes
const mockData = [
    { pagePath: '/blog/ai-in-marketing', source: 'google / organic', users: '1,203', sessions: '1,504' },
    { pagePath: '/blog/ai-in-marketing', source: 'facebook.com / referral', users: '304', sessions: '350' },
    { pagePath: '/blog/top-5-seo-tools', source: 'google / organic', users: '987', sessions: '1,120' },
    { pagePath: '/', source: '(direct) / (none)', users: '560', sessions: '600' },
    { pagePath: '/pricing', source: 'google / organic', users: '450', sessions: '510' },
    { pagePath: '/blog/top-5-seo-tools', source: 'bing / organic', users: '120', sessions: '135' },
    { pagePath: '/contact', source: '(direct) / (none)', users: '88', sessions: '92' },
];

export default function Ga4AnalyticsPage() {
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });
    const [isLoading, setIsLoading] = useState(false); // Will be used for actual data fetching

    // In a real implementation, you would use useQuery to fetch data based on the dateRange
    // and the result would be stored in a state variable. For now, we use mockData.

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">GA4 Analytics Report</h1>
                    <p className="text-muted-foreground">Traffic sources for your webpages.</p>
                </div>
                <div className="flex items-center gap-2">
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
                            {isLoading ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                                    </TableCell>
                                </TableRow>
                            ) : mockData.length > 0 ? (
                                mockData.map((row, index) => (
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
                                        No data available for this date range.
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
