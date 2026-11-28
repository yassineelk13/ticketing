import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { NotificationService } from '../notification/notification.service';

const BENIGN_FRAGMENTS = ['ResizeObserver loop'];

function isBenign(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return BENIGN_FRAGMENTS.some((fragment) => message.includes(fragment));
}

/** Last safety net for unexpected errors. HTTP errors are already reported by the interceptor. */
@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly injector = inject(Injector);

  handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse || isBenign(error)) {
      return;
    }
    console.error(error);
    try {
      this.injector
        .get(NotificationService)
        .error('Une erreur inattendue est survenue. Rechargez la page si le problème continue.');
    } catch {
      // the notification itself failed: the console already has the error
    }
  }
}
