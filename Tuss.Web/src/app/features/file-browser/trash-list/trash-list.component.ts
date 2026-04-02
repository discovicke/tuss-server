import { Component, inject } from '@angular/core';
import { FileBrowserStore } from '../file-browser.store';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-trash-list',
  imports: [FileSizePipe, NgIconComponent],
  templateUrl: './trash-list.component.html',
})
export class TrashListComponent {
  store = inject(FileBrowserStore);
}

