
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Link as LinkIcon, CheckCircle, XCircle, Search, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { isGa4Connected, isGscConnected, disconnectGoogleService } from '@/lib/firebase/firestoreService';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function GoogleIntegrationsPage() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [isGa4, setIsGa4] = useState(false);
  const [isGsc, setIsGsc] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [serviceToDisconnect, setServiceToDisconnect] = useState<'ga4' | 'gsc' | null>(null);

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

  const { mutate: disconnect, isPending: isDisconnecting } = useMutation({
    mutationFn: (service: 'ga4' | 'gsc') => {
        if (!user?.uid) throw new Error("User not found");
        setServiceToDisconnect(service);
        return disconnectGoogleService(user.uid, service);
    },
    onSuccess: (_, service) => {
        toast({ title: `${service.toUpperCase()} Disconnected`, description: `Your account has been disconnected.` });
        if (service === 'ga4') {
          setIsGa4(false);
          queryClient.invalidateQueries({ queryKey: ['ga4ConnectionDetails', user?.uid] });
        }
        if (service === 'gsc') {
          setIsGsc(false);
          queryClient.invalidateQueries({ queryKey: ['gscConnectionDetails', user?.uid] });
        }
    },
    onError: (error: Error, service) => {
        toast({ title: `${service.toUpperCase()} Disconnect Failed`, description: error.message, variant: 'destructive' });
    },
    onSettled: () => {
        setServiceToDisconnect(null);
    }
  });
  
  if (isLoading) {
      return <div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin"/></div>
  }

  return (
    <div className="space-y-8">
      <AlertDialog>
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

            {isGa4 ? (
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDisconnecting && serviceToDisconnect === 'ga4'} onClick={() => setServiceToDisconnect('ga4')}>
                  {isDisconnecting && serviceToDisconnect === 'ga4' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Disconnect
                </Button>
              </AlertDialogTrigger>
            ) : (
              <Button asChild disabled={!user}>
                  <a href={`/api/auth/google${user ? `?userId=${user.uid}&service=ga4`: ''}`}>
                      Connect Google Analytics
                  </a>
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

            {isGsc ? (
              <AlertDialogTrigger asChild>
                 <Button variant="destructive" disabled={isDisconnecting && serviceToDisconnect === 'gsc'} onClick={() => setServiceToDisconnect('gsc')}>
                  {isDisconnecting && serviceToDisconnect === 'gsc' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Disconnect
                </Button>
              </AlertDialogTrigger>
            ) : (
              <Button asChild disabled={!user}>
                  <a href={`/api/auth/google${user ? `?userId=${user.uid}&service=gsc`: ''}`}>
                      Connect Google Search Console
                  </a>
              </Button>
            )}
          </CardContent>
        </Card>
        
        <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will disconnect your Google {serviceToDisconnect?.toUpperCase()} account. You will lose access to related features until you reconnect.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => serviceToDisconnect && disconnect(serviceToDisconnect)} className="bg-destructive hover:bg-destructive/90">
                Continue
              </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
