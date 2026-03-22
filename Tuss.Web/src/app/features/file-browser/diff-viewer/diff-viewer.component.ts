import {
  Component, inject, signal, computed, effect, untracked, ElementRef, viewChild,
  input, output, OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CrossIconComponent } from '../../../shared/icons/icons';
import { FileSizePipe } from '../../../shared/pipes/file-size.pipe';
import { ApiService } from '../../../core/services/api.service';
import { languageFromExtension, isTextFile } from '../../../shared/codemirror/language-map';
import { Subscription, forkJoin } from 'rxjs';

import { EditorState, Extension } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import { MergeView } from '@codemirror/merge';
import { tussTheme, tussHighlightStyle } from '../../../shared/codemirror/tuss-theme';

const IMAGE_EXTS = new Set(['.jpg','.jpeg','.png','.gif','.webp','.svg','.avif','.bmp']);

type DiffMode = 'text' | 'image' | 'binary';

@Component({
  selector: 'app-diff-viewer',
  standalone: true,
  imports: [CommonModule, CrossIconComponent, FileSizePipe],
  templateUrl: './diff-viewer.component.html',
  styleUrl: './diff-viewer.component.scss',
})
export class DiffViewerComponent implements OnDestroy {
  private api = inject(ApiService);

  fileId = input.required<number>();
  fileName = input.required<string>();
  extension = input<string>('');
  versionA = input.required<number>();
  versionB = input.required<number>();

  closed = output<void>();

  diffHost = viewChild<ElementRef<HTMLElement>>('diffHost');

  loading = signal(true);
  error = signal('');

  /** Mode baseras direkt på filändelsen */
  mode = computed<DiffMode>(() => {
    const ext = this.extension().toLowerCase();
    if (IMAGE_EXTS.has(ext)) return 'image';
    if (isTextFile(ext)) return 'text';
    return 'binary';
  });

  // Image diff
  imageUrlA = signal<string | null>(null);
  imageUrlB = signal<string | null>(null);

  // Storlek (image + binary)
  blobSizeA = signal(0);
  blobSizeB = signal(0);

  private mergeView: MergeView | null = null;
  private loadSub: Subscription | null = null;

  constructor() {
    effect(() => {
      const id = this.fileId();
      const a = this.versionA();
      const b = this.versionB();
      const m = this.mode();
      if (!id || !a || !b) return;

      // Alla sidoeffekter (signal-skrivningar, HTTP) körs untracked
      // så att effecten inte triggas om av sina egna skrivningar.
      untracked(() => {
        this.loadSub?.unsubscribe();
        switch (m) {
          case 'image': this.loadImages(id, a, b); break;
          case 'text':  this.loadText(id, a, b);   break;
          default:      this.loadBinary(id, a, b);  break;
        }
      });
    });
  }

  ngOnDestroy() {
    this.loadSub?.unsubscribe();
    this.mergeView?.destroy();
    this.revokeUrls();
  }

  shortName(): string {
    const name = this.fileName();
    const idx = name.lastIndexOf('/');
    return idx === -1 ? name : name.slice(idx + 1);
  }

  // ── Text diff ─────────────────────────────────────────────────────────
  private loadText(fileId: number, vA: number, vB: number) {
    this.loading.set(true);
    this.error.set('');

    this.loadSub = forkJoin([
      this.api.downloadVersionById(fileId, vA),
      this.api.downloadVersionById(fileId, vB),
    ]).subscribe({
      next: ([blobA, blobB]) => {
        Promise.all([blobA.text(), blobB.text()]).then(([textA, textB]) => {
          this.initMergeView(textA, textB);
          this.loading.set(false);
        });
      },
      error: () => {
        this.error.set('Kunde inte ladda versioner');
        this.loading.set(false);
      },
    });
  }

  private initMergeView(oldContent: string, newContent: string) {
    this.mergeView?.destroy();

    const extensions: Extension[] = [
      lineNumbers(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      tussHighlightStyle,
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      tussTheme,
    ];

    const lang = languageFromExtension(this.extension());
    if (lang) extensions.push(lang);

    const host = this.diffHost()?.nativeElement;
    if (!host) return;

    this.mergeView = new MergeView({
      a: { doc: oldContent, extensions: [...extensions] },
      b: { doc: newContent, extensions: [...extensions] },
      parent: host,
      collapseUnchanged: { margin: 3, minSize: 4 },
    });
  }

  // ── Image diff ────────────────────────────────────────────────────────
  private loadImages(fileId: number, vA: number, vB: number) {
    this.loading.set(true);
    this.error.set('');
    this.revokeUrls();

    this.loadSub = forkJoin([
      this.api.downloadVersionById(fileId, vA),
      this.api.downloadVersionById(fileId, vB),
    ]).subscribe({
      next: ([blobA, blobB]) => {
        this.imageUrlA.set(URL.createObjectURL(blobA));
        this.imageUrlB.set(URL.createObjectURL(blobB));
        this.blobSizeA.set(blobA.size);
        this.blobSizeB.set(blobB.size);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Kunde inte ladda versioner');
        this.loading.set(false);
      },
    });
  }

  // ── Binary diff ───────────────────────────────────────────────────────
  private loadBinary(fileId: number, vA: number, vB: number) {
    this.loading.set(true);
    this.error.set('');

    this.loadSub = forkJoin([
      this.api.downloadVersionById(fileId, vA),
      this.api.downloadVersionById(fileId, vB),
    ]).subscribe({
      next: ([blobA, blobB]) => {
        this.blobSizeA.set(blobA.size);
        this.blobSizeB.set(blobB.size);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Kunde inte ladda versioner');
        this.loading.set(false);
      },
    });
  }

  private revokeUrls() {
    const a = this.imageUrlA();
    const b = this.imageUrlB();
    if (a) URL.revokeObjectURL(a);
    if (b) URL.revokeObjectURL(b);
    this.imageUrlA.set(null);
    this.imageUrlB.set(null);
  }

  close() {
    this.closed.emit();
  }
}


