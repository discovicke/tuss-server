import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { NgIconComponent } from '@ng-icons/core';
import { FolderIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-file-toolbar',
  imports: [NgIconComponent, FolderIconComponent],
  templateUrl: './file-toolbar.component.html',
  styleUrl: './file-toolbar.component.scss',
})
export class FileToolbarComponent {
  store = inject(FileBrowserStore);
}

