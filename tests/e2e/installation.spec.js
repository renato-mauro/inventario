import { devices, expect, test } from '@playwright/test';

const heading = (page, name) => page.getByRole('heading', { name, exact: true });
const continueButton = (page) => page.getByRole('button', { name: 'Continuar para o inventário' });

test('Android abre o roteiro correto e lembra que o usuário continuou', async ({ page, context }) => {
  await page.goto('./');
  await expect(heading(page, 'Instalar no Android')).toBeVisible();
  await expect(page.getByText('Instalar e criar atalho', { exact: true })).toBeVisible();
  await expect(page.getByText('Safari', { exact: true })).toHaveCount(0);
  await expect(heading(page, 'Locais')).toHaveCount(0);

  await continueButton(page).click();
  await expect(heading(page, 'Locais')).toBeVisible();
  const reopened = await context.newPage();
  await reopened.goto('./');
  await expect(heading(reopened, 'Locais')).toBeVisible();
  await expect(continueButton(reopened)).toHaveCount(0);
  await reopened.getByText('Instalar no celular', { exact: true }).click();
  await expect(reopened.getByText('Instalar e criar atalho', { exact: true })).toBeVisible();
});

test('Android usa o instalador nativo quando o navegador oferece o prompt', async ({ page }) => {
  await page.goto('./');
  await expect(heading(page, 'Instalar no Android')).toBeVisible();
  await page.evaluate(() => {
    const prompt = new Event('beforeinstallprompt', { cancelable: true });
    Object.defineProperty(prompt, 'prompt', { value: async () => ({ outcome: 'accepted' }) });
    window.dispatchEvent(prompt);
  });
  await page.getByRole('button', { name: 'Instalar aplicativo' }).click();
  await expect(heading(page, 'Locais')).toBeVisible();
  await page.reload();
  await expect(heading(page, 'Locais')).toBeVisible();
});

test('PWA aberta em modo standalone vai direto aos locais', async ({ page }) => {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => query === '(display-mode: standalone)' ? { matches: true } : matchMedia(query);
  });
  await page.goto('./');
  await expect(heading(page, 'Locais')).toBeVisible();
  await expect(continueButton(page)).toHaveCount(0);
});

test('inventário existente abre direto mesmo na primeira visita após a atualização', async ({ page }) => {
  await page.goto('./');
  await continueButton(page).click();
  await page.getByRole('button', { name: 'Novo local' }).click();
  await page.getByLabel('Nome do local').fill('Biblioteca');
  await page.getByRole('button', { name: 'Cadastrar' }).click();
  await expect(page.getByRole('link', { name: 'Biblioteca' })).toBeVisible();
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole('link', { name: 'Biblioteca' })).toBeVisible();
  await expect(continueButton(page)).toHaveCount(0);
});

test.describe('iPhone emulado no Chromium', () => {
  const { userAgent, viewport } = devices['iPhone 13'];
  test.use({ userAgent, viewport });

  test('mostra somente os passos de instalação pelo Safari', async ({ page }) => {
    await page.goto('./');
    await expect(heading(page, 'Instalar no iPhone')).toBeVisible();
    await expect(page.getByText('Compartilhar', { exact: true })).toBeVisible();
    await expect(page.getByText('Abrir como App da Web', { exact: true })).toBeVisible();
    await expect(page.getByText('Chrome', { exact: true })).toHaveCount(0);
    await continueButton(page).click();
    await expect(heading(page, 'Locais')).toBeVisible();
  });

  test('reconhece o modo standalone do iOS', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await page.goto('./');
    await expect(heading(page, 'Locais')).toBeVisible();
    await expect(continueButton(page)).toHaveCount(0);
  });
});

test.describe('computador', () => {
  const { userAgent, viewport } = devices['Desktop Chrome'];
  test.use({ userAgent, viewport, isMobile: false, hasTouch: false });

  test('abre a lista de locais na primeira visita', async ({ page }) => {
    await page.goto('./');
    await expect(heading(page, 'Locais')).toBeVisible();
    await expect(continueButton(page)).toHaveCount(0);
  });
});
