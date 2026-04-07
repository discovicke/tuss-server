import { Injectable, signal, computed } from '@angular/core';
import { StoredFile } from '../models/file.model';

/** Håller koll på aktuell mapp och hela filträdet. */
@Injectable({ providedIn: 'root' })
export class NavigationService {
  /** Aktuell mappväg, '' = root */
  readonly currentPath = signal('');

  /** Om vi är i papperskorgsläge */
  readonly isTrash = signal(false);

  /** Om vi är i datorer-sidan */
  readonly isComputers = signal(false);

  /** Om vi är på dashboard (hem) */
  readonly isDashboard = signal(true);

  /** Om vi är i favoritläge */
  readonly isFavorites = signal(false);

  /** Signal to request file-browser to open a specific file for preview/edit */
  readonly pendingFileOpen = signal<StoredFile | null>(null);

  /** Alla entries platt (filer + mappar) */
  readonly allEntries = signal<StoredFile[]>([]);

  /** Bara mappar (för sidebar-trädet) */
  readonly folders = computed(() =>
    this.allEntries().filter(e => !e.file)
  );

  /** Favoriter */
  readonly favorites = computed(() =>
    this.allEntries().filter(e => e.file && e.isFavorite)
  );

  /** Senast ändrade filer (top 5) */
  readonly recentFiles = computed(() =>
    this.allEntries()
      .filter(e => e.file)
      .sort((a, b) => (b.changed ?? '').localeCompare(a.changed ?? ''))
      .slice(0, 5)
  );

  /** Breadcrumb-segment */
  readonly breadcrumbs = computed(() => {
    if (this.isTrash()) return [{ label: 'Papperskorg', path: 'trash' }];
    if (this.isFavorites()) return [{ label: 'Favoriter', path: 'favorites' }];

    const path = this.currentPath();
    if (!path) return [{ label: 'Mina filer', path: '' }];
    const parts = path.split('/');
    const crumbs = [{ label: 'Mina filer', path: '' }];
    for (let i = 0; i < parts.length; i++) {
      crumbs.push({
        label: parts[i],
        path: parts.slice(0, i + 1).join('/'),
      });
    }
    return crumbs;
  });

  /** Entries som är direkta barn av aktuell mapp */
  readonly currentEntries = computed(() => {
    if (this.isTrash()) return [];

    if (this.isFavorites()) {
      return this.favorites().sort((a, b) => a.name.localeCompare(b.name));
    }

    const path = this.currentPath();
    const prefix = path ? path + '/' : '';
    return this.allEntries()
      .filter(e => {
        if (!e.name.startsWith(prefix)) return false;
        const rest = e.name.slice(prefix.length);
        return rest.length > 0 && !rest.includes('/');
      })
      .sort((a, b) => Number(a.file) - Number(b.file) || a.name.localeCompare(b.name));
  });

  /** Kort namn (sista segmentet) */
  shortName(fullPath: string): string {
    const idx = fullPath.lastIndexOf('/');
    return idx === -1 ? fullPath : fullPath.slice(idx + 1);
  }

  navigateTo(path: string) {
    this.isDashboard.set(false);
    this.isTrash.set(false);
    this.isFavorites.set(false);
    this.isComputers.set(false);
    this.currentPath.set(path);
  }

  navigateToTrash() {
    this.isDashboard.set(false);
    this.isFavorites.set(false);
    this.isComputers.set(false);
    this.isTrash.set(true);
    this.currentPath.set('');
  }

  navigateToDashboard() {
    this.isDashboard.set(true);
    this.isTrash.set(false);
    this.isFavorites.set(false);
    this.isComputers.set(false);
    this.currentPath.set('');
  }

  navigateToFavorites() {
    this.isDashboard.set(false);
    this.isTrash.set(false);
    this.isComputers.set(false);
    this.isFavorites.set(true);
    this.currentPath.set('');
  }

  navigateToComputers() {
    this.isDashboard.set(false);
    this.isTrash.set(false);
    this.isFavorites.set(false);
    this.isComputers.set(true);
  }
}
