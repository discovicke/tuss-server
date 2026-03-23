import { Component, inject, input, output, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FileVersion } from '../../core/models/file.model';
import { ApiService } from '../../core/services/api.service';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';
import {
  CrossIconComponent, DownloadIconComponent, ResetIconComponent, EyeIconComponent,
} from '../../shared/icons/icons';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-file-versions',
  imports: [
    FileSizePipe,
    CrossIconComponent, DownloadIconComponent, ResetIconComponent, EyeIconComponent,
  ],
  templateUrl: './file-versions.component.html',
  styleUrl: './file-versions.component.scss',
})
export class FileVersionsComponent {
  private api = inject(ApiService);
  private destroyRef = inject(DestroyRef);
  private toast = inject(ToastService);

  fileName = input.required<string>();
  fileId = input<number | null>(null);
  versions = input.required<FileVersion[]>();
  closed = output<void>();
  restored = output<void>();
  diffRequested = output<{ versionA: number; versionB: number }>();

  restoring = signal(false);

  downloadUrl(version: number): string {
    if (this.fileId()) {
      return `/api/versions/${this.fileId()}/${version}`;
    }
    const encoded = this.fileName().split('/').map(encodeURIComponent).join('/');
    return `/api/files/${encoded}/versions/${version}`;
  }

  restore(version: number) {
    this.restoring.set(true);

    this.api.restoreVersion(this.fileName(), version).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        this.toast.show(`Återställd till v${version}`, 'success');
        this.restoring.set(false);
        this.restored.emit();
      },
      error: (e) => {
        this.toast.show(`Fel: ${e.status}`, 'error');
        this.restoring.set(false);
      },
    });
  }

  compare(version: number) {
    const current = this.versions().find(v => v.isCurrent);
    if (!current) return;
    this.diffRequested.emit({ versionA: version, versionB: current.version });
  }
}
