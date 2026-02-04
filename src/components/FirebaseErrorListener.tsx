
'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/lib/firebase/error-emitter';
import { FirestorePermissionError } from '@/lib/firebase/errors';

export function FirebaseErrorListener() {
  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      // The Next.js dev overlay will pick up uncaught errors.
      // Throwing it here ensures it's visible during development.
      if (process.env.NODE_ENV === 'development') {
        throw error;
      } else {
        // In production, you might want to log to a service instead.
        console.error("A Firestore permission error occurred:", error);
      }
    };

    const unsubscribe = errorEmitter.on('permission-error', handleError);

    return () => {
      unsubscribe();
    };
  }, []);

  return null; // This component does not render anything.
}
