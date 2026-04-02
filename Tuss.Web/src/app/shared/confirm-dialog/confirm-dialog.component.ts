import { Component, inject } from '@angular/core';
import { ConfirmService } from './confirm.service';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-confirm-dialog',
  imports: [NgIconComponent],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
})
export class ConfirmDialogComponent {
  confirm = inject(ConfirmService);
}
