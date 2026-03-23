import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { FileIconComponent, CrossIconComponent } from '../../../shared/icons/icons';

@Component({
  selector: 'app-conflict-dialog',
  imports: [FileSizePipe, FileIconComponent, CrossIconComponent],
  templateUrl: './conflict-dialog.component.html',
  styleUrl: './conflict-dialog.component.scss',
})
export class ConflictDialogComponent {
  store = inject(FileBrowserStore);
}

