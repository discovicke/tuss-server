import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/services/api.service';
import { NavigationService } from '../../core/services/navigation.service';
import { ConfirmService } from '../../shared/confirm-dialog/confirm.service';
import { ToastService } from '../../shared/toast/toast.service';
import { StoredFile, FileVersion, DeletedFile } from '../../core/models/file.model';
import { isTextFile } from '../../shared/codemirror/language-map';

export interface ConflictInfo {
  existing: StoredFile;
  newFile: File;
  targetPath: string;
}

const IMAGE_EXTS  = new Set(['.jpg','.jpeg','.png','.gif','.webp','.svg','.avif','.bmp']);
const VIDEO_EXTS  = new Set(['.mp4','.webm','.mov','.avi','.mkv']);
const CODE_EXTS   = new Set(['.ts','.js','.cs','.html','.css','.scss','.json','.xml','.yaml','.yml','.py','.go','.rs','.java','.cpp','.c','.h','.sh']);
const TEXT_EXTS   = new Set(['.txt','.log','.csv','.env','.ini','.cfg','.md']);
const ARCHIVE_EXTS= new Set(['.zip','.tar','.gz','.rar','.7z','.bz2']);

export type IconType = 'image'|'video'|'code'|'text'|'archive'|'file';

/**
 * Centraliserad state + logik för filutforskaren.
 * Provideas på komponent-nivå (ej root) så att varje instans får sin egen store.
 */
@Injectable()
export class FileBrowserStore {
  private api = inject(ApiService);
  private confirmService = inject(ConfirmService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  nav = inject(NavigationService);

  // ── State ────────────────────────────────────────────────────────────────
  loading = signal(false);
  versionsFor = signal<string | null>(null);
  versionsId = signal<number | null>(null);
  currentVersions = signal<FileVersion[]>([]);
  trashEntries = signal<DeletedFile[]>([]);

  uploadConflict = signal<ConflictInfo | null>(null);

  isCreatingFolder = signal(false);
  isCreatingFile = signal(false);
  newFolderName = signal('');
  newFileName = signal('');
  showNewMenu = signal(false);
  showMoveMenu = signal(false);

  isDragOver = signal(false);
  draggedEntry = signal<StoredFile | null>(null);
  dropTarget = signal<string | null>(null);

  selectedPaths = signal<Set<string>>(new Set());
  clipboard = signal<{ paths: string[], mode: 'cut' | 'copy' | null }>({ paths: [], mode: null });

  previewUrl = signal<string | null>(null);
  previewName = signal('');

  // ── Text editor state ───────────────────────────────────────────────────
  editorFile = signal<StoredFile | null>(null);

  // ── Diff viewer state ───────────────────────────────────────────────────
  diffInfo = signal<{ fileId: number; fileName: string; extension: string; versionA: number; versionB: number } | null>(null);

  // ── Data loading ─────────────────────────────────────────────────────────
  load() {
    this.loading.set(true);

    if (this.nav.isTrash()) {
      this.api.getTrash().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (items) => {
          this.trashEntries.set(items);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
      return;
    }

    this.api.getFiles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (map) => {
        const flat: StoredFile[] = [];
        this.flattenEntries(map, '', flat);
        this.nav.allEntries.set(flat);
        this.selectedPaths.update(s => { s.clear(); return s; });
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private flattenEntries(map: Record<string, any>, prefix: string, out: StoredFile[]) {
    for (const [key, meta] of Object.entries(map)) {
      const fullName = prefix ? `${prefix}/${key}` : key;
      out.push({
        id: meta.id,
        name: fullName, created: meta.created, changed: meta.changed,
        file: meta.file, bytes: meta.bytes, extension: meta.extension,
        isFavorite: meta.isFavorite ?? false,
      });
      if (!meta.file && meta.content) {
        this.flattenEntries(meta.content, fullName, out);
      }
    }
  }

  // ── Selection ────────────────────────────────────────────────────────────
  toggleSelect(entry: StoredFile, event: Event) {
    event.stopPropagation();
    this.selectedPaths.update(set => {
      if (set.has(entry.name)) set.delete(entry.name);
      else set.add(entry.name);
      return new Set(set);
    });
  }

  toggleSelectAll() {
    const current = this.nav.currentEntries();
    this.selectedPaths.update(set => {
      const allSelected = current.every(e => set.has(e.name));
      if (allSelected) {
        current.forEach(e => set.delete(e.name));
      } else {
        current.forEach(e => set.add(e.name));
      }
      return new Set(set);
    });
  }

  isAllSelected(): boolean {
    const current = this.nav.currentEntries();
    return current.length > 0 && current.every(e => this.selectedPaths().has(e.name));
  }

  // ── Bulk Actions ─────────────────────────────────────────────────────────
  async bulkDelete() {
    const paths = Array.from(this.selectedPaths());
    if (!paths.length) return;

    const ok = await this.confirmService.show({
      title: 'Ta bort markerade',
      message: `Är du säker på att du vill ta bort ${paths.length} markerade objekt?`,
      confirmText: 'Ta bort',
      danger: true,
    });
    if (!ok) return;

    this.loading.set(true);
    this.api.bulkDelete(paths).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`${paths.length} objekt borttagna`, 'success');
        this.load();
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(`Fel: ${e.status}`, 'error');
      },
    });
  }

