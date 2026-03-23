import { Component } from '@angular/core';
import { FileBrowserComponent } from './features/file-browser/file-browser.component';
import { SidebarComponent } from './features/sidebar/sidebar.component';
import { ConfirmDialogComponent } from './shared/confirm-dialog/confirm-dialog.component';
import { ToastContainerComponent } from './shared/toast/toast-container.component';
import { NotificationCenterComponent } from './shared/notification-center/notification-center.component';

@Component({
  selector: 'app-root',
  imports: [
    FileBrowserComponent, SidebarComponent, ConfirmDialogComponent,
    ToastContainerComponent, NotificationCenterComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  title = 'Tuss';
}
