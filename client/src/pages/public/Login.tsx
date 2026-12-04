import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { ROLE_HOME, useAuth } from '../../lib/auth';
import { ErrorBox, Field } from '../../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={ROLE_HOME[user.user_role]} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from.startsWith(ROLE_HOME[u.user_role]) ? from : ROLE_HOME[u.user_role], { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-mbg-gradient px-4 py-16">
      <div className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-lift">
        <h1 className="text-2xl font-extrabold text-navy">Masuk ke NutriTrack</h1>
        <p className="mt-1 text-sm text-slate-500">Gunakan email dan password akun yang diberikan Admin.</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Email">
            <input className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <ErrorBox message={error} />
          <button className="btn-primary w-full py-3" disabled={busy}>
            <LogIn className="h-4 w-4" /> {busy ? 'Memeriksa…' : 'Masuk'}
          </button>
        </form>
      </div>
    </section>
  );
}