  cutSelected() {
    const paths = Array.from(this.selectedPaths());
    if (!paths.length) return;
    this.clipboard.set({ paths, mode: 'cut' });
    this.selectedPaths.update(s => { s.clear(); return s; });
    this.toast.show(`${paths.length} objekt klippta`, 'success');
  }

  cutEntry(entry: StoredFile) {
    this.clipboard.set({ paths: [entry.name], mode: 'cut' });
    this.toast.show(`"${this.nav.shortName(entry.name)}" klippt`, 'success');
  }

  paste() {
    const cb = this.clipboard();
    if (!cb.paths.length || !cb.mode) return;

    const target = this.nav.currentPath();
    this.loading.set(true);

    if (cb.mode === 'cut') {
      this.api.bulkMove(cb.paths, target).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.toast.show(`${cb.paths.length} objekt klistrades in`, 'success');
          this.clipboard.set({ paths: [], mode: null });
          this.load();
        },
        error: (e) => {
          this.loading.set(false);
          this.toast.show(`Fel: ${e.status}`, 'error');
        },
      });
    }
  }

  moveSelectedTo(targetPath: string) {
    const paths = Array.from(this.selectedPaths());
    if (!paths.length) return;

    this.loading.set(true);
    this.api.bulkMove(paths, targetPath).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`${paths.length} objekt flyttades till ${targetPath || 'Roten'}`, 'success');
        this.selectedPaths.update(s => { s.clear(); return s; });
        this.showMoveMenu.set(false);
        this.load();
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(`Fel: ${e.status}`, 'error');
      },
    });
  }

  // ── Icon helper ──────────────────────────────────────────────────────────
  iconType(entry: StoredFile): IconType {
    if (!entry.file) return 'file';
    const ext = (entry.extension ?? '').toLowerCase();
    if (IMAGE_EXTS.has(ext))   return 'image';
    if (VIDEO_EXTS.has(ext))   return 'video';
    if (CODE_EXTS.has(ext))    return 'code';
    if (TEXT_EXTS.has(ext))    return 'text';
    if (ARCHIVE_EXTS.has(ext)) return 'archive';
    return 'file';
  }

  isImage(entry: StoredFile): boolean {
    return IMAGE_EXTS.has((entry.extension ?? '').toLowerCase());
  }

  isText(entry: StoredFile): boolean {
    return isTextFile(entry.extension ?? '');
  }

  isClickable(entry: StoredFile): boolean {
    return this.isImage(entry) || this.isText(entry);
  }

  // ── Navigation helpers ───────────────────────────────────────────────────
  navigateToFolder(entry: StoredFile) { this.nav.navigateTo(entry.name); }

  downloadUrl(name: string): string {
    return `/api/files/${name.split('/').map(encodeURIComponent).join('/')}`;
  }

  // ── Favoriter ────────────────────────────────────────────────────────────
  toggleFavorite(entry: StoredFile) {
    this.api.toggleFavorite(entry.name).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        const wasFav = entry.isFavorite;
        this.toast.show(
          wasFav ? `"${this.nav.shortName(entry.name)}" borttagen från favoriter` : `"${this.nav.shortName(entry.name)}" tillagd som favorit`,
          'success'
        );
        this.load();
      },
      error: (e) => this.toast.show(`Fel: ${e.status}`, 'error'),
    });
  }

  // ── Preview ──────────────────────────────────────────────────────────────
  openPreview(entry: StoredFile) {
    this.previewUrl.set(this.downloadUrl(entry.name));
    this.previewName.set(this.nav.shortName(entry.name));
  }

  onFileNameClick(entry: StoredFile, event: MouseEvent) {
    if (!entry.file) return;
    event.stopPropagation();

    if (this.isImage(entry)) {
      this.openPreview(entry);
    } else if (this.isText(entry)) {
      this.openEditor(entry);
    }
  }

  closePreview() {
    this.previewUrl.set(null);
    this.previewName.set('');
  }

  // ── Text editor ──────────────────────────────────────────────────────────
  openEditor(entry: StoredFile) {
    this.editorFile.set(entry);
  }

  closeEditor() {
    this.editorFile.set(null);
  }

  onEditorSaved() {
    this.load();
  }

  // ── Diff viewer ──────────────────────────────────────────────────────────
  openDiff(fileId: number, fileName: string, extension: string, versionA: number, versionB: number) {
    this.diffInfo.set({ fileId, fileName, extension, versionA, versionB });
  }

  closeDiff() {
    this.diffInfo.set(null);
  }

  // ── Drag & drop ──────────────────────────────────────────────────────────
  onDragStart(entry: StoredFile, e: DragEvent) {
    this.draggedEntry.set(entry);
    e.dataTransfer?.setData('application/x-tuss-entry', entry.name);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  onDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver.set(true);
  }

  onDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver.set(false);
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.isDragOver.set(false);

    const sourcePath = e.dataTransfer?.getData('application/x-tuss-entry');
    const targetPath = this.nav.currentPath();

    if (sourcePath) {
      const parent = sourcePath.includes('/') ? sourcePath.substring(0, sourcePath.lastIndexOf('/')) : '';
      if (parent === targetPath) return;

      const shortName = sourcePath.split('/').pop()!;
      const newPath = targetPath ? `${targetPath}/${shortName}` : shortName;

      this.api.moveEntry(sourcePath, newPath).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => this.load(),
        error: (err) => this.toast.show(`Fel: ${err.status}`, 'error'),
      });
      return;
    }

    const files = e.dataTransfer?.files;
    if (!files?.length) return;

    const file = files[0];
    const prefix = targetPath ? targetPath + '/' : '';
    const fullPath = prefix + file.name;
    const existing = this.nav.allEntries().find(e => e.name === fullPath);

    if (existing && existing.file) {
      this.uploadConflict.set({ existing, newFile: file, targetPath });
    } else {
      this.loading.set(true);
      this.api.bulkUpload(targetPath, Array.from(files)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.toast.show(`${files.length} filer uppladdade`, 'success');
          this.load();
        },
        error: (err) => {
          this.loading.set(false);
          const msg = err.status === 409 ? 'En eller flera filer finns redan. Ladda upp dem en och en för att hantera konflikter.' : `Fel vid uppladdning: ${err.status}`;
          this.toast.show(msg, 'error');
        },
      });
    }
  }

  onDragOverRow(e: DragEvent, entry: StoredFile) {
    if (entry.file) return;
    e.preventDefault();
    e.stopPropagation();
    this.dropTarget.set(entry.name);
  }

  onDragLeaveRow(_e: DragEvent) {
    this.dropTarget.set(null);
  }

  onDropOnFolder(e: DragEvent, targetEntry: StoredFile) {
    if (targetEntry.file) return;
    e.preventDefault();
    e.stopPropagation();
    this.dropTarget.set(null);

    const sourcePath = e.dataTransfer?.getData('application/x-tuss-entry');

    if (sourcePath) {
      if (sourcePath === targetEntry.name) return;
      if (sourcePath.startsWith(targetEntry.name + '/')) return;

      const shortName = sourcePath.split('/').pop()!;
      const newPath = `${targetEntry.name}/${shortName}`;

      this.api.moveEntry(sourcePath, newPath).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => this.load(),
        error: (err) => this.toast.show(`Fel: ${err.status}`, 'error'),
      });
    } else {
      const files = e.dataTransfer?.files;
      if (!files?.length) return;

      const file = files[0];
      const fullPath = targetEntry.name + '/' + file.name;
      const existing = this.nav.allEntries().find(e => e.name === fullPath);

      if (existing && existing.file) {
        this.uploadConflict.set({ existing, newFile: file, targetPath: targetEntry.name });
      } else {
        this.loading.set(true);
        this.api.bulkUpload(targetEntry.name, Array.from(files)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.toast.show(`${files.length} filer uppladdade till ${targetEntry.name}`, 'success');
            this.load();
          },
          error: (err) => {
            this.loading.set(false);
            this.toast.show(`Fel: ${err.status}`, 'error');
          },
        });
      }
    }
  }

  // ── Trash Actions ────────────────────────────────────────────────────────
  restoreFromTrash(item: DeletedFile) {
    this.loading.set(true);
    this.api.restoreTrash(item.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`"${this.nav.shortName(item.name)}" återställd`, 'success');
        this.load();
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(`Fel vid återställning: ${e.status}`, 'error');
      },
    });
  }

  async hardDelete(item: DeletedFile) {
    const ok = await this.confirmService.show({
      title: 'Radera permanent',
      message: `Vill du verkligen radera "${this.nav.shortName(item.name)}" permanent? Detta kan inte ångras.`,
      confirmText: 'Radera permanent',
      danger: true,
    });
    if (!ok) return;
    this.loading.set(true);
    this.api.hardDeleteTrash(item.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`"${this.nav.shortName(item.name)}" permanent raderad`, 'success');
        this.load();
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(`Fel: ${e.status}`, 'error');
      },
    });
  }

  // ── Versions ─────────────────────────────────────────────────────────────
  showVersions(entry: StoredFile) {
    this.versionsFor.set(entry.name);
    this.versionsId.set(entry.id);
    this.currentVersions.set([]);
    this.api.getVersionsById(entry.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (v) => this.currentVersions.set(v) });
  }

  closeVersions() {
    this.versionsFor.set(null);
    this.versionsId.set(null);
    this.currentVersions.set([]);
  }

  onRestored() {
    this.load();
    if (this.versionsId()) {
      this.api.getVersionsById(this.versionsId()!).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: (v) => this.currentVersions.set(v) });
    }
  }

  // ── Conflict Resolve ─────────────────────────────────────────────────────
  handleConflictResolve(action: 'replace' | 'keep-both' | 'cancel') {
    const conflict = this.uploadConflict();
    if (!conflict) return;

    if (action === 'cancel') {
      this.uploadConflict.set(null);
      return;
    }

    this.loading.set(true);
    const { newFile, targetPath, existing } = conflict;

    if (action === 'replace') {
      newFile.arrayBuffer().then(buffer => {
        this.api.replaceFile(existing.name, new Blob([buffer])).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.toast.show(`"${newFile.name}" ersatt med ny version`, 'success');
            this.uploadConflict.set(null);
            this.load();
          },
          error: (e) => {
            this.loading.set(false);
            this.toast.show(`Fel vid ersättning: ${e.status}`, 'error');
          },
        });
      });
    } else if (action === 'keep-both') {
      const ext = (newFile.name.slice(newFile.name.lastIndexOf('.')) || '');
      const base = newFile.name.endsWith(ext) ? newFile.name.slice(0, -ext.length) : newFile.name;
      const newName = `${base} (Kopia)${ext}`;

      newFile.arrayBuffer().then(buffer => {
        const renamedBlob = new Blob([buffer]);
        const prefix = targetPath ? targetPath + '/' : '';
        this.api.uploadFile(prefix + newName, renamedBlob).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.toast.show(`"${newName}" uppladdad`, 'success');
            this.uploadConflict.set(null);
            this.load();
          },
          error: (e) => {
            this.loading.set(false);
            this.toast.show(`Fel vid uppladdning: ${e.status}`, 'error');
          },
        });
      });
    }
  }

  // ── New folder / Upload ──────────────────────────────────────────────────
  toggleNewMenu() {
    this.showNewMenu.update(v => !v);
  }

  startCreateFolder() {
    this.isCreatingFolder.set(true);
    this.newFolderName.set('');
    this.showNewMenu.set(false);
  }

  cancelCreateFolder() {
    this.isCreatingFolder.set(false);
    this.newFolderName.set('');
  }

  // ── New file ──────────────────────────────────────────────────────────────
  startCreateFile() {
    this.isCreatingFile.set(true);
    this.newFileName.set('');
    this.showNewMenu.set(false);
  }

  cancelCreateFile() {
    this.isCreatingFile.set(false);
    this.newFileName.set('');
  }

  confirmCreateFile() {
    let name = this.newFileName().trim();
    if (!name) {
      this.cancelCreateFile();
      return;
    }

    if (!name.includes('.')) {
      name += '.md';
    }

    const prefix = this.nav.currentPath() ? this.nav.currentPath() + '/' : '';
    const fullPath = prefix + name;

    this.loading.set(true);
    this.api.uploadFile(fullPath, new Blob([''], { type: 'text/plain' })).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isCreatingFile.set(false);
        this.newFileName.set('');
        this.load();
        this.toast.show(`Filen "${name}" skapades`, 'success');

        // Öppna den nyskapade filen i editorn efter att listan laddats om
        setTimeout(() => {
          const entry = this.nav.allEntries().find(e => e.name === fullPath);
          if (entry) this.openEditor(entry);
        }, 300);
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(e.status === 409 ? `Filen finns redan.` : `Fel: ${e.status}`, 'error');
      },
    });
  }

  confirmCreateFolder() {
    const name = this.newFolderName().trim();
    if (!name) {
      this.cancelCreateFolder();
      return;
    }

    const prefix = this.nav.currentPath() ? this.nav.currentPath() + '/' : '';
    const fullPath = prefix + name;

    this.loading.set(true);
    this.api.createFolder(fullPath).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.isCreatingFolder.set(false);
        this.newFolderName.set('');
        this.load();
        this.toast.show(`Mappen "${name}" skapades`, 'success');
      },
      error: (e) => {
        this.loading.set(false);
        this.toast.show(e.status === 409 ? `Mappen finns redan.` : `Fel: ${e.status}`, 'error');
      },
    });
  }

  triggerUpload(input: HTMLInputElement) {
    input.click();
    this.showNewMenu.set(false);
  }

  onFileSelected(files: FileList | null) {
    if (!files?.length) return;
    const fileList = Array.from(files);
    const targetPath = this.nav.currentPath();

    const file = fileList[0];
    const prefix = targetPath ? targetPath + '/' : '';
    const fullPath = prefix + file.name;
    const existing = this.nav.allEntries().find(e => e.name === fullPath);

    if (existing && existing.file) {
      this.uploadConflict.set({ existing, newFile: file, targetPath });
    } else {
      this.loading.set(true);
      this.api.bulkUpload(targetPath, fileList).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.toast.show(`${fileList.length} filer uppladdade`, 'success');
          this.load();
        },
        error: (err) => {
          this.loading.set(false);
          const msg = err.status === 409 ? 'En eller flera filer finns redan. Ladda upp dem en och en för att hantera konflikter.' : `Fel vid uppladdning: ${err.status}`;
          this.toast.show(msg, 'error');
        },
      });
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  async deleteFile(name: string) {
    const ok = await this.confirmService.show({
      title: 'Ta bort fil',
      message: `Är du säker på att du vill ta bort "${this.nav.shortName(name)}"?`,
      confirmText: 'Ta bort',
      danger: true,
    });
    if (!ok) return;
    this.api.deleteFile(name).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`"${this.nav.shortName(name)}" borttagen`, 'success');
        if (this.versionsFor() === name) this.closeVersions();
        this.load();
      },
      error: (e) => this.toast.show(`Fel: ${e.status}`, 'error'),
    });
  }

  async deleteFolder(name: string) {
    const ok = await this.confirmService.show({
      title: 'Ta bort mapp',
      message: `Är du säker på att du vill ta bort mappen "${this.nav.shortName(name)}" och allt dess innehåll?`,
      confirmText: 'Ta bort',
      danger: true,
    });
    if (!ok) return;
    this.api.deleteFolder(name).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.toast.show(`Mappen "${this.nav.shortName(name)}" borttagen`, 'success');
        if (this.nav.currentPath() === name || this.nav.currentPath().startsWith(name + '/')) {
          const idx = name.lastIndexOf('/');
          this.nav.navigateTo(idx === -1 ? '' : name.slice(0, idx));
        }
        this.load();
      },
      error: (e) => this.toast.show(`Fel: ${e.status}`, 'error'),
    });
  }
}

