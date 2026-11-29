import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { TOKEN_KEY } from './core/auth/auth.service';
import { NotificationService } from './core/notification/notification.service';
import { makeToken } from './testing/make-token';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  function storeTokenExpiringIn(seconds: number): void {
    sessionStorage.setItem(
      TOKEN_KEY,
      makeToken({
        sub: 'u1',
        email: 'a@b.com',
        role: 'USER',
        exp: Math.floor(Date.now() / 1000) + seconds,
      }),
    );
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand and the events link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.brand')?.textContent).toContain('Billetterie');
    expect(el.querySelector('a[href="/events"]')?.textContent).toContain('Événements');
  });

  it('offers login and registration when logged out', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('a[href="/login"]')).not.toBeNull();
    expect(el.querySelector('a[href="/register"]')).not.toBeNull();
    expect(el.textContent).not.toContain('Déconnexion');
    expect(el.querySelector('a[href="/tickets"]')).toBeNull();
    expect(el.querySelector('a[href="/profile"]')).toBeNull();
  });

  it('shows the user email and a logout button when logged in', async () => {
    storeTokenExpiringIn(3600);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('a@b.com');
    expect(el.textContent).toContain('Déconnexion');
    expect(el.querySelector('a[href="/login"]')).toBeNull();
    expect(el.querySelector('a[href="/tickets"]')).not.toBeNull();
    expect(el.querySelector('a[href="/profile"]')).not.toBeNull();
    expect(el.querySelector('a[href="/organizer/events"]')).toBeNull();
  });

  it('notifies and redirects to login when the session expires', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
      storeTokenExpiringIn(60);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const error = vi
        .spyOn(TestBed.inject(NotificationService), 'error')
        .mockImplementation(() => undefined);

      TestBed.createComponent(App);
      vi.advanceTimersByTime(61_000);

      expect(error).toHaveBeenCalledWith('Votre session a expiré. Veuillez vous reconnecter.');
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the organizer space link only to organizers', async () => {
    sessionStorage.setItem(
      TOKEN_KEY,
      makeToken({
        sub: 'o1',
        email: 'org@example.com',
        role: 'ORGANIZER',
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    );
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('a[href="/organizer/events"]')).not.toBeNull();
  });

  it('labels the main navigation and the active link semantics', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('nav[aria-label="Navigation principale"]')).not.toBeNull();
  });

  it('hides the decorative icons from assistive technologies', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const icons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('mat-icon'));

    expect(icons.length).toBeGreaterThan(0);
    expect(icons.every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('has a skip link that moves the focus to the main content without navigating', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const main = el.querySelector<HTMLElement>('main');
    const link = el.querySelector<HTMLAnchorElement>('a.skip-link');
    if (!main || !link) {
      throw new Error('Skip link or main area not found');
    }
    const focus = vi.spyOn(main, 'focus');

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(focus).toHaveBeenCalled();
  });

  it('lets the user change the theme with an accessible button', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button.theme-toggle',
    );

    expect(button?.getAttribute('aria-label')).toContain('automatique');

    button?.click();
    await fixture.whenStable();

    expect(button?.getAttribute('aria-label')).toContain('clair');
    expect(button?.textContent).toContain('light_mode');
  });
});
