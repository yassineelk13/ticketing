import { expect, test } from '@playwright/test';
import { installFakeApi } from './fake-api';

// false (default): the API is simulated in the browser. true: the real stack (docker compose up).
const REAL_API = process.env['E2E_REAL_API'] === 'true';
const EVENT_TITLE = 'Concert Gnawa'; // must exist in the real database too

test('a visitor registers, logs in, reserves a place and sees the ticket status update', async ({
  page,
}) => {
  if (!REAL_API) {
    await installFakeApi(page);
  }
  const email = `e2e.${Date.now()}@example.com`;
  const password = 'password123';

  await test.step('register', async () => {
    await page.goto('/register');
    await page.getByLabel('Prénom').fill('Aya');
    await page.getByLabel(/^Nom/).fill('Benali');
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe').fill(password);
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText('Compte créé')).toBeVisible();
  });

  await test.step('log in', async () => {
    await page.getByLabel('Adresse e-mail').fill(email);
    await page.getByLabel('Mot de passe').fill(password);
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
  });

  await test.step('open an event and reserve a place', async () => {
    await page
      .locator('app-event-card', { hasText: EVENT_TITLE })
      .getByRole('link', { name: 'Voir le détail' })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible();

    await page.getByRole('button', { name: 'Réserver une place' }).click();
    await expect(page.getByText('Place réservée.')).toBeVisible();
  });

  await test.step('follow the ticket status on the my tickets page', async () => {
    await page.getByRole('link', { name: 'Voir mes billets' }).click();
    await expect(page).toHaveURL(/\/tickets$/);

    const ticket = page.locator('.ticket-card', { hasText: EVENT_TITLE }).first();
    if (!REAL_API) {
      await expect(ticket).toContainText('En attente de paiement');
    }
    // The real payment is simulated and refuses about 20 % of the tickets: both outcomes are valid.
    await expect(ticket).toContainText(/Payé|Annulé/, { timeout: 20_000 });
  });
});
