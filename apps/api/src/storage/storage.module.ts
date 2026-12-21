import { Global, Module } from '@nestjs/common';
import { FileStorage } from './file-storage.js';
import { LocalDiskStorage } from './local-disk-storage.js';

/**
 * Other modules ask for FileStorage and get the disk version today.
 * For AWS S3 later: useClass: S3Storage.
 */
@Global()
@Module({
  providers: [{ provide: FileStorage, useClass: LocalDiskStorage }],
  exports: [FileStorage],
})
export class StorageModule {}
