import { Component, inject, effect, untracked, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from './file-browser.store';
import { FileVersionsComponent } from '../file-versions/file-versions.component';
import { FileToolbarComponent } from './file-toolbar/file-toolbar.component';
import { BulkBarComponent } from './bulk-bar/bulk-bar.component';
import { FileListComponent } from './file-list/file-list.component';
import { TrashListComponent } from './trash-list/trash-list.component';
import { ConflictDialogComponent } from './conflict-dialog/conflict-dialog.component';
import { ImagePreviewComponent } from './image-preview/image-preview.component';
import { TextEditorComponent } from './text-editor/text-editor.component';
import { DiffViewerComponent } from './diff-viewer/diff-viewer.component';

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
    TextEditorComponent,
    DiffViewerComponent,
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
      untracked(() => this.store.load());
    });
  }

  onDiffRequested(event: { versionA: number; versionB: number }) {
    const fileName = this.store.versionsFor();
    const fileId = this.store.versionsId();
    if (!fileName || !fileId) return;

    const ext = fileName.slice(fileName.lastIndexOf('.')) || '';
    this.store.openDiff(fileId, fileName, ext, event.versionA, event.versionB);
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
