'use client';

import { useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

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
            body: JSON.stringify({ code }),
          });

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || 'Failed to exchange code for tokens.');
          }

          const { accessToken, refreshToken, expiryDate } = data;

          if (!accessToken || !refreshToken) {
            throw new Error('Did not receive tokens from server.');
          }
          
          const collectionName = service === 'gsc' ? 'gsc_tokens' : 'ga4_tokens';
          const tokenDocRef = doc(db, collectionName, user.uid);
          await setDoc(tokenDocRef, {
            accessToken,
            refreshToken,
            expiryDate,
            updatedAt: serverTimestamp(),
          }, { merge: true });
          
          toast({
            title: 'Successfully Connected',
            description: `Your Google ${service.toUpperCase()} account has been connected.`,
          });
          router.replace(`/dashboard/ga4-integration?status=success&service=${service}`);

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
