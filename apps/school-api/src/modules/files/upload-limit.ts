import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { catchError, Observable, throwError } from 'rxjs';
import { AppException } from '@app/common';
import { storageConfig, StorageConfig } from '../../config/configuration';
import { MEDIA_MAX_MB } from './files.service';

const BYTES_PER_MB = 1024 * 1024;

export const uploadCeilingMb = (storage: Pick<StorageConfig, 'maxFileMb'>): number =>
  Math.max(storage.maxFileMb, MEDIA_MAX_MB);

export const uploadLimitBytes = (storage: Pick<StorageConfig, 'maxFileMb'>): number =>
  uploadCeilingMb(storage) * BYTES_PER_MB + 1;

@Injectable()
export class FileTooLargeInterceptor implements NestInterceptor {
  constructor(@Inject(storageConfig.KEY) private readonly storage: StorageConfig) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError((error: unknown) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? AppException.badRequest(`The file is larger than ${uploadCeilingMb(this.storage)} MB`, 'FILE_TOO_LARGE')
              : error,
          ),
        ),
      );
  }
}
