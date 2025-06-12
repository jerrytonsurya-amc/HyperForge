
// src/contexts/AuthContext.tsx
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { auth } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  userRole: 'admin' | 'writer' | 'compliance' | null; // Added userRole
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login', '/signup'];
const DEFAULT_AUTHENTICATED_REDIRECT = '/dashboard';
const DEFAULT_UNAUTHENTICATED_REDIRECT = '/login';

// Define roles
export const ROLES = {
  ADMIN: 'admin',
  WRITER: 'writer',
  COMPLIANCE: 'compliance',
} as const;

export type UserRole = typeof ROLES[keyof typeof ROLES] | null;

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>(null); // Initialize userRole
  const pathname = usePathname();
  const router = useRouter(); 

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const idTokenResult = await currentUser.getIdTokenResult();
          const roleFromClaims = idTokenResult.claims.role as UserRole;
          if (roleFromClaims && Object.values(ROLES).includes(roleFromClaims)) {
            setUserRole(roleFromClaims);
          } else {
            setUserRole(ROLES.WRITER); // Default to 'writer' if no/invalid role claim
          }
        } catch (error) {
          console.error("Error fetching custom claims:", error);
          setUserRole(ROLES.WRITER); // Default on error
        }
      } else {
        setUserRole(null); // No user, no role
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);
  
  useEffect(() => {
    if (!loading && pathname) {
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
  }, [user, loading, pathname, router]);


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
