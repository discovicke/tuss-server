export interface StoredFile {
  id: number;
  name: string;
  created: string;
  changed: string;
  file: boolean;
  bytes: number;
  extension?: string;
  isFavorite?: boolean;
  content?: FileMap;
}

export interface DeletedFile {
  id: number;
  name: string;
  deletedAt: string;
  isFile: boolean;
  bytes: number;
  extension?: string;
}

export interface FileVersion {
  version: number;
  createdAt: string;
  bytes: number;
  isCurrent: boolean;
  isDiff?: boolean;
}

export type FileMap = Record<string, Omit<StoredFile, 'name'>>;
