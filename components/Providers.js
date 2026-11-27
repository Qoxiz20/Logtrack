'use client';

import { ToastProvider } from '@/components/Toast';
import AuthGate from '@/components/AuthGate';

// Everything every page needs: pop-up messages + "logged in? allowed to use Wheels?" check.
export default function Providers({ children }) {
  return (
    <ToastProvider>
      <AuthGate>{children}</AuthGate>
    </ToastProvider>
  );
}
