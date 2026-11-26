import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const btn = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });
const heading = (page, name) => page.getByRole('heading', { name, exact: true });
const field = (page, name) => page.getByLabel(name, { exact: true });
const record = (page, name) => page.locator('article').filter({ has: heading(page, name) });

async function addLocal(page, name) {
  await btn(page, 'Novo local').click();
  await field(page, 'Nome do local').fill(name);
  await btn(page, 'Cadastrar').click();
  await expect(link(page, name)).toBeVisible();
}

async function addType(page, name) {
  await link(page, 'Adicionar tipo').click();
  await field(page, 'Nome do tipo').fill(name);
  await btn(page, 'Criar tipo e item').click();
  await expect(heading(page, name)).toBeVisible();
}

async function quantity(page, value) {
  const input = field(page, 'Quantidade total');
  await input.fill(String(value));
  await input.press('Enter');
}

async function addCode(page, value, success = true) {
  await field(page, 'Número patrimonial').fill(value);
  await btn(page, 'Adicionar patrimônio').click();
  if (success) await expect(page.getByText(`Patrimônio ${value} salvo.`, { exact: false })).toBeVisible();
}

async function download(page, button, extension) {
  const [file] = await Promise.all([page.waitForEvent('download'), btn(page, button).click()]);
  expect(file.suggestedFilename()).toMatch(new RegExp(`^inventario-.*\\.${extension}$`));
  return readFile(await file.path(), 'utf8');
}

