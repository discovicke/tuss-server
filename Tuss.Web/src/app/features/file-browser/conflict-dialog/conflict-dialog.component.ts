import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-conflict-dialog',
  imports: [FileSizePipe, NgIconComponent],
  templateUrl: './conflict-dialog.component.html',
  styleUrl: './conflict-dialog.component.scss',
})
export class ConflictDialogComponent {
  store = inject(FileBrowserStore);
}

