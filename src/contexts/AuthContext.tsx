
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
  const [isMounted, setIsMounted] = useState(false); 

  useEffect(() => {
    setIsMounted(true); 
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // console.log(`AuthContext: User ${currentUser.uid} detected. FORCING ADMIN ROLE FOR UI DEBUGGING.`);
        setUserRole(ROLES.ADMIN);
      } else {
        setUserRole(null); 
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []); 

  useEffect(() => {
    if (!loading && pathname && isMounted) { 
      const isPublicPath = PUBLIC_PATHS.includes(pathname);
      const isRootPath = pathname === "/";

      if (user) { // User is logged in
        if (isPublicPath || isRootPath) {
          router.replace(DEFAULT_AUTHENTICATED_REDIRECT);
        }
      } else { // User is not logged in
        if (isRootPath) {
          router.replace('/signup'); // Redirect to signup if on root path and not logged in
        } else if (!isPublicPath) { // If on a protected path (and not root)
          router.replace(DEFAULT_UNAUTHENTICATED_REDIRECT); // Redirect to login
        }
        // If on a public path (like /login or /signup already), do nothing
      }
    }
  }, [user, loading, pathname, router, isMounted]);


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
