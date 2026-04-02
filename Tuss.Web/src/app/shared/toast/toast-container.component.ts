import { Component, inject } from '@angular/core';
import { ToastService } from './toast.service';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-toast-container',
  imports: [NgIconComponent],
  templateUrl: './toast-container.component.html',
  styleUrl: './toast-container.component.scss',
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
}

