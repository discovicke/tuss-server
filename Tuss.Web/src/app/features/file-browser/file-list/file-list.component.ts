import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import {
  FileIconComponent, FolderIconComponent, ClockIconComponent,
  DownloadIconComponent, TrashIconComponent, ImageIconComponent,
  VideoIconComponent, CodeIconComponent, TextIconComponent,
  ArchiveIconComponent, ScissorsIconComponent,
} from '../../../shared/icons/icons';

@Component({
  selector: 'app-file-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule, FileSizePipe,
    FileIconComponent, FolderIconComponent, ClockIconComponent,
    DownloadIconComponent, TrashIconComponent, ImageIconComponent,
    VideoIconComponent, CodeIconComponent, TextIconComponent,
    ArchiveIconComponent, ScissorsIconComponent,
  ],
  templateUrl: './file-list.component.html',
  styleUrl: './file-list.component.scss',
})
export class FileListComponent {
  store = inject(FileBrowserStore);
}

