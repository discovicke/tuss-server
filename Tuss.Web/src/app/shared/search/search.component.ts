import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationService } from '../../core/services/navigation.service';
import { StoredFile } from '../../core/models/file.model';
import {
  SearchIconComponent, FileIconComponent, FolderIconComponent,
  ImageIconComponent, CrossIconComponent,
} from '../icons/icons';

const IMAGE_EXTS = new Set(['.jpg','.jpeg','.png','.gif','.webp','.svg','.avif','.bmp']);

@Component({
  selector: 'app-search',
  imports: [
    FormsModule,
    SearchIconComponent, FileIconComponent, FolderIconComponent,
    ImageIconComponent, CrossIconComponent,
  ],
  templateUrl: './search.component.html',
  styleUrl: './search.component.scss',
})
export class SearchComponent {
  private nav = inject(NavigationService);

  query = signal('');
  open = signal(false);

  results = computed(() => {
    const q = this.query().toLowerCase().trim();
    if (q.length < 2) return [];
    return this.nav.allEntries()
      .filter(e => this.fuzzyMatch(e.name.toLowerCase(), q))
      .slice(0, 12);
  });

  /** Simple fuzzy: every query char must appear in order */
  private fuzzyMatch(target: string, query: string): boolean {
    let qi = 0;
    for (let i = 0; i < target.length && qi < query.length; i++) {
      if (target[i] === query[qi]) qi++;
    }
    return qi === query.length;
  }

  iconType(entry: StoredFile): string {
    if (!entry.file) return 'folder';
    const ext = (entry.extension ?? '').toLowerCase();
    if (IMAGE_EXTS.has(ext)) return 'image';
    return 'file';
  }

  select(entry: StoredFile) {
    this.query.set('');
    this.open.set(false);

    if (!entry.file) {
      this.nav.navigateTo(entry.name);
    } else {
      this.nav.pendingFileOpen.set(entry);
      const lastSlash = entry.name.lastIndexOf('/');
      const parentPath = lastSlash === -1 ? '' : entry.name.slice(0, lastSlash);
      this.nav.navigateTo(parentPath);
    }
  }

  onFocus() {
    this.open.set(true);
  }

  close() {
    this.open.set(false);
  }

  clear() {
    this.query.set('');
  }
}

