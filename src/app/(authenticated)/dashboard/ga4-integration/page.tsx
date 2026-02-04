'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Link as LinkIcon, CheckCircle, XCircle, Search } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isGa4Connected, isGscConnected } from '@/lib/firebase/firestoreService'; // Import new check

export default function GoogleIntegrationsPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [isGa4, setIsGa4] = useState(false);
  const [isGsc, setIsGsc] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkConnectionStatuses = async () => {
      if (user) {
        setIsLoading(true);
        const [ga4Status, gscStatus] = await Promise.all([
          isGa4Connected(user.uid),
          isGscConnected(user.uid)
        ]);
        setIsGa4(ga4Status);
        setIsGsc(gscStatus);
        setIsLoading(false);
      } else {
        setIsGa4(false);
        setIsGsc(false);
        setIsLoading(false);
      }
    };
    
    const status = searchParams.get('status');
    const service = searchParams.get('service');
    if (status && service) {
      if (status === 'success') {
        if (service === 'ga4') setIsGa4(true);
        if (service === 'gsc') setIsGsc(true);
        toast({
          title: `Successfully Connected`,
          description: `Your Google ${service.toUpperCase()} account has been connected.`,
        });
      } else if (status === 'error') {
        const message = searchParams.get('message') || 'An unknown error occurred.';
        toast({
          title: 'Connection Failed',
          description: decodeURIComponent(message),
          variant: 'destructive',
        });
        if (service === 'ga4') setIsGa4(false);
        if (service === 'gsc') setIsGsc(false);
      }
      router.replace('/dashboard/ga4-integration');
      setIsLoading(false); 
    } else {
      checkConnectionStatuses();
    }
  }, [user, searchParams, router, toast]);
  
  if (isLoading) {
      return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin"/></div>
  }

  return (
    <div className="space-y-8">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-headline flex items-center gap-2">
            <LinkIcon className="h-6 w-6 text-primary" />
            Google Analytics 4
          </CardTitle>
          <CardDescription>
            Connect your Google Analytics account to view key metrics directly within your dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert variant={isGa4 ? 'default' : 'destructive'}>
            {isGa4 ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            <AlertTitle>{isGa4 ? 'Connected' : 'Not Connected'}</AlertTitle>
            <AlertDescription>
              {isGa4
                ? 'Your application is authorized to access Google Analytics data.'
                : 'Authorize the application to access your Google Analytics data to enable metrics reporting.'}
            </AlertDescription>
          </Alert>

          {!isGa4 ? (
             <Button asChild disabled={!user}>
                <a href={`/api/auth/google${user ? `?userId=${user.uid}&service=ga4`: ''}`}>
                    Connect Google Analytics
                </a>
             </Button>
          ) : (
            <Button variant="destructive" disabled>
                Disconnect (Not Implemented)
            </Button>
          )}

        </CardContent>
      </Card>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-headline flex items-center gap-2">
            <Search className="h-6 w-6 text-primary" />
            Google Search Console
          </CardTitle>
          <CardDescription>
            Connect your Google Search Console account to analyze search traffic and performance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert variant={isGsc ? 'default' : 'destructive'}>
            {isGsc ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            <AlertTitle>{isGsc ? 'Connected' : 'Not Connected'}</AlertTitle>
            <AlertDescription>
              {isGsc
                ? 'Your application is authorized to access Google Search Console data.'
                : 'Authorize the application to access your Google Search Console data.'}
            </AlertDescription>
          </Alert>

          {!isGsc ? (
             <Button asChild disabled={!user}>
                <a href={`/api/auth/google${user ? `?userId=${user.uid}&service=gsc`: ''}`}>
                    Connect Google Search Console
                </a>
             </Button>
          ) : (
            <Button variant="destructive" disabled>
                Disconnect (Not Implemented)
            </Button>
          )}

        </CardContent>
      </Card>
    </div>
  );
}
