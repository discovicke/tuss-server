import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import {
  FileIconComponent, FolderIconComponent, ClockIconComponent,
  DownloadIconComponent, TrashIconComponent, ImageIconComponent,
  VideoIconComponent, CodeIconComponent, TextIconComponent,
  ArchiveIconComponent, ScissorsIconComponent, DotsHorizontalIconComponent,
  StarIconComponent, StarFilledIconComponent,
} from '../../../shared/icons/icons';

@Component({
  selector: 'app-file-list',
  imports: [
    FormsModule, FileSizePipe,
    FileIconComponent, FolderIconComponent, ClockIconComponent,
    DownloadIconComponent, TrashIconComponent, ImageIconComponent,
    VideoIconComponent, CodeIconComponent, TextIconComponent,
    ArchiveIconComponent, ScissorsIconComponent, DotsHorizontalIconComponent,
    StarIconComponent, StarFilledIconComponent,
  ],
  templateUrl: './file-list.component.html',
  styleUrl: './file-list.component.scss',
})
export class FileListComponent {
  store = inject(FileBrowserStore);

  /** Tracks which entry's action menu is open (by name), or null */
  menuOpenFor = signal<string | null>(null);

  toggleMenu(name: string, event: MouseEvent) {
    event.stopPropagation();
    this.menuOpenFor.update(v => v === name ? null : name);
  }

  closeMenu() {
    this.menuOpenFor.set(null);
  }
}

