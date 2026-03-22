import { Component } from '@angular/core';
import { FileBrowserComponent } from './features/file-browser/file-browser.component';
import { SidebarComponent } from './features/sidebar/sidebar.component';
import { ConfirmDialogComponent } from './shared/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FileBrowserComponent, SidebarComponent, ConfirmDialogComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  title = 'Tuss';
}
