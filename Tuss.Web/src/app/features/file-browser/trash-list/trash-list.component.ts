import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { FileIconComponent, ResetIconComponent, TrashIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-trash-list',
  standalone: true,
  imports: [CommonModule, FileSizePipe, FileIconComponent, ResetIconComponent, TrashIconComponent],
  templateUrl: './trash-list.component.html',
})
export class TrashListComponent {
  store = inject(FileBrowserStore);
}

