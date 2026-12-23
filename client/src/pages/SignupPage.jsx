import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout.jsx';
import { Card, Input, Button, Alert } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup(form);
      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout title="SmartSplit" subtitle="Create your account">
      <Card className="space-y-4">
        <div>
          <h1 className="text-xl font-bold">Sign up</h1>
          <p className="text-xs text-[var(--ss-muted)] mt-0.5">
            You can add your UPI ID right after signing up.
          </p>
        </div>

        {error && <Alert type="error">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Full name"
            required
            placeholder="Aryan Kedar"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
          />
          <Input
            label="Username (unique)"
            required
            placeholder="aryan.k"
            value={form.username}
            onChange={(e) => update('username', e.target.value)}
          />
          <Input
            label="Email"
            type="email"
            required
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
          />
          <Input
            label="Password (min 8 characters)"
            type="password"
            required
            minLength={8}
            placeholder="Create a strong password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
          />
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="text-center text-xs text-[var(--ss-muted)]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[var(--ss-primary)]">
            Log in
          </Link>
        </p>
      </Card>
    </Layout>
  );
}
