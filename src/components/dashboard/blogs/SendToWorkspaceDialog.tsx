
"use client";

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation } from '@tanstack/react-query';
import { getUserWorkspaces, assignBlogToWorkspace, type Workspace } from '@/lib/firebase/firestoreService';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Send } from 'lucide-react';

interface SendToWorkspaceDialogProps {
  blogId: string;
  blogTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void; // Callback on successful assignment
}

export function SendToWorkspaceDialog({ blogId, blogTitle, open, onOpenChange, onSuccess }: SendToWorkspaceDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');

  const { data: workspaces, isLoading: isLoadingWorkspaces } = useQuery<Workspace[], Error>({
    queryKey: ['userWorkspaces', user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated");
      return getUserWorkspaces(user.uid);
    },
    enabled: !!user && open, // Only fetch when dialog is open and user is available
  });

  const { mutate: performAssignToWorkspace, isPending: isAssigning } = useMutation({
    mutationFn: (workspaceId: string) => {
      if (!user?.uid) throw new Error("User not authenticated.");
      if (!workspaceId) throw new Error("Workspace not selected.");
      return assignBlogToWorkspace(blogId, workspaceId, user.uid);
    },
    onSuccess: () => {
      onSuccess(); // Call parent's success handler
      onOpenChange(false); // Close dialog
      setSelectedWorkspaceId(''); // Reset selection
    },
    onError: (error: Error) => {
      toast({
        title: 'Error Sending Blog',
        description: error.message || 'Could not send the blog to the workspace.',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = () => {
    if (!selectedWorkspaceId) {
      toast({ title: 'No Workspace Selected', description: 'Please select a workspace.', variant: 'destructive' });
      return;
    }
    performAssignToWorkspace(selectedWorkspaceId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Send "{blogTitle}" for Review</DialogTitle>
          <DialogDescription>
            Select a workspace to send this blog post to. It will then be available for review by workspace members.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="workspaceSelect" className="text-right">
              Workspace
            </Label>
            {isLoadingWorkspaces ? (
              <div className="col-span-3 flex items-center">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading workspaces...
              </div>
            ) : !workspaces || workspaces.length === 0 ? (
                 <p className="col-span-3 text-sm text-muted-foreground">
                   No workspaces available. Please create or join a workspace first.
                 </p>
            ) : (
              <Select
                value={selectedWorkspaceId}
                onValueChange={setSelectedWorkspaceId}
                disabled={isAssigning}
              >
                <SelectTrigger id="workspaceSelect" className="col-span-3">
                  <SelectValue placeholder="Select a workspace" />
                </SelectTrigger>
                <SelectContent>
                  {workspaces.map((ws) => (
                    <SelectItem key={ws.id} value={ws.id}>
                      {ws.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isAssigning}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isAssigning || isLoadingWorkspaces || !selectedWorkspaceId || (!workspaces || workspaces.length === 0)}
          >
            {isAssigning ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Send to Workspace
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
