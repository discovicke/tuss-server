import { Component, inject, effect, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from './file-browser.store';
import { FileVersionsComponent } from '../file-versions/file-versions.component';
import { FileToolbarComponent } from './file-toolbar/file-toolbar.component';
import { BulkBarComponent } from './bulk-bar/bulk-bar.component';
import { FileListComponent } from './file-list/file-list.component';
import { TrashListComponent } from './trash-list/trash-list.component';
import { ConflictDialogComponent } from './conflict-dialog/conflict-dialog.component';
import { ImagePreviewComponent } from './image-preview/image-preview.component';

@Component({
  selector: 'app-file-browser',
  standalone: true,
  providers: [FileBrowserStore],
  imports: [
    CommonModule,
    FileVersionsComponent,
    FileToolbarComponent,
    BulkBarComponent,
    FileListComponent,
    TrashListComponent,
    ConflictDialogComponent,
    ImagePreviewComponent,
  ],
  templateUrl: './file-browser.component.html',
  styleUrl: './file-browser.component.scss',
})
export class FileBrowserComponent {
  store = inject(FileBrowserStore);

  constructor() {
    effect(() => {
      this.store.nav.currentPath();
      this.store.nav.isTrash();
      this.store.load();
    });
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent) {
    const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (isInput) return;

    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'x') {
        e.preventDefault();
        this.store.cutSelected();
      } else if (e.key === 'v') {
        e.preventDefault();
        this.store.paste();
      }
    }
    if (e.key === 'Delete') {
      this.store.bulkDelete();
    }
  }
}
