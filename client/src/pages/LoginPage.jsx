import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Input, Button, Alert } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="SmartSplit" subtitle="Log in to manage your rooms">
      <Card className="space-y-4">
        <div>
          <h1 className="text-xl font-bold">Welcome back</h1>
          <p className="text-xs text-[var(--ss-muted)] mt-0.5">
            Enter your email and password to continue.
          </p>
        </div>

        {error && <Alert type="error">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log in'}
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/forgot-password" className="font-semibold text-[var(--ss-primary)]">
            Forgot password?
          </Link>
          <Link to="/signup" className="font-semibold text-[var(--ss-primary)]">
            Create account
          </Link>
        </div>
      </Card>
    </Layout>
  );
}
