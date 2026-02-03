
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Link as LinkIcon, CheckCircle, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSearchParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isGa4Connected } from '@/lib/firebase/firestoreService';

export default function Ga4IntegrationPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkConnectionStatus = async () => {
      if (user) {
        setIsLoading(true);
        const connected = await isGa4Connected(user.uid);
        setIsConnected(connected);
        setIsLoading(false);
      } else {
        // If there's no user, they can't be connected.
        setIsConnected(false);
        setIsLoading(false);
      }
    };
    
    // Check for status from query params after redirect
    const status = searchParams.get('status');
    if (status) {
      if (status === 'success') {
        setIsConnected(true);
        toast({
          title: 'Successfully Connected',
          description: 'Your Google Analytics account has been connected and tokens saved.',
        });
      } else if (status === 'error') {
        const message = searchParams.get('message') || 'An unknown error occurred.';
        toast({
          title: 'Connection Failed',
          description: decodeURIComponent(message),
          variant: 'destructive',
        });
        setIsConnected(false);
      }
      // Clean up URL
      router.replace('/dashboard/ga4-integration');
      setIsLoading(false); // We know the status now
    } else {
      // If not coming from a redirect, check the DB.
      checkConnectionStatus();
    }
  }, [user, searchParams, router, toast]);
  
  if (isLoading) {
      return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin"/></div>
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-headline flex items-center gap-2">
            <LinkIcon className="h-6 w-6 text-primary" />
            Google Analytics 4 Integration
          </CardTitle>
          <CardDescription>
            Connect your Google Analytics account to view key metrics directly within your dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert variant={isConnected ? 'default' : 'destructive'}>
            {isConnected ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            <AlertTitle>{isConnected ? 'Connected' : 'Not Connected'}</AlertTitle>
            <AlertDescription>
              {isConnected
                ? 'Your application is authorized to access Google Analytics data.'
                : 'Authorize the application to access your Google Analytics data to enable metrics reporting.'}
            </AlertDescription>
          </Alert>

          {!isConnected ? (
             <Button asChild disabled={!user}>
                <a href={`/api/auth/google${user ? `?userId=${user.uid}`: ''}`}>
                    Connect Google Analytics
                </a>
             </Button>
          ) : (
            <Button variant="destructive">
                Disconnect (Not Implemented)
            </Button>
          )}

        </CardContent>
      </Card>
    </div>
  );
}
