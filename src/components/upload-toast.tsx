'use client';

import { useEffect, useCallback } from 'react';

export interface Toast {
  id: string;
  message: string;
  type: 'warning' | 'error' | 'undo' | 'success';
  onUndo?: () => void;
}

interface UploadToastProps {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}

export default function UploadToast({ toasts, onDismiss }: UploadToastProps) {
  return (
    <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const dismiss = useCallback(() => onDismiss(toast.id), [onDismiss, toast.id]);

  useEffect(() => {
    const timeout = toast.type === 'undo' ? 3000 : toast.type === 'success' ? 1500 : 5000;
    const timer = setTimeout(dismiss, timeout);
    return () => clearTimeout(timer);
  }, [dismiss, toast.type]);

  if (toast.type === 'undo') {
    return (
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg shadow-lg border bg-white border-gray-200 text-brand-gray text-sm animate-[step-enter_0.25s_ease-out]">
        <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
        <span className="flex-1 text-xs">{toast.message}</span>
        {toast.onUndo && (
          <button
            onClick={() => { toast.onUndo!(); dismiss(); }}
            className="text-xs font-medium text-brand hover:text-brand/80 transition-colors underline"
          >
            Undo
          </button>
        )}
        <button
          onClick={dismiss}
          className="shrink-0 p-0.5 rounded transition-colors hover:bg-gray-100 text-gray-400 hover:text-gray-600"
          aria-label="Dismiss notification"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    );
  }

  if (toast.type === 'success') {
    return (
      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg shadow-lg border bg-emerald-50 border-emerald-200 text-emerald-700 text-sm animate-[step-enter_0.25s_ease-out]">
        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
        <span className="flex-1 text-xs">{toast.message}</span>
      </div>
    );
  }

  const isWarning = toast.type === 'warning';

  return (
    <div
      className={`flex items-start gap-2.5 px-3.5 py-3 rounded-lg shadow-lg border text-sm animate-[step-enter_0.25s_ease-out] ${
        isWarning
          ? 'bg-amber-50 border-amber-200 text-amber-800'
          : 'bg-red-50 border-red-200 text-red-800'
      }`}
    >
      <svg
        className={`w-4 h-4 mt-0.5 shrink-0 ${isWarning ? 'text-amber-500' : 'text-red-500'}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
        />
      </svg>
      <span className="flex-1 text-xs leading-relaxed">{toast.message}</span>
      <button
        onClick={dismiss}
        className={`shrink-0 p-0.5 rounded transition-colors ${
          isWarning ? 'hover:bg-amber-200/60 text-amber-400 hover:text-amber-600' : 'hover:bg-red-200/60 text-red-400 hover:text-red-600'
        }`}
        aria-label="Dismiss notification"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
