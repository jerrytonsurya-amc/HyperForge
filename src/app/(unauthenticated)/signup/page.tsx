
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
  const [isSubmitting, setIsSubmitting] = useState(false); // Renamed from isLoading to avoid confusion with authLoading
  const { user, loading: authLoading } = useAuth();

  const [inviteToken, setInviteToken] = useState<string | null>(null);
  const [clientMounted, setClientMounted] = useState(false); // New state to track client mount

  useEffect(() => {
    setClientMounted(true); // Set to true once component mounts on client
  }, []);

  useEffect(() => {
    if (clientMounted) { // Ensure this runs only after client mount
      const token = searchParams.get('inviteToken');
      if (token) {
        setInviteToken(token);
      }
    }
  }, [searchParams, clientMounted]);

  // AuthContext should handle redirection if user is already logged in.
  // This useEffect is more for context if needed for additional logic related to invite tokens.
  useEffect(() => {
    if (clientMounted && !authLoading && user && inviteToken) {
      // User is logged in, AuthContext will handle redirect.
      // Any inviteToken specific logic for an already logged-in user could go here if necessary.
    }
  }, [user, authLoading, inviteToken, clientMounted]);


  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: SignupFormValues) => {
    setIsSubmitting(true);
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
      setIsSubmitting(false);
    }
  };

  // Defer rendering of the main form until the client has mounted and auth state is no longer loading.
  // This helps ensure consistency between server render (which will show loader) and client initial render.
  if (!clientMounted || authLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }
  
  // If user is resolved by AuthContext and they are logged in, AuthContext should have already redirected them.
  // This form should primarily be visible to unauthenticated users.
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
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? (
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
