import { Component, inject } from '@angular/core';
import { NavigationService } from '../../core/services/navigation.service';
import { StoredFile } from '../../core/models/file.model';
import {
  ClockIconComponent, FileIconComponent, ImageIconComponent,
  CodeIconComponent, TextIconComponent,
} from '../../shared/icons/icons';
import { FileSizePipe } from '../../shared/pipes/file-size.pipe';

const IMAGE_EXTS = new Set(['.jpg','.jpeg','.png','.gif','.webp','.svg','.avif','.bmp']);
const CODE_EXTS  = new Set(['.ts','.js','.cs','.html','.css','.scss','.json','.xml','.yaml','.yml','.py','.go','.rs','.java','.cpp','.c','.h','.sh','.md']);
const TEXT_EXTS  = new Set(['.txt','.log','.csv','.env','.ini','.cfg']);

@Component({
  selector: 'app-dashboard',
  imports: [
    ClockIconComponent, FileIconComponent, ImageIconComponent,
    CodeIconComponent, TextIconComponent,
    FileSizePipe,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  nav = inject(NavigationService);

  iconType(entry: StoredFile): string {
    const ext = (entry.extension ?? '').toLowerCase();
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (CODE_EXTS.has(ext))  return 'code';
    if (TEXT_EXTS.has(ext))  return 'text';
    return 'file';
  }

  openFile(entry: StoredFile) {
    this.nav.pendingFileOpen.set(entry);
    // Navigate to the file's parent folder so the file-browser loads
    const lastSlash = entry.name.lastIndexOf('/');
    const parentPath = lastSlash === -1 ? '' : entry.name.slice(0, lastSlash);
    this.nav.navigateTo(parentPath);
  }
}

