
"use client";

import { useEffect } from "react";
import { useAuth, ROLES } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";


export default function DashboardPage() {
    const { userRole, loading: authLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && userRole) {
            // Redirect based on role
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
                    // Fallback for any unhandled roles or null
                    router.replace('/dashboard/blogs');
                    break;
            }
        }
    }, [userRole, authLoading, router]);

    return (
        <div className="flex h-[calc(100vh-10rem)] items-center justify-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="ml-4 text-muted-foreground">Redirecting...</p>
        </div>
    );
}
