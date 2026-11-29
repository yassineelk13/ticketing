import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

const KEY = 'billetterie.theme';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
  });

  const create = (): ThemeService => TestBed.inject(ThemeService);

  it('follows the system setting by default', () => {
    const service = create();

    expect(service.current()).toBe('system');
    expect(document.documentElement.style.colorScheme).toBe('light dark');
  });

  it('cycles system, light, dark, then back to system', () => {
    const service = create();

    service.cycle();
    expect(service.current()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');

    service.cycle();
    expect(service.current()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    service.cycle();
    expect(service.current()).toBe('system');
    expect(document.documentElement.style.colorScheme).toBe('light dark');
  });

  it('remembers an explicit choice and forgets it when back to automatic', () => {
    const service = create();

    service.cycle();
    expect(localStorage.getItem(KEY)).toBe('light');

    service.cycle();
    service.cycle();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('restores the saved choice at startup', () => {
    localStorage.setItem(KEY, 'dark');

    const service = create();

    expect(service.current()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('ignores an invalid saved value', () => {
    localStorage.setItem(KEY, 'purple');

    expect(create().current()).toBe('system');
  });

  it('exposes a different icon and label for each state', () => {
    const service = create();
    const seen = new Set<string>();

    for (let i = 0; i < 3; i++) {
      seen.add(`${service.icon()}|${service.label()}`);
      service.cycle();
    }

    expect(seen.size).toBe(3);
  });
});
