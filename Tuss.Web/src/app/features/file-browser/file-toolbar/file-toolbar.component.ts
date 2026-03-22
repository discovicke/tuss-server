import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from '../file-browser.store';
import {
  ChevronRightIconComponent, PlusIconComponent, UploadIconComponent,
  FolderIconComponent, ResetIconComponent,
} from '../../../shared/icons/icons';

@Component({
  selector: 'app-file-toolbar',
  standalone: true,
  imports: [
    CommonModule,
    ChevronRightIconComponent, PlusIconComponent, UploadIconComponent,
    FolderIconComponent, ResetIconComponent,
  ],
  templateUrl: './file-toolbar.component.html',
  styleUrl: './file-toolbar.component.scss',
})
export class FileToolbarComponent {
  store = inject(FileBrowserStore);
}

