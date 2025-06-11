
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Loader2, UserPlus } from "lucide-react";
import { useAuth } from '@/contexts/AuthContext';
import { processInviteAndAddMember } from "@/lib/firebase/firestoreService";

const signupSchema = z
  .object({
    email: z.string().email({ message: "Invalid email address." }),
    password: z.string().min(6, { message: "Password must be at least 6 characters." }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match.",
    path: ["confirmPassword"],
  });

type SignupFormValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const { user, loading: authLoading } = useAuth(); // AuthContext will handle redirection

  const [inviteToken, setInviteToken] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('inviteToken');
    if (token) {
      setInviteToken(token);
    }
  }, [searchParams]);

  // If user is already authenticated and lands here (e.g. with an invite token),
  // AuthContext should redirect them to the dashboard where the token will be processed by AuthenticatedLayout.
  // We still show the loader while AuthContext is figuring this out.
  useEffect(() => {
    if (!authLoading && user && inviteToken) {
      // User is logged in, AuthContext will handle redirect and token processing in AuthenticatedLayout
      // No need to push here, as AuthContext already manages this.
      // We keep the inviteToken state for the UI message if needed.
    }
  }, [user, authLoading, inviteToken, router]);


  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        values.email,
        values.password
      );
      // await updateProfile(userCredential.user, { displayName: "New User" }); 
      
      let mainMessage = "Your account has been created.";
      let workspaceJoinedMessage = "";

      if (inviteToken && userCredential.user) {
        try {
          const result = await processInviteAndAddMember(userCredential.user.uid, userCredential.user.email || values.email, inviteToken);
          if (result) {
            workspaceJoinedMessage = ` You've been added to the workspace: ${result.workspaceName}.`;
            toast({ title: "Joined Workspace!", description: `Successfully joined workspace: ${result.workspaceName}` });
          } else {
            toast({ title: "Invite Invalid", description: "The invite link used is invalid or expired.", variant: "destructive" });
          }
        } catch (inviteError: any) {
          console.error("Error processing invite token:", inviteError);
          toast({ title: "Invite Processing Failed", description: inviteError.message || "Could not process workspace invitation.", variant: "destructive" });
        }
      }
      
      toast({ title: "Signup Successful", description: mainMessage + workspaceJoinedMessage });
      // AuthContext will handle redirect to dashboard automatically after signup
      // router.push("/dashboard"); // No longer needed here
    } catch (error: any) {
      let errorMessage = "An unexpected error occurred. Please try again.";
      switch (error.code) {
        case "auth/email-already-in-use":
          errorMessage = "This email address is already in use.";
          break;
        case "auth/invalid-email":
          errorMessage = "Invalid email address format.";
          break;
        case "auth/weak-password":
          errorMessage = "Password is too weak. Please choose a stronger password.";
          break;
        default:
          errorMessage = error.message || errorMessage;
      }
      toast({
        title: "Signup Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  // If user is resolved by AuthContext and they are logged in,
  // AuthContext should have already redirected them.
  // This form is primarily for unauthenticated users.
  return (
    <Card className="shadow-2xl">
      <CardHeader>
        <CardTitle className="text-2xl font-headline">Create Account</CardTitle>
        <CardDescription>
          Enter your details to sign up for VisionX AI.
          {inviteToken && <span className="block mt-1 text-sm text-primary">You're signing up with an invite token!</span>}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="you@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="mr-2 h-4 w-4" />
              )}
              Sign Up
            </Button>
          </form>
        </Form>
      </CardContent>
      <CardFooter className="flex justify-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Button variant="link" asChild className="p-0 h-auto">
            <Link href="/login">Login</Link>
          </Button>
        </p>
      </CardFooter>
    </Card>
  );
}
