import { LanguageSupport } from '@codemirror/language';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { xml } from '@codemirror/lang-xml';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';

/** Returnerar rätt CodeMirror-språkstöd baserat på filändelse. */
export function languageFromExtension(ext: string): LanguageSupport | null {
  switch (ext.toLowerCase()) {
    case '.js':
    case '.mjs':
    case '.cjs':
      return javascript();
    case '.ts':
    case '.tsx':
      return javascript({ typescript: true });
    case '.jsx':
      return javascript({ jsx: true });
    case '.html':
    case '.htm':
      return html();
    case '.css':
    case '.scss':
    case '.less':
      return css();
    case '.json':
      return json();
    case '.xml':
    case '.svg':
    case '.csproj':
    case '.xaml':
      return xml();
    case '.md':
    case '.markdown':
      return markdown();
    case '.py':
      return python();
    default:
      return null;
  }
}

const TEXT_EXTS = new Set([
  '.txt', '.log', '.csv', '.env', '.ini', '.cfg',
  '.ts', '.js', '.mjs', '.cjs', '.tsx', '.jsx',
  '.cs', '.html', '.htm', '.css', '.scss', '.less',
  '.json', '.xml', '.svg', '.yaml', '.yml',
  '.py', '.go', '.rs', '.java', '.cpp', '.c', '.h',
  '.sh', '.bash', '.zsh', '.bat', '.ps1',
  '.md', '.markdown', '.rst',
  '.sql', '.graphql', '.gql',
  '.toml', '.dockerfile', '.gitignore',
  '.csproj', '.sln', '.xaml',
]);

/** Returnerar true om filen troligen är en textfil som kan öppnas i editorn. */
export function isTextFile(extension: string): boolean {
  return TEXT_EXTS.has(extension.toLowerCase());
}

