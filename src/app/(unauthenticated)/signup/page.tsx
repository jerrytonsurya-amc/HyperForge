// This page is intentionally left blank as user signup is handled via Firebase console.
// Direct access to this route should ideally not occur or be redirected.

export default function SignupPage() {
  if (typeof window !== 'undefined') {
    // Optional: Redirect if someone lands here directly, though AuthContext should handle most cases.
    // window.location.href = '/login'; 
  }
  return null; 
}
