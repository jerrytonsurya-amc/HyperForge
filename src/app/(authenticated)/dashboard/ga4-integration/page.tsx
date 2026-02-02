
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Link as LinkIcon, Save, Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function Ga4IntegrationPage() {
  const { toast } = useToast();
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = () => {
    setIsLoading(true);
    // In a real app, you would save these to a secure backend or environment variable configuration service.
    // For this example, we'll just simulate a save.
    setTimeout(() => {
      if (!clientId || !clientSecret) {
        toast({
          title: 'Error',
          description: 'Please provide both Client ID and Client Secret.',
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      console.log('Saving credentials (simulation):', { clientId, clientSecret });
      toast({
        title: 'Settings Saved (Simulation)',
        description: 'Your Google Analytics credentials have been saved.',
      });
      setIsLoading(false);
    }, 1000);
  };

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
          <Alert>
            <LinkIcon className="h-4 w-4" />
            <AlertTitle>Connect Your Account</AlertTitle>
            <AlertDescription>
              To get started, enter the OAuth 2.0 Client ID and Client Secret you created in the Google Cloud Console. These credentials will not be stored on the client-side.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clientId">Google Client ID</Label>
              <Input
                id="clientId"
                type="password"
                placeholder="Enter your Google Client ID"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="clientSecret">Google Client Secret</Label>
              <Input
                id="clientSecret"
                type="password"
                placeholder="Enter your Google Client Secret"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>

          <Button onClick={handleSave} disabled={isLoading || !clientId || !clientSecret}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Credentials
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
