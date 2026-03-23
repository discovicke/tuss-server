import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { CrossIconComponent, DownloadIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-image-preview',
  imports: [CrossIconComponent, DownloadIconComponent],
  templateUrl: './image-preview.component.html',
  styleUrl: './image-preview.component.scss',
})
export class ImagePreviewComponent {
  store = inject(FileBrowserStore);
}

