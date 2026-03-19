
"use client";

import { useState, useEffect } from 'react';
import { DateRange } from 'react-day-picker';
import { addDays, format } from 'date-fns';
import { Calendar as CalendarIcon, Loader2, Search, AlertCircle, BarChart, Brain, List } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { getGscConnectionDetails, type GscConnectionDetails } from '@/lib/firebase/firestoreService';
import { fetchGscKeywordMetrics } from '@/lib/gsc/actions';
import { estimateKeywordDifficulty, type EstimateKeywordDifficultyOutput } from '@/ai/flows/estimate-keyword-difficulty-flow';
import { estimateKeywordVolume, type EstimateKeywordVolumeOutput } from '@/ai/flows/estimate-keyword-volume-flow';
import { generateKeywordIdeas, type GenerateKeywordIdeasOutput } from '@/ai/flows/generate-keyword-ideas-flow';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";


export default function KeywordResearchPage() {
    const { user } = useAuth();
    const [selectedSiteUrl, setSelectedSiteUrl] = useState('');
    const [keyword, setKeyword] = useState('');
    const [submittedKeyword, setSubmittedKeyword] = useState('');
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -29),
        to: new Date(),
    });

    const { data: gscConnectionDetails, isLoading: isLoadingGscConnection } = useQuery<GscConnectionDetails | null, Error>({
        queryKey: ['gscConnectionDetails', user?.uid],
        queryFn: () => user?.uid ? getGscConnectionDetails(user.uid) : null,
        enabled: !!user,
        staleTime: 5 * 60 * 1000,
    });
    
    useEffect(() => {
        if (gscConnectionDetails?.sites && gscConnectionDetails.sites.length > 0 && !selectedSiteUrl) {
            setSelectedSiteUrl(gscConnectionDetails.initialReportSite || gscConnectionDetails.sites[0]);
        }
    }, [gscConnectionDetails, selectedSiteUrl]);

    const canFetch = !!gscConnectionDetails?.refreshToken && !!selectedSiteUrl && !!submittedKeyword && !!dateRange?.from && !!dateRange?.to;

    const { data: keywordMetrics, isLoading: isLoadingMetrics, isError: isMetricsError, error: metricsError } = useQuery({
        queryKey: ['gscKeywordMetrics', submittedKeyword, selectedSiteUrl, dateRange],
        queryFn: () => {
            if (!dateRange?.from || !dateRange?.to) {
                return Promise.reject(new Error("Date range is required."));
            }
            const newDateRange = { from: dateRange.from, to: dateRange.to };
            return fetchGscKeywordMetrics(gscConnectionDetails!.refreshToken!, selectedSiteUrl, newDateRange, submittedKeyword);
        },
        enabled: canFetch,
    });

    const { data: keywordDifficulty, isLoading: isLoadingDifficulty, isError: isDifficultyError, error: difficultyError } = useQuery<EstimateKeywordDifficultyOutput, Error>({
        queryKey: ['keywordDifficulty', submittedKeyword],
        queryFn: () => estimateKeywordDifficulty({ keyword: submittedKeyword }),
        enabled: !!submittedKeyword,
    });

    const { data: volumeData, isLoading: isLoadingVolume, isError: isVolumeError, error: volumeError } = useQuery<EstimateKeywordVolumeOutput, Error>({
        queryKey: ['keywordVolume', submittedKeyword],
        queryFn: () => estimateKeywordVolume({ keyword: submittedKeyword }),
        enabled: !!submittedKeyword,
    });
    
    const { data: keywordIdeas, isLoading: isLoadingKeywordIdeas, isError: isKeywordIdeasError, error: keywordIdeasError } = useQuery<GenerateKeywordIdeasOutput, Error>({
        queryKey: ['keywordIdeas', submittedKeyword],
        queryFn: () => generateKeywordIdeas({ keyword: submittedKeyword }),
        enabled: !!submittedKeyword,
    });


    const handleResearch = () => {
        if (keyword.trim()) {
            setSubmittedKeyword(keyword.trim());
        }
    };

    const isLoading = isLoadingMetrics || isLoadingDifficulty || isLoadingVolume;

    const getDifficultyColor = (score: number) => {
        if (score <= 20) return "bg-green-500";
        if (score <= 50) return "bg-yellow-500";
        if (score <= 80) return "bg-orange-500";
        return "bg-red-600";
    };

    const getCompetitionBadgeClass = (competition: 'Low' | 'Medium' | 'High'): string => {
        switch (competition) {
            case 'Low': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700';
            case 'Medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-700';
            case 'High': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-700';
            default: return '';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-headline font-semibold">Keyword Research</h1>
                    <p className="text-muted-foreground">Analyze keyword volume and estimate SEO difficulty.</p>
                </div>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle>Research a Keyword</CardTitle>
                    <CardDescription>Select your site and date range, then enter a keyword to analyze.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                         <div className="space-y-2">
                             <Label htmlFor="siteUrlSelect">GSC Site</Label>
                            {isLoadingGscConnection ? (
                                 <div className="flex items-center h-10 px-3 text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Loading...</div>
                            ) : !gscConnectionDetails?.sites || gscConnectionDetails.sites.length === 0 ? (
                                <Alert variant="destructive" className="py-2 px-3">
                                    <AlertDescription className="text-xs">No sites found.</AlertDescription>
                                </Alert>
                            ) : (
                                <Select value={selectedSiteUrl} onValueChange={setSelectedSiteUrl}>
                                    <SelectTrigger id="siteUrlSelect">
                                        <SelectValue placeholder="Select a site" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {gscConnectionDetails.sites.map(site => (
                                            <SelectItem key={site} value={site}>{site}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                         </div>
                         <div className="space-y-2">
                            <Label>Date Range</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn(
                                    "w-full justify-start text-left font-normal",
                                    !dateRange && "text-muted-foreground"
                                    )}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {dateRange?.from ? (
                                    dateRange.to ? (
                                        <>
                                        {format(dateRange.from, "LLL dd, y")} - {format(dateRange.to, "LLL dd, y")}
                                        </>
                                    ) : ( format(dateRange.from, "LLL dd, y") )
                                    ) : ( <span>Pick a date</span> )}
                                </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                    initialFocus
                                    mode="range"
                                    defaultMonth={dateRange?.from}
                                    selected={dateRange}
                                    onSelect={setDateRange}
                                    numberOfMonths={2}
                                    disabled={(date) => date > new Date()}
                                />
                                </PopoverContent>
                            </Popover>
                         </div>
                         <div className="space-y-2">
                            <Label htmlFor="keywordInput">Keyword</Label>
                            <Input 
                                id="keywordInput" 
                                placeholder="e.g., best seo tools"
                                value={keyword}
                                onChange={(e) => setKeyword(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleResearch()}
                            />
                         </div>
                         <div className="flex items-end">
                            <Button onClick={handleResearch} className="w-full" disabled={!keyword.trim() || !selectedSiteUrl}>
                                <Search className="mr-2 h-4 w-4" />
                                Research
                            </Button>
                         </div>
                    </div>
                </CardContent>
            </Card>

            {submittedKeyword && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><BarChart className="h-5 w-5 text-muted-foreground"/>Current Receiving Data</CardTitle>
                                <CardDescription>Clicks, impressions, and CTR from GSC for your site.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {isLoadingMetrics ? (
                                    <div className="h-24 flex items-center justify-center">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : isMetricsError ? (
                                    <Alert variant="destructive">
                                        <AlertCircle className="h-4 w-4" />
                                        <AlertTitle>Error</AlertTitle>
                                        <AlertDescription>{metricsError.message}</AlertDescription>
                                    </Alert>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="flex items-baseline justify-between">
                                            <p className="text-sm text-muted-foreground">Clicks</p>
                                            <p className="text-2xl font-bold">{keywordMetrics?.clicks.toLocaleString() ?? '0'}</p>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <p className="text-sm text-muted-foreground">Impressions</p>
                                            <p className="text-2xl font-bold">{keywordMetrics?.impressions.toLocaleString() ?? '0'}</p>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <p className="text-sm text-muted-foreground">CTR</p>
                                            <p className="text-2xl font-bold">{((keywordMetrics?.ctr ?? 0) * 100).toFixed(2)}%</p>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <p className="text-sm text-muted-foreground">Position</p>
                                            <p className="text-2xl font-bold">{keywordMetrics?.position.toFixed(1) ?? '0'}</p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><Brain className="h-5 w-5 text-muted-foreground"/>Estimated SEO Difficulty</CardTitle>
                                <CardDescription>AI-estimated score based on competition.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {isLoadingDifficulty ? (
                                    <div className="h-24 flex items-center justify-center"><Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" /></div>
                                ) : isDifficultyError ? (
                                    <Alert variant="destructive">
                                        <AlertCircle className="h-4 w-4" />
                                        <AlertTitle>Error</AlertTitle>
                                        <AlertDescription>{difficultyError.message}</AlertDescription>
                                    </Alert>
                                ) : keywordDifficulty ? (
                                    <>
                                        <div className="flex items-center gap-3">
                                            <span className="text-3xl font-bold">{keywordDifficulty.difficultyScore}%</span>
                                            <Progress value={keywordDifficulty.difficultyScore} className={cn("h-3 flex-1", getDifficultyColor(keywordDifficulty.difficultyScore))} />
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-2">{keywordDifficulty.justification}</p>
                                    </>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No difficulty data.</p>
                                )}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><Search className="h-5 w-5 text-muted-foreground"/>Overall Google Searches (Est.)</CardTitle>
                                <CardDescription>AI-estimated average monthly search volume.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {isLoadingVolume ? (
                                    <div className="h-24 flex items-center justify-center">
                                        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                                    </div>
                                ) : isVolumeError ? (
                                    <Alert variant="destructive">
                                        <AlertCircle className="h-4 w-4" />
                                        <AlertTitle>Error</AlertTitle>
                                        <AlertDescription>{volumeError.message}</AlertDescription>
                                    </Alert>
                                ) : volumeData ? (
                                    <>
                                        <div className="text-3xl font-bold">{volumeData.estimatedMonthlySearches.toLocaleString()}</div>
                                        <p className="text-xs text-muted-foreground mt-2">{volumeData.justification}</p>
                                    </>
                                ) : (
                                    <p className="text-sm text-muted-foreground">No volume data.</p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <List className="h-5 w-5 text-muted-foreground"/>
                                Keyword Ideas
                            </CardTitle>
                            <CardDescription>
                                Related keywords for "{submittedKeyword}" with estimated volume and competition, powered by Gemini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoadingKeywordIdeas ? (
                                <div className="h-24 flex items-center justify-center">
                                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : isKeywordIdeasError ? (
                                <Alert variant="destructive">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertTitle>Error Generating Keyword Ideas</AlertTitle>
                                    <AlertDescription>{keywordIdeasError.message}</AlertDescription>
                                </Alert>
                            ) : keywordIdeas?.keywordIdeas && keywordIdeas.keywordIdeas.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Keyword</TableHead>
                                            <TableHead>Avg. Monthly Searches</TableHead>
                                            <TableHead>Competition</TableHead>
                                            <TableHead className="text-right">Action</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {keywordIdeas.keywordIdeas.map((idea, index) => (
                                            <TableRow key={index}>
                                                <TableCell className="font-medium">{idea.keyword}</TableCell>
                                                <TableCell>{idea.avgMonthlySearches}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={cn(getCompetitionBadgeClass(idea.competition))}>{idea.competition}</Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button asChild size="sm" variant="outline">
                                                        <Link href={`/dashboard/briefs/create?title=${encodeURIComponent(idea.keyword)}&primaryKeyword=${encodeURIComponent(idea.keyword)}`}>
                                                            Choose
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <p className="text-sm text-muted-foreground text-center">No keyword ideas could be generated for this keyword.</p>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}
