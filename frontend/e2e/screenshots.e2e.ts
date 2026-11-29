import { expect, test } from '@playwright/test';
import { installFakeApi, type FakeApi, type Role } from './fake-api';

// Generates the README screenshots. Run on demand, never in the normal test run:
//   $env:SCREENSHOTS = 'true'; npx playwright test screenshots
test.skip(process.env['SCREENSHOTS'] !== 'true', 'Only runs when SCREENSHOTS=true');

const OUTPUT = '../docs/screenshots';

interface Shot {
  file: string;
  path: string;
  scheme: 'light' | 'dark';
  width: number;
  height: number;
  role?: Role;
  prepare?: (api: FakeApi) => void;
}

const desktop = { width: 1280, height: 900 };
const mobile = { width: 390, height: 844 };

const SHOTS: Shot[] = [
  { file: 'events-light', path: '/events', scheme: 'light', ...desktop },
  { file: 'events-dark', path: '/events', scheme: 'dark', ...desktop },
  { file: 'event-detail-light', path: '/events/evt-gnawa', scheme: 'light', ...desktop },
  {
    file: 'tickets-dark',
    path: '/tickets',
    scheme: 'dark',
    role: 'USER',
    ...desktop,
    prepare: (api) => {
      api.addTicket('evt-gnawa', 'PAID');
      api.addTicket('evt-meetup', 'RESERVED');
      api.addTicket('evt-rap', 'CANCELLED');
    },
  },
  {
    file: 'organizer-form-light',
    path: '/organizer/events/new',
    scheme: 'light',
    role: 'ORGANIZER',
    ...desktop,
  },
  { file: 'events-mobile', path: '/events', scheme: 'light', ...mobile },
];

for (const shot of SHOTS) {
  test(`screenshot: ${shot.file}`, async ({ page }) => {
    await page.setViewportSize({ width: shot.width, height: shot.height });
    await page.emulateMedia({ colorScheme: shot.scheme, reducedMotion: 'reduce' });
    const api = await installFakeApi(page, { autoPay: false });
    if (shot.role) {
      await api.signIn(shot.role);
    }
    shot.prepare?.(api);

    await page.goto(shot.path);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('app-loading-state')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);

    await page.screenshot({ path: `${OUTPUT}/${shot.file}.png` });
  });
}
