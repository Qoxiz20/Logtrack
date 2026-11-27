'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { phoneToLoginId } from '@/lib/access';
import { Icon } from '@/components/Icons';
import { Button, Field, Highlight, inputCls } from '@/components/ui';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    // Must be set BEFORE signInWithPassword so the session gets stored in the right place
    window.localStorage.setItem('logtrack-remember', remember ? 'true' : 'false');
    // People type their phone number; it's turned into their hidden login ID.
    const { error } = await supabase.auth.signInWithPassword({ email: phoneToLoginId(phone), password });
    setLoading(false);
    if (error) {
      setError('Wrong phone number or password. Please try again.');
    } else {
      router.push('/dashboard');
    }
  }

  return (
    <div className="min-h-dvh bg-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Icon name="truck" className="w-12 h-12 mx-auto" patch="fill-gold-patch" />
          <h1 className="text-[26px] font-bold mt-2">LHG Wheels</h1>
          <p className="text-muted text-sm mt-1">Dispatch logging</p>
        </div>

        <form onSubmit={handleLogin} className="bg-white border border-line rounded-2xl p-5 space-y-4">
          <Field label="Phone number">
            <input type="tel" inputMode="tel" autoComplete="username" required value={phone}
              onChange={(e) => setPhone(e.target.value)} className={inputCls} placeholder="012-345 6789" />
          </Field>
          <Field label="Password">
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
              className={inputCls} placeholder="••••••••" autoComplete="current-password" />
          </Field>

          <label className="flex items-center gap-2 text-sm text-muted min-h-[44px]">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember me on this device
          </label>

          {error && <Highlight tone="rose">{error}</Highlight>}

          <Button type="submit" full busy={loading} busyLabel="Signing in…">Sign in</Button>
        </form>

        <p className="text-muted text-xs text-center mt-4 normal-case">
          Accounts are created by Admin. Use the same phone number and password as LHG Journey.
        </p>
      </div>
    </div>
  );
}
