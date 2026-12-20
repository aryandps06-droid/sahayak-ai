import { useState } from 'react';
import { LogOut, ShieldCheck, User, X } from 'lucide-react';
import { useAppContext } from '../../contexts/AppContext';
import { api, setStoredToken } from '../../services/api';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { t, user, setUser, logout, language, refreshSaved } = useAppContext();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ name, email, password, preferred_language: language })
          : await api.login({ email, password });
      setStoredToken(res.token);
      setUser(res.user);
      await refreshSaved();
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.nav.profile}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/14 bg-[#161615] p-6 text-[#F4EFE6] shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full border border-[#D9603A]/40 bg-[#D9603A]/15 text-[#FFD0B8]">
              <User className="h-4 w-4" />
            </span>
            <h2
              style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
              className="text-xl font-semibold text-[#F4EFE6]"
            >
              {t.nav.profile}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-[#A8A08A] hover:bg-white/8 hover:text-[#F4EFE6]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 rounded-xl border border-white/12 bg-[#1C1C1B] p-4">
            <div className="text-base font-semibold text-[#F4EFE6]">{user.name}</div>
            <div className="text-sm text-[#C9C3B8]">{user.email}</div>
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/16 px-4 py-2 font-mono text-xs font-medium text-[#F4EFE6] hover:border-[#F4EFE6]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.profile.signOut}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 rounded-xl border border-[#A8A08A]/25 bg-[#1C1C1B] p-3.5 text-xs leading-relaxed text-[#F4EFE6]">
              <div className="font-mono font-medium text-[#FFD0B8]">{t.profile.guestTitle}</div>
              <p className="mt-1 text-[#C9C3B8]">{t.profile.guestBody}</p>
            </div>

            <div className="mt-5 flex gap-2 border-b border-white/10 pb-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-medium ${
                  mode === 'login'
                    ? 'bg-[#D9603A] text-[#0E0B0A]'
                    : 'text-[#C9C3B8] hover:bg-white/6'
                }`}
              >
                {t.profile.signIn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-medium ${
                  mode === 'register'
                    ? 'bg-[#D9603A] text-[#0E0B0A]'
                    : 'text-[#C9C3B8] hover:bg-white/6'
                }`}
              >
                {t.profile.register}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                    {t.profile.name}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                  {t.profile.email}
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-xs font-medium text-[#A8A08A]">
                  {t.profile.password}
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/14 bg-[#111110] px-3 py-2 text-sm text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-lg border border-[#D9603A]/40 bg-[#D9603A]/15 px-3 py-2 text-xs text-[#FFD0B8]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#D9603A] px-4 py-2.5 font-mono text-xs font-medium text-[#0E0B0A] transition-colors hover:bg-[#FFD0B8] disabled:opacity-60"
              >
                {submitting
                  ? t.common.loading
                  : mode === 'login'
                    ? t.profile.signIn
                    : t.profile.register}
              </button>
            </form>
          </>
        )}

        <div className="mt-5 border-t border-white/10 pt-4">
          <div className="flex items-center gap-1.5 font-mono text-xs font-medium text-[#F4EFE6]">
            <ShieldCheck className="h-4 w-4 text-[#D9603A]" />
            {t.profile.privacyTitle}
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-[#C9C3B8]">
            {t.profile.privacyPoints.map((pt, idx) => (
              <li key={idx}>• {pt}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
