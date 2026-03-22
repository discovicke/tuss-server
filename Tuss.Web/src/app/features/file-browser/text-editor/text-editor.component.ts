import {
  Component, inject, signal, effect, ElementRef, viewChild,
  input, output, OnDestroy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CrossIconComponent, DownloadIconComponent } from '../../../shared/icons/icons';
import { ApiService } from '../../../core/services/api.service';
import { languageFromExtension } from '../../../shared/codemirror/language-map';

import { EditorState, Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';

@Component({
  selector: 'app-text-editor',
  standalone: true,
  imports: [CommonModule, CrossIconComponent, DownloadIconComponent],
  templateUrl: './text-editor.component.html',
  styleUrl: './text-editor.component.scss',
})
export class TextEditorComponent implements OnDestroy {
  private api = inject(ApiService);

  /** Filnamn (fullständig sökväg) */
  fileName = input.required<string>();
  /** Filändelse, t.ex. '.ts' */
  extension = input<string>('');
  /** Läsningsläge */
  readOnly = input(false);
  /** Emittas vid stängning */
  closed = output<void>();
  /** Emittas vid sparning */
  saved = output<void>();

  editorHost = viewChild.required<ElementRef<HTMLElement>>('editorHost');

  loading = signal(true);
  saving = signal(false);
  dirty = signal(false);
  message = signal('');
  messageOk = signal(true);

  private view: EditorView | null = null;
  private originalContent = '';

  constructor() {
    // Ladda fil och skapa editor när input finns
    effect(() => {
      const name = this.fileName();
      if (!name) return;
      this.loadFile(name);
    });
  }

  ngOnDestroy() {
    this.view?.destroy();
  }

  shortName(): string {
    const name = this.fileName();
    const idx = name.lastIndexOf('/');
    return idx === -1 ? name : name.slice(idx + 1);
  }

  downloadUrl(): string {
    return `/api/files/${this.fileName().split('/').map(encodeURIComponent).join('/')}`;
  }

  private loadFile(name: string) {
    this.loading.set(true);
    this.api.downloadFile(name).subscribe({
      next: (blob) => {
        blob.text().then(text => {
          this.originalContent = text;
          this.initEditor(text);
          this.loading.set(false);
        });
      },
      error: () => {
        this.loading.set(false);
        this.message.set('Kunde inte ladda filen');
        this.messageOk.set(false);
      },
    });
  }

  private initEditor(content: string) {
    this.view?.destroy();

    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    const extensions: Extension[] = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      bracketMatching(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      EditorView.lineWrapping,
      EditorView.updateListener.of(update => {
        if (update.docChanged) {
          this.dirty.set(this.view!.state.doc.toString() !== this.originalContent);
        }
      }),
      tussEditorTheme,
    ];

    if (isDark) {
      extensions.push(oneDark);
    }

    const lang = languageFromExtension(this.extension());
    if (lang) extensions.push(lang);

    if (this.readOnly()) {
      extensions.push(EditorState.readOnly.of(true));
    }

    // Ctrl+S / Cmd+S sparar
    extensions.push(keymap.of([{
      key: 'Mod-s',
      run: () => { this.save(); return true; },
    }]));

    const state = EditorState.create({ doc: content, extensions });

    this.view = new EditorView({
      state,
      parent: this.editorHost().nativeElement,
    });

    this.dirty.set(false);
  }

  save() {
    if (!this.view || this.readOnly() || this.saving()) return;

    const text = this.view.state.doc.toString();
    const blob = new Blob([text], { type: 'text/plain' });

    this.saving.set(true);
    this.api.replaceFile(this.fileName(), blob).subscribe({
      next: () => {
        this.originalContent = text;
        this.dirty.set(false);
        this.saving.set(false);
        this.message.set('Sparad');
        this.messageOk.set(true);
        this.saved.emit();
        setTimeout(() => this.message.set(''), 2000);
      },
      error: (e) => {
        this.saving.set(false);
        this.message.set(`Fel vid sparning: ${e.status}`);
        this.messageOk.set(false);
      },
    });
  }

  close() {
    this.closed.emit();
  }
}

/** Minimal tema för att matcha Tuss designsystem */
const tussEditorTheme = EditorView.theme({
  '&': {
    fontSize: '14px',
    fontFamily: "'JetBrains Mono', monospace",
    height: '100%',
  },
  '.cm-content': {
    padding: '8px 0',
  },
  '.cm-gutters': {
    borderRight: 'none',
    opacity: '0.6',
  },
  '.cm-scroller': {
    overflow: 'auto',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

