/**
 * Where uploaded files (company logos, cover images, stamps) are kept.
 *
 * The rest of the app only talks to this class, never to the disk directly.
 * Today the files are on the server's disk (LocalDiskStorage). Moving to AWS S3
 * later means writing an S3Storage with these same three methods and changing
 * one line in storage.module.ts. Like a Laravel filesystem "disk".
 */
export abstract class FileStorage {
  /** Saves the bytes under this key, replacing any file with the same key. */
  abstract put(key: string, bytes: Buffer, contentType: string): Promise<void>;

  /** The file's bytes, or null when there is no such file. */
  abstract get(key: string): Promise<Buffer | null>;

  /** Removes the file. No error when it is already gone. */
  abstract delete(key: string): Promise<void>;
}

/** Keys are made by the app only: folders and names of letters, digits, - and . */
export function isSafeKey(key: string): boolean {
  return (
    /^[a-z0-9-]+(\/[a-z0-9-]+)*\.[a-z0-9]+$/i.test(key) && !key.includes('..')
  );
}
