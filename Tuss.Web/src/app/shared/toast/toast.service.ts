import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
  timestamp: Date;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;

  /** Active toasts (auto-dismissed) */
  readonly toasts = signal<Toast[]>([]);

  /** All past notifications (session-persistent) */
  readonly notifications = signal<Toast[]>([]);

  show(message: string, type: ToastType = 'info') {
    const toast: Toast = { id: this.nextId++, message, type, timestamp: new Date() };

    this.toasts.update(list => [...list, toast]);
    this.notifications.update(list => [toast, ...list]);

    const duration = type === 'error' ? 6000 : 4000;
    setTimeout(() => this.dismiss(toast.id), duration);
  }

  dismiss(id: number) {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  clearNotifications() {
    this.notifications.set([]);
  }
}

