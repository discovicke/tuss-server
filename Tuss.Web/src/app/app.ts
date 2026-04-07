import { Component, inject } from '@angular/core';
import { FileBrowserComponent } from './features/file-browser/file-browser.component';
import { SidebarComponent } from './features/sidebar/sidebar.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ConfirmDialogComponent } from './shared/confirm-dialog/confirm-dialog.component';
import { ToastContainerComponent } from './shared/toast/toast-container.component';
import { NotificationCenterComponent } from './shared/notification-center/notification-center.component';
import { SearchComponent } from './shared/search/search.component';
import { NavigationService } from './core/services/navigation.service';
import { ApiService } from './core/services/api.service';
import { StoredFile } from './core/models/file.model';
import { SignalRService } from './core/services/signalr.service';
import { ComputersComponent } from './features/computers/computers.component';


@Component({
  selector: 'app-root',
  imports: [
    FileBrowserComponent, SidebarComponent, DashboardComponent,
    ConfirmDialogComponent, ToastContainerComponent,
    NotificationCenterComponent, SearchComponent, ComputersComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  title = 'Tuss';
  nav = inject(NavigationService);
  private api = inject(ApiService);
  private signalR = inject(SignalRService);

  constructor() {
    // Initial load so dashboard and sidebar have data
    this.api.getFiles().subscribe(map => {
      const flat: StoredFile[] = [];
      this.flattenEntries(map, '', flat);
      this.nav.allEntries.set(flat);
    });

    this.signalR.start();
  }

  private flattenEntries(map: Record<string, any>, prefix: string, out: StoredFile[]) {
    for (const [key, meta] of Object.entries(map)) {
      const fullName = prefix ? `${prefix}/${key}` : key;
      out.push({
        id: meta.id, name: fullName, created: meta.created, changed: meta.changed,
        file: meta.file, bytes: meta.bytes, extension: meta.extension,
        isFavorite: meta.isFavorite ?? false,
      });
      if (!meta.file && meta.content) {
        this.flattenEntries(meta.content, fullName, out);
      }
    }
  }
}
