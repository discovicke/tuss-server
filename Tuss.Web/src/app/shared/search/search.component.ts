import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationService } from '../../core/services/navigation.service';
import { StoredFile } from '../../core/models/file.model';
import { NgIconComponent } from '@ng-icons/core';
import { FolderIconComponent } from '../icons/icons';
import * as fuzzysort from 'fuzzysort';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.avif', '.bmp']);

@Component({
  selector: 'app-search',
  imports: [FormsModule, NgIconComponent, FolderIconComponent],
  templateUrl: './search.component.html',
  styleUrl: './search.component.scss',
})
export class SearchComponent {
  private nav = inject(NavigationService);

  query = signal('');
  open = signal(false);

  results = computed(() => {
    const q = this.query().trim();
    if (q.length < 2) return [];

    return fuzzysort
      .go(q, this.nav.allEntries(), {
        key: 'name',
        limit: 12,
        threshold: -10_000,
      })
      .map(r => r.obj);
  });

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

  onFocus() { this.open.set(true); }
  close()   { this.open.set(false); }
  clear()   { this.query.set(''); }
}
