'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Zap } from 'lucide-react';
import { apiJson } from '@/lib/client-types';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await apiJson<{ user: { name: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password, rememberMe }),
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push('/');
    router.refresh();
  };

  return (
    <main className="flex min-h-screen w-full items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Brand / Operating System Overview */}
        <section className="glass-panel flex flex-col justify-between p-7 sm:p-9 lg:col-span-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 via-red-600 to-blue-700 text-white shadow-lg shadow-rose-600/30">
                <Zap className="h-5 w-5" strokeWidth={2.4} />
              </div>
              <div>
                <div className="text-base font-black tracking-tight text-slate-900">TMPSolves</div>
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-rose-600">
                  Command Centre
                </div>
              </div>
            </div>

            <h1 className="mt-8 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">
              One internal OS for outreach, delivery & podcasts.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              Built for Mradul Parmar and team to keep <strong>TMPSolves</strong>,{' '}
              <strong>The Mradul Parmar Show</strong>, <strong>Tank To Table</strong>, and{' '}
              <strong>25th Hour</strong> strictly separated across pipelines while sharing one
              verified contact graph.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
              <div className="glass-card p-3.5">
                <div className="font-extrabold text-rose-700">Approval-First Outreach</div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Zero sends without approval. DNC & proof verification enforced server-side.
                </p>
              </div>
              <div className="glass-card p-3.5">
                <div className="font-extrabold text-blue-700">Proof-Backed Tasks</div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Done requires proof (or Admin Override). Blocked requires unblocker.
                </p>
              </div>
              <div className="glass-card p-3.5">
                <div className="font-extrabold text-emerald-700">Role-Based Access</div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Each email opens its assigned role dashboard with server-side redaction.
                </p>
              </div>
              <div className="glass-card p-3.5">
                <div className="font-extrabold text-violet-700">Supabase Connected</div>
                <p className="mt-1 text-[11px] text-slate-600">
                  Durable PostgreSQL storage with Row Level Security & audit logging.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-400/20 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-900">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              PRIVATE WORKSPACE
            </span>
            <span>Authorized team members only • Timezone: Asia/Kolkata (IST)</span>
          </div>
        </section>

        {/* Right Clean Login Form (No listed names or shared passwords) */}
        <section className="glass-modal flex flex-col justify-center rounded-3xl p-7 sm:p-9 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-slate-900">Sign in to your account</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Enter your assigned email and password to open your role dashboard.
              </p>
            </div>
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error ? (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2.5 text-xs font-bold text-rose-900">
                {error}
              </div>
            ) : null}

            <div>
              <label htmlFor="email" className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                Work Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="glass-input w-full py-2.5 pl-10 pr-4 text-sm font-medium"
                  placeholder="you@company.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="glass-input w-full py-2.5 pl-10 pr-10 text-sm font-medium"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 accent-rose-600"
                />
                Keep me signed in (7 days)
              </label>
              <span className="text-[11px] font-semibold text-slate-500">Encrypted Session</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold tracking-wide"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                'Sign In →'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] font-medium text-slate-500">
            Need access or a password reset? Contact your workspace Admin.
          </p>
        </section>
      </div>
    </main>
  );
}
