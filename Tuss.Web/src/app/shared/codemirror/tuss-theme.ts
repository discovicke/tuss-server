import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/**
 * CodeMirror-tema som använder Tuss CSS-variabler.
 * Fungerar automatiskt i både ljust och mörkt läge.
 */
export const tussTheme = EditorView.theme({
  '&': {
    fontSize: '15px',
    fontFamily: "'JetBrains Mono', monospace",
    height: '100%',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
  },
  '.cm-content': {
    padding: '8px 0',
    caretColor: 'var(--accent)',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--accent)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-canvas)',
    color: 'var(--text-tertiary)',
    borderRight: '1px solid var(--border-subtle)',
    fontSize: '14px',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--accent-subtle)',
    color: 'var(--text-secondary)',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--accent-subtle)',
  },
  '.cm-selectionBackground': {
    backgroundColor: 'var(--accent-subtle) !important',
  },
  '&.cm-focused .cm-selectionBackground': {
    backgroundColor: 'var(--accent-subtle) !important',
  },
  '.cm-matchingBracket': {
    backgroundColor: 'var(--accent-subtle)',
    outline: '1px solid var(--accent-muted)',
  },
  '.cm-scroller': {
    overflow: 'auto',
  },

  /* ── Merge / diff-specifika färger ─────────────────── */
  '.cm-changedLine': {
    backgroundColor: 'var(--warning-subtle) !important',
  },
  '.cm-changedText': {
    backgroundColor: 'var(--warning-subtle) !important',
  },
  '.cm-insertedLine, .cm-mergeView .cm-changedLine': {
    /* Hanteras via deletedLine/insertedLine nedan */
  },
  '.cm-deletedChunk': {
    backgroundColor: 'var(--danger-subtle)',
  },
});

/**
 * Syntaxfärgning som matchar Tuss varma tonpalett.
 */
export const tussHighlightStyle = syntaxHighlighting(HighlightStyle.define([
  // Kommentarer
  { tag: tags.comment, color: 'var(--text-tertiary)', fontStyle: 'italic' },
  { tag: tags.lineComment, color: 'var(--text-tertiary)', fontStyle: 'italic' },
  { tag: tags.blockComment, color: 'var(--text-tertiary)', fontStyle: 'italic' },

  // Strängar
  { tag: tags.string, color: 'var(--success)' },
  { tag: tags.special(tags.string), color: 'var(--success)' },

  // Nyckelord
  { tag: tags.keyword, color: 'var(--danger)' },
  { tag: tags.controlKeyword, color: 'var(--danger)', fontWeight: '500' },

  // Funktioner, typnamn
  { tag: tags.function(tags.variableName), color: 'var(--warning)' },
  { tag: tags.definition(tags.variableName), color: 'var(--text-primary)' },
  { tag: tags.typeName, color: 'var(--warning)' },
  { tag: tags.className, color: 'var(--warning)' },

  // Nummer, bool
  { tag: tags.number, color: 'var(--warning)' },
  { tag: tags.bool, color: 'var(--danger)' },
  { tag: tags.null, color: 'var(--danger)' },

  // Operatorer, skiljetecken
  { tag: tags.operator, color: 'var(--text-secondary)' },
  { tag: tags.punctuation, color: 'var(--text-tertiary)' },
  { tag: tags.bracket, color: 'var(--text-secondary)' },

  // Attribut (HTML/XML)
  { tag: tags.attributeName, color: 'var(--warning)' },
  { tag: tags.attributeValue, color: 'var(--success)' },

  // Tags (HTML/XML)
  { tag: tags.tagName, color: 'var(--danger)' },
  { tag: tags.angleBracket, color: 'var(--text-tertiary)' },

  // Properties (JSON, obj)
  { tag: tags.propertyName, color: 'var(--accent)' },

  // Meta, preprocessor
  { tag: tags.meta, color: 'var(--accent-muted)' },

  // Variabler
  { tag: tags.variableName, color: 'var(--text-primary)' },
]));

