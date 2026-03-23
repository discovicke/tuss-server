import { Component, inject, effect, untracked } from '@angular/core';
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
  providers: [FileBrowserStore],
  imports: [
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
  host: {
    '(window:keydown)': 'onKeyDown($event)',
  },
})
export class FileBrowserComponent {
  store = inject(FileBrowserStore);

  constructor() {
    // Reload data when path, trash, or favorites state changes
    effect(() => {
      this.store.nav.currentPath();
      this.store.nav.isTrash();
      this.store.nav.isFavorites();
      untracked(() => this.store.load());
    });

    // Auto-close versions panel when navigating away from the file's folder
    effect(() => {
      const path = this.store.nav.currentPath();
      const isTrash = this.store.nav.isTrash();
      const isFavorites = this.store.nav.isFavorites();
      untracked(() => {
        const versionsFile = this.store.versionsFor();
        if (!versionsFile) return;

        if (isTrash || isFavorites) { this.store.closeVersions(); return; }

        const fileFolder = versionsFile.includes('/')
          ? versionsFile.substring(0, versionsFile.lastIndexOf('/'))
          : '';
        if (fileFolder !== path) {
          this.store.closeVersions();
        }
      });
    });

    // Handle pendingFileOpen from sidebar/dashboard/search
    effect(() => {
      const pending = this.store.nav.pendingFileOpen();
      if (!pending) return;
      untracked(() => {
        this.store.nav.pendingFileOpen.set(null);
        this.store.onFileNameClick(pending, new MouseEvent('click'));
      });
    });
  }

  onDiffRequested(event: { versionA: number; versionB: number }) {
    const fileName = this.store.versionsFor();
    const fileId = this.store.versionsId();
    if (!fileName || !fileId) return;

    const ext = fileName.slice(fileName.lastIndexOf('.')) || '';
    this.store.openDiff(fileId, fileName, ext, event.versionA, event.versionB);
  }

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
