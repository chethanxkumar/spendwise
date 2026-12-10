import React, { useState } from 'react';
import { supabase, supabaseConfigError } from '../lib/supabase';

export default function AuthPage() {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(supabaseConfigError);
  const [message, setMessage] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setError(''); setMessage('');
    const result = mode === 'signup'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setError(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Check your email to confirm your account, then sign in.');
    setBusy(false);
  };

  return <main className="auth-page"><form className="panel auth-card" onSubmit={submit}>
    <span className="eyebrow">SpendWise</span><h1>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
    <p>{mode === 'signin' ? 'Sign in to view your transactions.' : 'Sign up with your email and a password.'}</p>
    <label className="field"><span>Email</span><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    <label className="field"><span>Password</span><input type="password" minLength="6" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    {error && <p className="auth-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    <button className="button button-primary auth-submit" disabled={busy || !supabase}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Sign Up'}</button>
    <button className="text-button auth-switch" type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage(''); }}>{mode === 'signin' ? 'Need an account? Sign up' : 'Already registered? Sign in'}</button>
  </form></main>;
}
