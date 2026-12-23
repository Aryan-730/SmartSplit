import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Input, Button, Alert } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="Forgot Password" subtitle="SmartSplit">
      <Card className="space-y-4">
        <h1 className="text-lg font-bold">Reset your password</h1>
        <p className="text-xs text-[var(--ss-muted)]">
          Enter your email and we will send you a password reset link.
        </p>
        {error && <Alert type="error">{error}</Alert>}
        {message && <Alert type="success">{message}</Alert>}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send reset link'}
          </Button>
        </form>
        <p className="text-center text-xs">
          <Link to="/login" className="font-semibold text-[var(--ss-primary)]">
            Back to Log in
          </Link>
        </p>
      </Card>
    </Layout>
  );
}
