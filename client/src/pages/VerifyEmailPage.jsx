import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Alert, Button, Input } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [status, setStatus] = useState(token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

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
        setMessage(err.message || 'This verification link is invalid, expired, or already used.');
      });
  }, [token]);

  async function handleResend(e) {
    e.preventDefault();
    setResendError('');
    setResendMessage('');
    setResending(true);
    try {
      const data = await apiRequest('/api/auth/resend-verification', {
        method: 'POST',
        body: { email },
      });
      setResendMessage(data.message);
    } catch (err) {
      setResendError(err.message);
    } finally {
      setResending(false);
    }
  }

  return (
    <Layout title="Verify Email" subtitle="SmartSplit">
      <Card className="space-y-4">
        <h1 className="text-lg font-bold">Email Verification</h1>
        {status === 'loading' && (
          <p className="text-sm text-[var(--ss-muted)]">Verifying your email...</p>
        )}
        {status === 'success' && <Alert type="success">{message}</Alert>}
        {status === 'error' && (
          <Alert type="error">
            {message} You can request a fresh verification link below.
          </Alert>
        )}
        {status === 'missing' && (
          <Alert type="warning">
            No verification token found in the link. Request a new verification email below.
          </Alert>
        )}

        {(status === 'error' || status === 'missing') && (
          <form onSubmit={handleResend} className="space-y-3 border-t border-[var(--ss-border)] pt-3">
            {resendError && <Alert type="error">{resendError}</Alert>}
            {resendMessage && <Alert type="success">{resendMessage}</Alert>}
            <Input
              label="Email address"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" variant="secondary" className="w-full" disabled={resending}>
              {resending ? 'Sending...' : 'Resend verification email'}
            </Button>
          </form>
        )}

        <Link to="/profile" className="block">
          <Button className="w-full">Go to Profile</Button>
        </Link>
      </Card>
    </Layout>
  );
}
