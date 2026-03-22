import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  /** Synlig state som ConfirmDialogComponent lyssnar på */
  readonly options = signal<ConfirmOptions | null>(null);

  private resolver: ((value: boolean) => void) | null = null;

  /**
   * Visar en bekräftelsedialog och returnerar ett Promise<boolean>.
   * Användning: `if (await this.confirm.show({ title: '...', message: '...' })) { ... }`
   */
  show(opts: ConfirmOptions): Promise<boolean> {
    this.options.set(opts);
    return new Promise<boolean>(resolve => {
      this.resolver = resolve;
    });
  }

  /** Anropas av dialogkomponenten */
  resolve(result: boolean) {
    this.options.set(null);
    this.resolver?.(result);
    this.resolver = null;
  }
}

