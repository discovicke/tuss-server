import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';
import {
  CheckCircleIconComponent, CrossCircleIconComponent,
  InfoCircleIconComponent, CrossIconComponent,
} from '../icons/icons';

@Component({
  selector: 'app-toast-container',
  imports: [CheckCircleIconComponent, CrossCircleIconComponent, InfoCircleIconComponent, CrossIconComponent],
  templateUrl: './toast-container.component.html',
  styleUrl: './toast-container.component.scss',
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
}

