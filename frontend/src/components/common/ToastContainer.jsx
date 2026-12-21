import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import './ToastContainer.css';

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info
};

export default function ToastContainer({ toasts = [], onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="nf-toast-stack" role="region" aria-label="Notifications">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.variant] || Info;
        return (
          <div
            key={toast.id}
            className={`nf-toast nf-toast--${toast.variant || 'info'}`}
            role="status"
          >
            <Icon size={16} className="nf-toast__icon" />
            <div className="nf-toast__body">
              {toast.title && <div className="nf-toast__title">{toast.title}</div>}
              <div className="nf-toast__msg">{toast.message}</div>
            </div>
            <button
              type="button"
              className="nf-toast__close"
              onClick={() => onDismiss?.(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
