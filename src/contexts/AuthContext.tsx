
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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login', '/signup'];
const DEFAULT_AUTHENTICATED_REDIRECT = '/dashboard';
const DEFAULT_UNAUTHENTICATED_REDIRECT = '/login';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter(); 

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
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
        // If it's a public path or root, and user is not logged in, they can stay.
        // The root path "/" will redirect to "/dashboard" via its own useEffect,
        // which will then trigger this context to redirect to "/login" if not authenticated.
      }
    }
  }, [user, loading, pathname, router]);


  // Show a global loader if auth state is loading and user is trying to access a non-public page,
  // or if redirection is likely happening.
  if (loading && pathname && !PUBLIC_PATHS.includes(pathname) && pathname !== "/") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ user, loading }}>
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
