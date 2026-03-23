import { Component, inject, signal, computed } from '@angular/core';
import { ToastService, Toast } from '../toast/toast.service';
import {
  BellIconComponent, CheckCircleIconComponent, CrossCircleIconComponent,
  InfoCircleIconComponent, TrashIconComponent,
} from '../icons/icons';

@Component({
  selector: 'app-notification-center',
  imports: [
    BellIconComponent, CheckCircleIconComponent, CrossCircleIconComponent,
    InfoCircleIconComponent, TrashIconComponent,
  ],
  templateUrl: './notification-center.component.html',
  styleUrl: './notification-center.component.scss',
})
export class NotificationCenterComponent {
  toastService = inject(ToastService);

  open = signal(false);
  filter = signal<'all' | 'success' | 'error' | 'info'>('all');
  lastSeenCount = signal(0);

  tabs = [
    { label: 'Alla', value: 'all' as const },
    { label: 'Lyckade', value: 'success' as const },
    { label: 'Fel', value: 'error' as const },
    { label: 'Info', value: 'info' as const },
  ];

  unreadCount = computed(() =>
    this.toastService.notifications().length - this.lastSeenCount()
  );

  filtered = computed(() => {
    const f = this.filter();
    const all = this.toastService.notifications();
    return f === 'all' ? all : all.filter(n => n.type === f);
  });

  toggle() {
    const willOpen = !this.open();
    this.open.set(willOpen);
    if (willOpen) {
      this.lastSeenCount.set(this.toastService.notifications().length);
    }
  }

  close() {
    this.open.set(false);
  }

  formatTime(d: Date): string {
    return d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

