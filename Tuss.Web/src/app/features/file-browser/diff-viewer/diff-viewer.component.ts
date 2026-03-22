import {
  Component, inject, signal, effect, ElementRef, viewChild,
  input, output, OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CrossIconComponent } from '../../../shared/icons/icons';
import { ApiService } from '../../../core/services/api.service';
import { languageFromExtension } from '../../../shared/codemirror/language-map';

import { EditorState, Extension } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import { MergeView } from '@codemirror/merge';
import { oneDark } from '@codemirror/theme-one-dark';

@Component({
  selector: 'app-diff-viewer',
  standalone: true,
  imports: [CommonModule, CrossIconComponent],
  templateUrl: './diff-viewer.component.html',
  styleUrl: './diff-viewer.component.scss',
})
export class DiffViewerComponent implements OnDestroy {
  private api = inject(ApiService);

  /** Fil-ID */
  fileId = input.required<number>();
  /** Filnamn för visning */
  fileName = input.required<string>();
  /** Filändelse, t.ex. '.ts' */
  extension = input<string>('');
  /** Version A (äldre) */
  versionA = input.required<number>();
  /** Version B (nyare) */
  versionB = input.required<number>();

  closed = output<void>();

  diffHost = viewChild.required<ElementRef<HTMLElement>>('diffHost');

  loading = signal(true);
  error = signal('');

  private mergeView: MergeView | null = null;

  constructor() {
    effect(() => {
      const id = this.fileId();
      const a = this.versionA();
      const b = this.versionB();
      if (!id || !a || !b) return;
      this.loadVersions(id, a, b);
    });
  }

  ngOnDestroy() {
    this.mergeView?.destroy();
  }

  shortName(): string {
    const name = this.fileName();
    const idx = name.lastIndexOf('/');
    return idx === -1 ? name : name.slice(idx + 1);
  }

  private loadVersions(fileId: number, vA: number, vB: number) {
    this.loading.set(true);
    this.error.set('');

    // Ladda båda versionerna parallellt
    let contentA = '';
    let contentB = '';
    let loaded = 0;

    const onLoaded = () => {
      loaded++;
      if (loaded === 2) {
        this.initMergeView(contentA, contentB);
        this.loading.set(false);
      }
    };

    this.api.downloadVersionById(fileId, vA).subscribe({
      next: (blob) => blob.text().then(t => { contentA = t; onLoaded(); }),
      error: () => { this.error.set(`Kunde inte ladda version ${vA}`); this.loading.set(false); },
    });

    this.api.downloadVersionById(fileId, vB).subscribe({
      next: (blob) => blob.text().then(t => { contentB = t; onLoaded(); }),
      error: () => { this.error.set(`Kunde inte ladda version ${vB}`); this.loading.set(false); },
    });
  }

  private initMergeView(oldContent: string, newContent: string) {
    this.mergeView?.destroy();

    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    const extensions: Extension[] = [
      lineNumbers(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      diffTheme,
    ];

    if (isDark) {
      extensions.push(oneDark);
    }

    const lang = languageFromExtension(this.extension());
    if (lang) extensions.push(lang);

    this.mergeView = new MergeView({
      a: { doc: oldContent, extensions: [...extensions] },
      b: { doc: newContent, extensions: [...extensions] },
      parent: this.diffHost().nativeElement,
      collapseUnchanged: { margin: 3, minSize: 4 },
    });
  }

  close() {
    this.closed.emit();
  }
}

const diffTheme = EditorView.theme({
  '&': {
    fontSize: '13px',
    fontFamily: "'JetBrains Mono', monospace",
    height: '100%',
  },
  '.cm-gutters': {
    borderRight: 'none',
    opacity: '0.6',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

