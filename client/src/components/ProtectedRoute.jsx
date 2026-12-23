import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-md p-6 space-y-3">
        <div className="h-10 w-40 animate-pulse rounded-xl bg-[var(--ss-surface)]" />
        <div className="h-28 w-full animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
