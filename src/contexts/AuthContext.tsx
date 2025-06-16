
// src/contexts/AuthContext.tsx
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { auth, db } from '@/lib/firebase'; // Import db
import { onAuthStateChanged } from 'firebase/auth';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore'; // Import Firestore functions

interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: 'admin' | 'writer' | 'compliance' | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login', '/signup'];
const DEFAULT_AUTHENTICATED_REDIRECT = '/dashboard';
const DEFAULT_UNAUTHENTICATED_REDIRECT = '/login';

export const ROLES = {
  ADMIN: 'admin',
  WRITER: 'writer',
  COMPLIANCE: 'compliance',
} as const;

export type UserRole = typeof ROLES[keyof typeof ROLES] | null;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const pathname = usePathname();
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false); // Ensure logic runs only client-side

  useEffect(() => {
    setIsMounted(true); // Component has mounted on the client
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => { // Removed async
      setUser(currentUser);
      if (currentUser) {
        // TEMPORARY DEBUGGING: Force all authenticated users to have an 'admin' UI role.
        // This will make all navigation items, including "Compliance", visible.
        console.log(`AuthContext: User ${currentUser.uid} detected. FORCING ADMIN ROLE FOR UI DEBUGGING.`);
        setUserRole(ROLES.ADMIN);

        /* Original Role Determination Logic (Commented Out for Debugging)
        try {
          const idTokenResult = await currentUser.getIdTokenResult();
          let roleFromClaims = idTokenResult.claims.role as UserRole;

          if (!roleFromClaims || !Object.values(ROLES).includes(roleFromClaims)) {
            roleFromClaims = ROLES.WRITER; // Default to 'writer' if no/invalid role claim
          }

          if (roleFromClaims === ROLES.ADMIN) {
            setUserRole(ROLES.ADMIN);
          } else {
            // Check if user owns any workspace
            const ownerQuery = query(
              collection(db, 'workspaces'),
              where('ownerId', '==', currentUser.uid),
              limit(1)
            );
            const ownerSnap = await getDocs(ownerQuery);
            if (!ownerSnap.empty) {
              // User owns at least one workspace, elevate to admin for UI purposes
              setUserRole(ROLES.ADMIN);
            } else {
              // User does not own a workspace, use their claimed role
              setUserRole(roleFromClaims);
            }
          }
        } catch (error) {
          console.error("Error fetching custom claims or checking workspace ownership:", error);
           try {
            const ownerQueryFallback = query(
              collection(db, 'workspaces'),
              where('ownerId', '==', currentUser.uid),
              limit(1)
            );
            const ownerSnapFallback = await getDocs(ownerQueryFallback);
            if (!ownerSnapFallback.empty) {
              setUserRole(ROLES.ADMIN);
            } else {
              setUserRole(ROLES.WRITER); // Default to writer if all checks fail
            }
           } catch (ownershipError) {
             console.error("Error checking workspace ownership during fallback:", ownershipError);
             setUserRole(ROLES.WRITER); // Ultimate fallback
           }
        }
        */
      } else {
        setUserRole(null); // No user, no role
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []); // Empty dependency array, runs once on mount.

  useEffect(() => {
    if (!loading && pathname && isMounted) { // Client-side navigation effects should wait for mount
      const isPublicPath = PUBLIC_PATHS.includes(pathname);
      const isRootPath = pathname === "/";

      if (user) { // User is logged in
        if (isPublicPath || isRootPath) {
          router.replace(DEFAULT_AUTHENTICATED_REDIRECT);
        }
      } else { // User is not logged in
        if (!isPublicPath && !isRootPath) { // Trying to access a protected route
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT);
        }
      }
    }
  }, [user, loading, pathname, router, isMounted]);


  // Conditional rendering for the global loader:
  // This should NOT depend on `isMounted` to ensure server and client render consistently
  // when auth is initially loading for a protected route.
  if (loading && pathname && !PUBLIC_PATHS.includes(pathname) && pathname !== "/") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading, userRole }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
