import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-image-preview',
  imports: [NgIconComponent],
  templateUrl: './image-preview.component.html',
  styleUrl: './image-preview.component.scss',
})
export class ImagePreviewComponent {
  store = inject(FileBrowserStore);
}

