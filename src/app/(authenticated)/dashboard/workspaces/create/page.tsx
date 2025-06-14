
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { createWorkspace } from "@/lib/firebase/firestoreService";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, PlusCircle, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useEffect } from "react";

const createWorkspaceSchema = z.object({
  workspaceName: z.string().min(3, { message: "Workspace name must be at least 3 characters." }).max(50, { message: "Workspace name must be at most 50 characters." }),
});

type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceSchema>;

export default function CreateWorkspacePage() {
  const router = useRouter();
  const { user, userRole, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!authLoading && userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER) {
      toast({ title: "Access Denied", description: "You do not have permission to create workspaces.", variant: "destructive" });
      router.replace(userRole === ROLES.COMPLIANCE ? '/dashboard/compliance' : '/dashboard');
    }
  }, [userRole, authLoading, router, toast]);

  const form = useForm<CreateWorkspaceFormValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: {
      workspaceName: "",
    },
  });

  const { mutate: performCreateWorkspace, isPending: isCreating } = useMutation({
    mutationFn: async (values: CreateWorkspaceFormValues) => {
      if (!user || !user.uid || !user.email) throw new Error("User not authenticated or email missing.");
      return createWorkspace(user.uid, user.email, values.workspaceName);
    },
    onSuccess: (workspaceId) => {
      toast({ title: "Workspace Created!", description: "Your new workspace has been successfully created." });
      queryClient.invalidateQueries({ queryKey: ['userWorkspaces', user?.uid] });
      router.push(`/dashboard/workspaces/${workspaceId}`); 
    },
    onError: (error: Error) => {
      toast({ title: "Creation Failed", description: error.message || "Could not create workspace.", variant: "destructive" });
    },
  });

  const onSubmit = (values: CreateWorkspaceFormValues) => {
    performCreateWorkspace(values);
  };

  if (authLoading || (userRole && userRole !== ROLES.ADMIN && userRole !== ROLES.WRITER)) {
    return (
      <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
        <Button variant="outline" size="sm" asChild className="mb-4">
            <Link href="/dashboard/workspaces">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Workspaces
            </Link>
        </Button>
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-headline">Create New Workspace</CardTitle>
          <CardDescription>Give your new collaborative workspace a name.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="workspaceName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Workspace Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Marketing Team Q3" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full" disabled={isCreating}>
                {isCreating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                Create Workspace
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
