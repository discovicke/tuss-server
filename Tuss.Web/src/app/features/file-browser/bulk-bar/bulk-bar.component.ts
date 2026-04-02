import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { NgIconComponent } from '@ng-icons/core';
import { FolderIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-bulk-bar',
  imports: [NgIconComponent, FolderIconComponent],
  templateUrl: './bulk-bar.component.html',
  styleUrl: './bulk-bar.component.scss',
})
export class BulkBarComponent {
  store = inject(FileBrowserStore);
}
