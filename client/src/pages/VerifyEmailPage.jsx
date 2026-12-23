import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Alert, Button } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState(token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
    })
      .then((data) => {
        setStatus('success');
        setMessage(data.message);
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message);
      });
  }, [token]);

  return (
    <Layout title="Verify Email" subtitle="SmartSplit">
      <Card className="space-y-4">
        <h1 className="text-lg font-bold">Email Verification</h1>
        {status === 'loading' && (
          <p className="text-sm text-[var(--ss-muted)]">Verifying your email...</p>
        )}
        {status === 'success' && <Alert type="success">{message}</Alert>}
        {status === 'error' && <Alert type="error">{message}</Alert>}
        {status === 'missing' && (
          <Alert type="warning">No verification token found in the link.</Alert>
        )}
        <Link to="/profile" className="block">
          <Button className="w-full">Go to Profile</Button>
        </Link>
      </Card>
    </Layout>
  );
}
