import { computed, Service, signal } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'billetterie.theme';
const ORDER: ThemePreference[] = ['system', 'light', 'dark'];

const LABELS: Record<ThemePreference, string> = {
  system: 'Thème automatique (suit votre système). Cliquer pour passer au thème clair.',
  light: 'Thème clair. Cliquer pour passer au thème sombre.',
  dark: 'Thème sombre. Cliquer pour revenir au thème automatique.',
};

const ICONS: Record<ThemePreference, string> = {
  system: 'brightness_auto',
  light: 'light_mode',
  dark: 'dark_mode',
};

@Service()
export class ThemeService {
  private readonly preference = signal<ThemePreference>(this.load());

  readonly current = this.preference.asReadonly();
  readonly label = computed(() => LABELS[this.preference()]);
  readonly icon = computed(() => ICONS[this.preference()]);

  constructor() {
    this.apply(this.preference());
  }

  /** system -> light -> dark -> system */
  cycle(): void {
    const next = ORDER[(ORDER.indexOf(this.preference()) + 1) % ORDER.length] ?? 'system';
    this.preference.set(next);
    this.apply(next);
    this.save(next);
  }

  private apply(preference: ThemePreference): void {
    // The theme colors use light-dark(): color-scheme decides which side is used.
    document.documentElement.style.colorScheme =
      preference === 'system' ? 'light dark' : preference;
  }

  private load(): ThemePreference {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
      return 'system'; // storage unavailable
    }
  }

  private save(preference: ThemePreference): void {
    try {
      if (preference === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, preference);
      }
    } catch {
      // storage unavailable: the choice only lasts for this visit
    }
  }
}
