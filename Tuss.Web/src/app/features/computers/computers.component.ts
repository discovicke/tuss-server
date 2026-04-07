import { Component, inject, signal, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NgIconComponent } from '@ng-icons/core';
import { DatePipe, SlicePipe } from '@angular/common';
import { SignalRService } from '../../core/services/signalr.service';

interface ConnectedClient { ip: string; userAgent: string; connectedAt: string; }
interface SyncEntry      { machine: string; lastCommand: string; ip: string; lastSync: string; }

@Component({
  selector: 'app-computers',
  imports: [NgIconComponent, DatePipe, SlicePipe],
  templateUrl: './computers.component.html',
  styleUrl: './computers.component.scss',
})
export class ComputersComponent {
  private http      = inject(HttpClient);
  private signalR   = inject(SignalRService);

  clients = signal<ConnectedClient[]>([]);
  syncLog = signal<SyncEntry[]>([]);

  constructor() {
    this.load();
    effect(() => {
      this.signalR.clientsVersion();
      this.load();
    });
  }

  private load() {
    this.http.get<ConnectedClient[]>('/api/clients')
      .subscribe(data => this.clients.set(data));
    this.http.get<SyncEntry[]>('/api/sync-log')
      .subscribe(data => this.syncLog.set(data));
  }
}
