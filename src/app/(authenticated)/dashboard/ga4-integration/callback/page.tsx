
'use client';

import { useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    if (error) {
      toast({
        title: 'Connection Failed',
        description: 'Authorization was denied or an error occurred.',
        variant: 'destructive',
      });
      router.replace('/dashboard/ga4-integration');
      return;
    }

    if (!authLoading && user && code && state) {
      const [stateUserId, service] = state.split('|');

      if (user.uid !== stateUserId) {
        toast({
            title: 'State Mismatch Error',
            description: 'The user who started the connection is not the one who finished it.',
            variant: 'destructive',
        });
        router.replace('/dashboard/ga4-integration');
        return;
      }

      if (!service || (service !== 'ga4' && service !== 'gsc')) {
        toast({
            title: 'Configuration Error',
            description: 'The service being connected could not be identified.',
            variant: 'destructive',
        });
        router.replace('/dashboard/ga4-integration');
        return;
      }

      const exchangeCodeForTokens = async () => {
        try {
          const response = await fetch('/api/auth/google/exchange-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, state }),
          });

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || 'Failed to exchange code for tokens.');
          }

          const { accessToken, refreshToken, expiryDate, sites, initialReportSite, initialTotalClicks, initialTotalImpressions, properties, initialTotalSessions, initialPropertyId, initialTotalRevenue } = data;

          if (!accessToken || !refreshToken) {
            throw new Error('Did not receive tokens from server.');
          }
          
          const collectionName = service === 'gsc' ? 'gsc_tokens' : 'ga4_tokens';
          const tokenDocRef = doc(db, collectionName, user.uid);
          const tokenData: any = {
            accessToken,
            refreshToken,
            expiryDate,
            updatedAt: serverTimestamp(),
          };

          if (service === 'gsc') {
            if (sites) tokenData.sites = sites;
            if (initialReportSite) tokenData.initialReportSite = initialReportSite;
            if (initialTotalClicks !== undefined) tokenData.initialTotalClicks = initialTotalClicks;
            if (initialTotalImpressions !== undefined) tokenData.initialTotalImpressions = initialTotalImpressions;
          } else if (service === 'ga4') {
            if (properties) tokenData.properties = properties;
            if (initialTotalSessions !== undefined) tokenData.initialTotalSessions = initialTotalSessions;
            if (initialPropertyId) tokenData.initialPropertyId = initialPropertyId;
            if (initialTotalRevenue !== undefined) tokenData.initialTotalRevenue = initialTotalRevenue;
          }

          setDoc(tokenDocRef, tokenData, { merge: true })
            .then(() => {
                toast({
                    title: 'Successfully Connected',
                    description: `Your Google ${service.toUpperCase()} account has been connected.`,
                });
                router.replace(`/dashboard/ga4-integration?status=success&service=${service}`);
            })
            .catch((serverError) => {
                const permissionError = new FirestorePermissionError({
                    path: tokenDocRef.path,
                    operation: 'write',
                    requestResourceData: tokenData,
                });
                errorEmitter.emit('permission-error', permissionError);

                toast({
                  title: 'Connection Failed',
                  description: 'Permission denied while saving tokens to the database.',
                  variant: 'destructive',
                });
                router.replace(`/dashboard/ga4-integration?status=error&service=${service}&message=${encodeURIComponent('Permission denied.')}`);
            });

        } catch (err: any) {
          toast({
            title: 'Connection Failed',
            description: err.message || 'An unexpected error occurred.',
            variant: 'destructive',
          });
          router.replace(`/dashboard/ga4-integration?status=error&service=${service}&message=${encodeURIComponent(err.message)}`);
        }
      };

      exchangeCodeForTokens();
    } else if (!authLoading && !user) {
        router.replace('/login');
    }

  }, [user, authLoading, searchParams, router, toast]);

  return (
    <div className="flex h-[calc(100vh-10rem)] flex-col items-center justify-center space-y-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
      <p className="text-muted-foreground">Finalizing Google connection...</p>
      <p className="text-sm text-muted-foreground">Please do not close this window.</p>
    </div>
  );
}
