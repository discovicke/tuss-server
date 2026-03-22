import { Component, inject } from '@angular/core';
import { ConfirmService } from './confirm.service';
import { CrossIconComponent } from '../icons/icons';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CrossIconComponent],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
})
export class ConfirmDialogComponent {
  confirm = inject(ConfirmService);
}

