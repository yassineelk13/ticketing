import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { NotificationService } from '../notification/notification.service';
import { AppErrorHandler } from './app-error-handler';

describe('AppErrorHandler', () => {
  let messages: string[];
  let failNotification: boolean;
  let handler: ErrorHandler;

  beforeEach(() => {
    messages = [];
    failNotification = false;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        { provide: ErrorHandler, useClass: AppErrorHandler },
        {
          provide: NotificationService,
          useValue: {
            error: (message: string) => {
              if (failNotification) {
                throw new Error('snackbar failed');
              }
              messages.push(message);
            },
          },
        },
      ],
    });
    handler = TestBed.inject(ErrorHandler);
  });

  afterEach(() => vi.restoreAllMocks());

  it('logs an unexpected error and tells the user', () => {
    handler.handleError(new Error('boom'));

    expect(console.error).toHaveBeenCalled();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('erreur inattendue');
  });

  it('ignores HTTP errors, already reported by the interceptor', () => {
    handler.handleError(new HttpErrorResponse({ status: 503 }));

    expect(messages).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('ignores the harmless ResizeObserver notification', () => {
    handler.handleError('ResizeObserver loop completed with undelivered notifications.');

    expect(messages).toEqual([]);
  });

  it('does not throw when the notification itself fails', () => {
    failNotification = true;

    expect(() => handler.handleError(new Error('boom'))).not.toThrow();
  });
});