async function confirm(page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function skipInstallGuide(page) {
  await btn(page, 'Continuar para o inventário').click();
}

test('cadastro, reutilização, integridade, edição, exclusão e restauração', async ({ page, context }) => {
  await page.goto('./');
  await skipInstallGuide(page);
  await expect(page.getByText('Cadastre o primeiro local para começar.')).toBeVisible();
  await addLocal(page, 'Sala D308');
  await btn(page, 'Novo local').click();
  await field(page, 'Nome do local').fill(' sala d308 ');
  await btn(page, 'Cadastrar').click();
  await expect(page.getByRole('alert')).toContainText('Já existe');
  await btn(page, 'Cancelar').click();
  await addLocal(page, 'Biblioteca');

  await field(page, 'Pesquisar locais').fill('d308');
  await expect(link(page, 'Biblioteca')).toHaveCount(0);
  await link(page, 'Sala D308').click();
  await link(page, 'Adicionar tipo').click();
  await expect(page.locator('article')).toHaveCount(8);
  for (const nome of ['Cadeira', 'Mesa', 'Projetor', 'Carteira', 'Quadro', 'Computador', 'CPU', 'Ar Condicionado']) {
    await expect(record(page, nome).getByRole('button', { name: 'Usar tipo' })).toBeVisible();
  }
  await record(page, 'Carteira').getByRole('button', { name: 'Usar tipo' }).click();
  await expect(heading(page, 'Carteira')).toBeVisible();
  await quantity(page, 30);
  await expect(page.getByText('0 de 30 unidade(s)', { exact: false })).toBeVisible();
  await addCode(page, '001245');
  await addCode(page, '001246');
  await quantity(page, 1);
  await expect(page.getByRole('alert')).toContainText('Remova patrimônios');
  await expect(field(page, 'Quantidade total')).toHaveValue('30');
  await btn(page, 'Aumentar quantidade').click();
  await expect(page.getByText('2 de 31 unidade(s)', { exact: false })).toBeVisible();
  await btn(page, 'Diminuir quantidade').click();
  await expect(page.getByText('2 de 30 unidade(s)', { exact: false })).toBeVisible();
  await page.locator('article').filter({ hasText: '001246' }).getByRole('button', { name: 'Corrigir' }).click();
  await field(page, 'Corrigir número patrimonial').fill('001247');
  await btn(page, 'Salvar patrimônio').click();
  await expect(page.getByText('001247', { exact: true })).toBeVisible();
  await link(page, 'Voltar ao local').click();

  await link(page, 'Adicionar tipo').click();
  await record(page, 'Projetor').getByRole('button', { name: 'Usar tipo' }).click();
  await expect(heading(page, 'Projetor')).toBeVisible();
  await expect(field(page, 'Quantidade total')).toHaveValue('1');
  await link(page, 'Voltar ao local').click();
  await link(page, 'Adicionar tipo').click();
  await expect(record(page, 'Carteira').getByRole('link', { name: 'Abrir item' })).toBeVisible();
  await expect(record(page, 'Carteira').getByRole('button', { name: 'Usar tipo' })).toHaveCount(0);
  await field(page, 'Nome do tipo').fill('CARTEIRA');
  await btn(page, 'Criar tipo e item').click();
  await expect(page.getByRole('alert')).toContainText('Já existe');
  await link(page, 'Locais').click();

  await link(page, 'Biblioteca').click();
  await link(page, 'Adicionar tipo').click();
  await record(page, 'Carteira').getByRole('button', { name: 'Usar tipo' }).click();
  await expect(heading(page, 'Carteira')).toBeVisible();
  await addCode(page, '001245', false);
  await expect(page.getByRole('alert')).toContainText('Sala D308 (Carteira)');
  await link(page, 'Voltar ao local').click();
  await link(page, 'Adicionar tipo').click();
  await record(page, 'Carteira').getByRole('button', { name: 'Renomear' }).click();
  await field(page, 'Novo nome do tipo').fill('Carteira escolar');
  await btn(page, 'Salvar nome').click();
  await expect(heading(page, 'Carteira escolar')).toBeVisible();

  await page.reload();
  await expect(heading(page, 'Carteira escolar')).toBeVisible();
  const reopened = await context.newPage();
  await reopened.goto('./');
  await expect(record(reopened, 'Sala D308')).toContainText('31 objeto(s)');
  await reopened.close();
  await link(page, 'Dados').click();
  const backup = await download(page, 'Exportar backup JSON', 'json');
  const json = JSON.parse(backup);
  expect(json.version).toBe(1);
  expect(json.locais).toHaveLength(2);
  expect(json.tipos).toHaveLength(8);
  expect(json.tipos).toContainEqual({ id: expect.any(String), nome: 'CPU' });
  expect(json.itens).toHaveLength(3);
  expect(json.itens.find(({ quantidade }) => quantidade === 30).patrimonios).toEqual(['001245', '001247']);
  const csv = await download(page, 'Exportar relatório CSV', 'csv');
  expect(csv).toContain('\uFEFFLocal;Tipo;Quantidade;');
  expect(csv).toContain('"Sala D308";"Carteira escolar";30;2;28;"[""001245"",""001247""]"');

  await link(page, 'Locais').click();
  await record(page, 'Biblioteca').getByRole('button', { name: 'Renomear' }).click();
  await field(page, 'Novo nome do local').fill('Sala de leitura');
  await btn(page, 'Salvar nome').click();
  await record(page, 'Sala de leitura').getByRole('button', { name: 'Excluir', exact: true }).click();
  await confirm(page);
  await expect(link(page, 'Sala de leitura')).toHaveCount(0);
  await link(page, 'Sala D308').click();
  await record(page, 'Projetor').getByRole('button', { name: 'Excluir item' }).click();
  await confirm(page);
  await link(page, 'Adicionar tipo').click();
  await record(page, 'Projetor').getByRole('button', { name: 'Excluir', exact: true }).click();
  await confirm(page);
  await expect(heading(page, 'Projetor')).toHaveCount(0);

  await link(page, 'Dados').click();
  const file = field(page, 'Arquivo de backup');
  const invalid = structuredClone(json);
  invalid.itens[0].localId = 'inexistente';
  await file.setInputFiles({ name: 'invalido.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid)) });
  await expect(page.getByRole('alert')).toContainText('local ou tipo inexistente');
  await expect(btn(page, 'Substituir inventário')).toHaveCount(0);
  expect(JSON.parse(await download(page, 'Exportar backup JSON', 'json')).itens).toHaveLength(1);

  await file.setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByText('2 local(is), 8 tipo(s) e 3 item(ns).')).toBeVisible();
  await btn(page, 'Substituir inventário').click();
  await confirm(page);
  await expect(page.getByRole('status').filter({ hasText: 'Backup restaurado.' })).toBeVisible();
  const restored = JSON.parse(await download(page, 'Exportar backup JSON', 'json'));
  expect(restored.locais).toEqual(json.locais);
  expect(restored.tipos).toEqual(json.tipos);
  expect(restored.itens).toEqual(json.itens);
});

test('build de produção funciona offline sob subdiretório com assets e manifesto locais', async ({ page, context }) => {
  await page.goto('./');
  await skipInstallGuide(page);
  await expect(page.getByText('Cadastre o primeiro local para começar.')).toBeVisible();
  const { manifest, cached, scope } = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
    const manifest = await (await fetch(document.querySelector('link[rel="manifest"]').href)).json();
    const cached = await Promise.all((await caches.keys()).map(async (key) => {
      const cache = await caches.open(key);
      return (await cache.keys()).map(({ url }) => url);
    }));
    return { manifest, cached: cached.flat(), scope: new URL(registration.scope).pathname };
  });
  expect(manifest).toMatchObject({
    lang: 'pt-BR', display: 'standalone', start_url: '/escola/inventario/', scope: '/escola/inventario/',
  });
  expect(scope).toBe('/escola/inventario/');
  expect(cached.some((url) => url.includes('barcode-decoder-'))).toBe(true);
  expect(cached.some((url) => url.includes('.woff2'))).toBe(true);
  expect(cached.some((url) => url.includes('maskable-512.png'))).toBe(true);

  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => { throw new DOMException('', 'NotAllowedError'); },
    });
  });
  await context.setOffline(true);
  const response = await page.reload();
  expect(response.fromServiceWorker()).toBe(true);
  await addLocal(page, 'Laboratório');
  await link(page, 'Laboratório').click();
  await addType(page, 'Bancada');
  await quantity(page, 6);
  await expect(page.getByText('0 de 6 unidade(s)', { exact: false })).toBeVisible();
  await btn(page, 'Abrir câmera').click();
  await expect(page.getByRole('alert')).toContainText('Acesso à câmera negado');
  await addCode(page, '000070');
  await page.reload();
  await expect(page.getByText('000070', { exact: true })).toBeVisible();
  await link(page, 'Dados').click();
  const backup = await download(page, 'Exportar backup JSON', 'json');
  expect(JSON.parse(backup).itens[0]).toMatchObject({ quantidade: 6, patrimonios: ['000070'] });
  await field(page, 'Arquivo de backup').setInputFiles({
    name: 'offline.json', mimeType: 'application/json', buffer: Buffer.from(backup),
  });
  await btn(page, 'Substituir inventário').click();
  await confirm(page);
  await expect(page.getByText('Backup restaurado.')).toBeVisible();
});

