// This page is intentionally simple.
// The AuthProvider in src/contexts/AuthContext.tsx
// will handle redirecting to /login if not authenticated,
// or to /dashboard if authenticated.

export default function HomePage() {
  // Content is not strictly necessary here due to redirects,
  // but returning null or a minimal placeholder is fine.
  return null;
}
