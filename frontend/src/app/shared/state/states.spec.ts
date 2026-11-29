import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';
import { LoadingState } from './loading-state';

@Component({
  imports: [ErrorState],
  template: `
    <app-error-state message="Boom" [retryable]="retryable()" (retry)="retries.set(retries() + 1)">
      <a class="extra" href="/somewhere">Autre action</a>
    </app-error-state>
  `,
})
class ErrorHost {
  readonly retryable = signal(true);
  readonly retries = signal(0);
}

@Component({
  imports: [EmptyState],
  template: `
    <app-empty-state message="Rien ici">
      <a class="extra" href="/somewhere">Agir</a>
    </app-empty-state>
  `,
})
class EmptyHost {}

const rootOf = (fixture: { nativeElement: HTMLElement }): HTMLElement => fixture.nativeElement;

describe('LoadingState', () => {
  it('shows a default message in a polite live region', () => {
    const fixture = TestBed.createComponent(LoadingState);
    fixture.detectChanges();
    expect(rootOf(fixture).querySelector('[role="status"]')?.textContent).toContain('Chargement…');
  });

  it('shows the message it is given', () => {
    const fixture = TestBed.createComponent(LoadingState);
    fixture.componentRef.setInput('message', 'Chargement des billets…');
    fixture.detectChanges();
    expect(rootOf(fixture).textContent).toContain('Chargement des billets…');
  });
});

describe('ErrorState', () => {
  it('shows the message, the projected actions and a retry button that emits', async () => {
    const fixture = TestBed.createComponent(ErrorHost);
    await fixture.whenStable();
    const root = rootOf(fixture);

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Boom');
    expect(root.querySelector('a.extra')).not.toBeNull();

    root.querySelector<HTMLButtonElement>('button.retry')?.click();
    expect(fixture.componentInstance.retries()).toBe(1);
  });

  it('hides the retry button when the error cannot be retried', async () => {
    const fixture = TestBed.createComponent(ErrorHost);
    fixture.componentInstance.retryable.set(false);
    await fixture.whenStable();
    const root = rootOf(fixture);

    expect(root.querySelector('button.retry')).toBeNull();
    expect(root.querySelector('a.extra')).not.toBeNull();
  });
});

describe('EmptyState', () => {
  it('shows the message and the projected action', async () => {
    const fixture = TestBed.createComponent(EmptyHost);
    await fixture.whenStable();
    const root = rootOf(fixture);

    expect(root.querySelector('[role="status"]')?.textContent).toContain('Rien ici');
    expect(root.querySelector('a.extra')).not.toBeNull();
  });

  it('hides the decorative icon from assistive technologies', async () => {
    const fixture = TestBed.createComponent(EmptyHost);
    await fixture.whenStable();

    const icon = (fixture.nativeElement as HTMLElement).querySelector('mat-icon');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
  });
});
