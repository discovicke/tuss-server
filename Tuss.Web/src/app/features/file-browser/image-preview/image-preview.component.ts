import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from '../file-browser.store';
import { CrossIconComponent, DownloadIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-image-preview',
  standalone: true,
  imports: [CommonModule, CrossIconComponent, DownloadIconComponent],
  templateUrl: './image-preview.component.html',
  styleUrl: './image-preview.component.scss',
})
export class ImagePreviewComponent {
  store = inject(FileBrowserStore);
}

