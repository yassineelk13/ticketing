import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { installFakeApi, type FakeApi, type Role } from './fake-api';

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

interface PageCase {
  name: string;
  path: string;
  role?: Role;
  prepare?: (api: FakeApi) => void;
}

const PAGES: PageCase[] = [
  { name: 'events list', path: '/events' },
  { name: 'event detail', path: '/events/evt-gnawa' },
  { name: 'login', path: '/login' },
  { name: 'register', path: '/register' },
  { name: 'not found', path: '/nothing-here' },
  {
    name: 'my tickets',
    path: '/tickets',
    role: 'USER',
    prepare: (api) => {
      api.addTicket('evt-gnawa', 'PAID');
      api.addTicket('evt-gnawa', 'RESERVED');
      api.addTicket('evt-rap', 'CANCELLED');
    },
  },
  { name: 'profile', path: '/profile', role: 'USER' },
  { name: 'organizer events', path: '/organizer/events', role: 'ORGANIZER' },
  { name: 'event form (create)', path: '/organizer/events/new', role: 'ORGANIZER' },
  { name: 'event form (edit)', path: '/organizer/events/evt-gnawa/edit', role: 'ORGANIZER' },
];

const MOBILE_PAGES = ['events list', 'event detail', 'my tickets', 'login'];

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800, pages: PAGES },
  {
    name: 'mobile',
    width: 390,
    height: 844,
    pages: PAGES.filter((pageCase) => MOBILE_PAGES.includes(pageCase.name)),
  },
];

const SCHEMES = ['light', 'dark'] as const;

function summarize(violations: Violation[]): string[] {
  return violations.map(
    (violation) =>
      `${violation.id} (${violation.impact ?? 'n/a'}): ${violation.help} - ${violation.nodes.length} element(s), e.g. ${String(violation.nodes[0]?.target)}`,
  );
}

for (const viewport of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    for (const pageCase of viewport.pages) {
      test(`${pageCase.name}: no detectable accessibility issue (${viewport.name}, ${scheme})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        // Reduced motion avoids measuring colours in the middle of a transition.
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        const api = await installFakeApi(page, { autoPay: false });
        if (pageCase.role) {
          await api.signIn(pageCase.role);
        }
        pageCase.prepare?.(api);

        await page.goto(pageCase.path);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('app-loading-state')).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();

        expect(summarize(results.violations)).toEqual([]);
      });
    }
  }
}

test('keyboard: the skip link is the first stop and moves the focus to the content', async ({
  page,
}) => {
  await installFakeApi(page);
  await page.goto('/events');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();

  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/\/events$/);
});
