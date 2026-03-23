import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { FileMap, FileVersion, DeletedFile } from '../models/file.model';

/**
 * Enkoderar en sökväg för användning i en URL men bevarar snedstreck (/).
 * encodeURIComponent('projekt/fil.txt') → 'projekt%2Ffil.txt'  ← FEL
 * encodePath('projekt/fil.txt')         → 'projekt/fil.txt'    ← RÄTT
 */
function encodePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = '/api';
  private http = inject(HttpClient);

  // ── Filer ────────────────────────────────────────────────────────────────

  getFiles(): Observable<FileMap> {
    return this.http.get<FileMap>(`${this.base}/files`);
  }

  uploadFile(name: string, body: Blob): Observable<void> {
    return this.http.post<void>(
      `${this.base}/files/${encodePath(name)}`,
      body,
      { headers: new HttpHeaders({ 'Content-Type': 'application/octet-stream' }) }
    );
  }

  replaceFile(name: string, body: Blob): Observable<void> {
    return this.http.put<void>(
      `${this.base}/files/${encodePath(name)}`,
      body,
      { headers: new HttpHeaders({ 'Content-Type': 'application/octet-stream' }) }
    );
  }

  deleteFile(name: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/files/${encodePath(name)}`);
  }

  toggleFavorite(name: string): Observable<void> {
    return this.http.post<void>(`${this.base}/favorite/${encodePath(name)}`, null);
  }

  downloadFile(name: string): Observable<Blob> {
    return this.http.get(`${this.base}/files/${encodePath(name)}`, {
      responseType: 'blob',
    });
  }

  // ── Papperskorg (Trash) ──────────────────────────────────────────────────

  getTrash(): Observable<DeletedFile[]> {
    return this.http.get<DeletedFile[]>(`${this.base}/trash`);
  }

  restoreTrash(id: number): Observable<void> {
    return this.http.post<void>(`${this.base}/trash/${id}/restore`, null);
  }

  hardDeleteTrash(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/trash/${id}`);
  }

  // ── Versioner ─────────────────────────────────────────────────────────────

  getVersions(name: string): Observable<FileVersion[]> {
    return this.http.get<FileVersion[]>(
      `${this.base}/files/${encodePath(name)}/versions`
    );
  }

  getVersionsById(id: number): Observable<FileVersion[]> {
    return this.http.get<FileVersion[]>(`${this.base}/versions/${id}`);
  }

  restoreVersion(name: string, version: number): Observable<void> {
    return this.http.post<void>(
      `${this.base}/files/${encodePath(name)}/versions/${version}/restore`,
      null
    );
  }

  downloadVersionById(id: number, version: number): Observable<Blob> {
    return this.http.get(`${this.base}/versions/${id}/${version}`, {
      responseType: 'blob',
    });
  }

  // ── Mappar (POST utan body = mapp) ─────────────────────────────────────

  createFolder(path: string): Observable<void> {
    return this.http.post<void>(`${this.base}/files/${encodePath(path)}`, null);
  }

  deleteFolder(path: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/files/${encodePath(path)}`);
  }

  // ── Flytt & Bulk ────────────────────────────────────────────────────────

  moveEntry(oldPath: string, newPath: string): Observable<void> {
    return this.http.patch<void>(
      `${this.base}/files/${encodePath(oldPath)}?newPath=${encodeURIComponent(newPath)}`,
      null
    );
  }

  bulkDelete(paths: string[]): Observable<void> {
    return this.http.post<void>(`${this.base}/files/bulk-delete`, paths);
  }

  bulkMove(paths: string[], targetFolder: string): Observable<void> {
    return this.http.post<void>(`${this.base}/files/bulk-move`, {
      paths,
      targetFolder,
    });
  }

  bulkUpload(targetFolder: string, files: File[]): Observable<void> {
    const formData = new FormData();
    formData.append('targetFolder', targetFolder);
    files.forEach((file) => formData.append('files', file, file.name));
    return this.http.post<void>(`${this.base}/files/bulk-upload`, formData);
  }
}
