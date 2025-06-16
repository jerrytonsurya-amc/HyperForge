
export default function HomePage() {
  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', textAlign: 'center' }}>
      <h1>Welcome to Textify AI - Minimal Test Page</h1>
      <p>If you are seeing this, the root route ('/') is working.</p>
      <p>
        <a href="/login" style={{ marginRight: '10px' }}>Login Page</a>
        <a href="/dashboard">Dashboard (if logged in)</a>
      </p>
      <p>Current time: {new Date().toLocaleTimeString()}</p>
    </div>
  );
}
