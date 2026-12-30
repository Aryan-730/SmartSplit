import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Input, Button, Alert } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: { token, password },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err.message || 'This reset link is invalid, expired, or has already been used.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Reset Password" subtitle="SmartSplit">
      <Card className="space-y-4">
        <h1 className="text-lg font-bold">Choose a new password</h1>
        {!token && (
          <Alert type="warning">
            Missing reset token in URL. Please request a new password reset link.
          </Alert>
        )}
        {error && <Alert type="error">{error}</Alert>}
        {message && <Alert type="success">{message}</Alert>}

        {(error || !token) && !message && (
          <Link to="/forgot-password" className="block">
            <Button variant="secondary" className="w-full">
              Request a new reset link
            </Button>
          </Link>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="New password (min 8 characters)"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={submitting || !token}>
            {submitting ? 'Updating...' : 'Update password'}
          </Button>
        </form>
        <p className="text-center text-xs">
          <Link to="/login" className="font-semibold text-[var(--ss-primary)]">
            Go to Log in
          </Link>
        </p>
      </Card>
    </Layout>
  );
}
