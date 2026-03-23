import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { FolderIconComponent, TrashIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-bulk-bar',
  imports: [FolderIconComponent, TrashIconComponent],
  templateUrl: './bulk-bar.component.html',
  styleUrl: './bulk-bar.component.scss',
})
export class BulkBarComponent {
  store = inject(FileBrowserStore);
}
