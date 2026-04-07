import { Injectable, inject, OnDestroy, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { ToastService } from '../../shared/toast/toast.service';
import { NavigationService } from './navigation.service';
import { ApiService } from './api.service';
import { StoredFile } from '../models/file.model';

/** Se SyncEventType-enum på server - synkad */
export enum SyncEventType {
  FileCreated   = 0,
  FileUpdated   = 1,
  FileDeleted   = 2,
  FileMoved     = 3,
  FolderMoved   = 4,
  FolderCreated = 5,
  FolderUpdated = 6,
  FolderDeleted = 7,
}


const EVENT_LABELS: Record<SyncEventType, string> = {
  [SyncEventType.FileCreated]:   'Fil skapad',
  [SyncEventType.FileUpdated]:   'Fil uppdaterad',
  [SyncEventType.FileDeleted]:   'Fil raderad',
  [SyncEventType.FolderCreated]: 'Mapp skapad',
  [SyncEventType.FolderUpdated]: 'Mapp uppdaterad',
  [SyncEventType.FolderDeleted]: 'Mapp raderad',
  [SyncEventType.FileMoved]:     'Fil flyttad',
  [SyncEventType.FolderMoved]:   'Mapp flyttad',
};

@Injectable({ providedIn: 'root' })
export class SignalRService implements OnDestroy {
  readonly clientsVersion = signal(0);
  private toast  = inject(ToastService);
  private nav    = inject(NavigationService);
  private api    = inject(ApiService);

  private connection = new signalR.HubConnectionBuilder()
    .withUrl('/api/events/signalr')
    .withAutomaticReconnect()
    .build();

  /** Starta uppkopplingen
   *  anropas en gång från App.ts */
  start() {
    this.connection.on('Event', (eventType: number, path: string, newPath?: string) => {
      this.handleEvent(eventType as SyncEventType, path, newPath);
    });
    this.connection.on('ClientsChanged', () => {
      this.clientsVersion.update(v => v + 1);
    });
    this.connection
      .start()
      .catch(err => console.error('SignalR-fel:', err));
  }

  ngOnDestroy() {
    this.connection.stop();
  }

  private handleEvent(type: SyncEventType, path: string, newPath?: string) {
    const label     = EVENT_LABELS[type] ?? 'Okänd händelse';
    const shortName = path.split('/').pop() ?? path;
    const toastType =
      type === SyncEventType.FileUpdated || type === SyncEventType.FolderUpdated
      ? 'info'
      : type === SyncEventType.FileMoved || type === SyncEventType.FolderMoved
        ? 'info'
        : 'success';

    const message = newPath
    ? `${label}: ${shortName} → ${newPath.split('/').pop() ?? newPath}`
    : `${label}: ${shortName}`;

    // Toast & spara i notiscenter
    this.toast.show(message, toastType);

    // Ladda om fillistan så UI synkar
    this.reloadFiles();
  }

  private reloadFiles() {
    this.api.getFiles().subscribe(map => {
      const flat: StoredFile[] = [];
      this.flatten(map, '', flat);
      this.nav.allEntries.set(flat);
    });
  }

  private flatten(map: Record<string, any>, prefix: string, out: StoredFile[]) {
    for (const [key, meta] of Object.entries(map)) {
      const fullName = prefix ? `${prefix}/${key}` : key;
      out.push({
        id: meta.id, name: fullName, created: meta.created, changed: meta.changed,
        file: meta.file, bytes: meta.bytes, extension: meta.extension,
        isFavorite: meta.isFavorite ?? false,
      });
      if (!meta.file && meta.content) {
        this.flatten(meta.content, fullName, out);
      }
    }
  }
}
