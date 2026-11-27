'use client';

import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { friendly } from '@/lib/errors';

// Pop-up message. Use:  const toast = useToast();  toast('Saved');  toast.error(err)
const Ctx = createContext(null);

export function ToastProvider({ children }) {
  const [t, setT] = useState(null);
  const timer = useRef(null);
  const show = useCallback((msg, kind = 'ok') => {
    clearTimeout(timer.current);
    setT({ msg: kind === 'error' ? friendly(msg) : msg, kind, id: Date.now() });
    timer.current = setTimeout(() => setT(null), kind === 'error' ? 5000 : 2600);
  }, []);
  const api = useRef(null);
  api.current = Object.assign((m) => show(m, 'ok'), { error: (m) => show(m, 'error') });
  return (
    <Ctx.Provider value={api.current}>
      {children}
      {t && (
        <div className="fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none"
             style={{ bottom: 'calc(env(safe-area-inset-bottom) + 96px)' }} role="status" aria-live="polite">
          <div key={t.id} className={`${t.kind === 'error' ? 'bg-rose shake' : 'bg-ink pop'} text-white text-sm font-medium rounded-xl px-4 py-3 max-w-md shadow-lg normal-case`}>
            {t.msg}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx) || Object.assign(() => {}, { error: () => {} });
}
