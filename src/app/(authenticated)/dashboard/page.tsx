
"use client";

import { useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { Loader2, PlusCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";


export default function DashboardPage() {
    const { userRole, loading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && userRole) {
            // Redirect based on role if a role is assigned
            switch(userRole) {
                case ROLES.ADMIN:
                case ROLES.REVIEWER:
                    router.replace('/dashboard/team-dashboard');
                    break;
                case ROLES.WRITER:
                    router.replace('/dashboard/ai-blog-writer');
                    break;
                case ROLES.COMPLIANCE:
                    router.replace('/dashboard/compliance');
                    break;
                default:
                    // Fallback for any unhandled roles
                    router.replace('/dashboard/blogs');
                    break;
            }
        }
    }, [userRole, authLoading, router]);

    if (authLoading || userRole) {
        return (
            <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <p className="ml-4 text-muted-foreground">Redirecting...</p>
            </div>
        );
    }

    // If auth is finished and user has no role, they are not in a workspace.
    return (
        <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
            <Card className="max-w-lg mx-auto">
                <CardHeader>
                    <CardTitle>Welcome to HyperForge!</CardTitle>
                    <CardDescription>
                        You are not yet part of a workspace. Get started by creating one.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                        Workspaces allow you to collaborate with your team, manage blogs, and use the AI writing tools.
                    </p>
                    <Button asChild className="w-full">
                        <Link href="/dashboard/workspaces/create">
                            <PlusCircle className="mr-2 h-4 w-4" /> Create a Workspace
                        </Link>
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
