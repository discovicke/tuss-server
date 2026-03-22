import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from '../file-browser.store';
import { FolderIconComponent, TrashIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-bulk-bar',
  standalone: true,
  imports: [CommonModule, FolderIconComponent, TrashIconComponent],
  templateUrl: './bulk-bar.component.html',
  styleUrl: './bulk-bar.component.scss',
})
export class BulkBarComponent {
  store = inject(FileBrowserStore);
}