test('lê Code 39 de vídeo sintético, ignora quadros repetidos e libera a mídia', async ({ page, context }) => {
  await page.addInitScript(() => {
    const patterns = { '*': 0x094, 0: 0x034, 1: 0x121, 2: 0x061 };
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 220;
    const ctx = canvas.getContext('2d');
    function draw(code) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#000';
      let x = 25;
      for (const char of '*' + code + '*') {
        for (let bar = 0; bar < 9; bar++) {
          const width = (patterns[char] & (1 << (8 - bar))) ? 12 : 4;
          if (bar % 2 === 0) ctx.fillRect(x, 30, width, 160);
          x += width;
        }
        x += 4;
      }
    }
    window.testBarcode = { draw, tracks: [] };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        const stream = canvas.captureStream(24);
        window.testBarcode.tracks.push(...stream.getVideoTracks());
        draw('001');
        return stream;
      },
    });
  });
  await page.goto('./');
  await skipInstallGuide(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await addLocal(page, 'Sala de teste');
  await link(page, 'Sala de teste').click();
  await addType(page, 'Material');
  await quantity(page, 2);
  await expect(page.getByText('0 de 2 unidade(s)', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => window.testBarcode.tracks.length)).toBe(0);
  await btn(page, 'Abrir câmera').click();
  await expect(page.getByText('Patrimônio 001 salvo.', { exact: true })).toBeVisible();
  await page.evaluate(() => {
    let frames = 0;
    return new Promise((resolve) => {
      function frame() {
        window.testBarcode.draw('001');
        if (++frames < 30) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  });
  await expect(page.getByText('1 de 2 unidade(s)', { exact: false })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.evaluate(() => window.testBarcode.draw('002'));
  await expect(page.getByText('Patrimônio 002 salvo. Limite atingido.')).toBeVisible();
  await expect(btn(page, 'Fechar câmera')).toHaveCount(0);
  expect(await page.evaluate(() => window.testBarcode.tracks.map(({ readyState }) => readyState))).toEqual(['ended']);

  await btn(page, 'Aumentar quantidade').click();
  await btn(page, 'Abrir câmera').click();
  await expect(page.getByRole('alert')).toContainText('Patrimônio já registrado em Sala de teste');
  await link(page, 'Voltar ao local').click();
  expect(await page.evaluate(() => window.testBarcode.tracks.map(({ readyState }) => readyState))).toEqual(['ended', 'ended']);
});
