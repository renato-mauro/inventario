import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { beforeEach, after, test } from 'node:test';
import Dexie from 'dexie';
import { db } from '../../src/services/database.js';
import * as inventory from '../../src/services/inventory.js';
import { lerBackup, restaurarBackup, serializarCSV, serializarJSON, snapshot } from '../../src/services/backup.js';
import { chaveNome, registroNome } from '../../src/services/validation.js';

const empty = () => ({ version: 1, exportadoEm: '2026-11-26T21:00:00.000Z', locais: [], tipos: [], itens: [] });
const publicData = ({ locais, tipos, itens }) => ({ locais, tipos, itens });
beforeEach(() => restaurarBackup(empty()));
after(() => db.delete());

async function seed() {
  const localId = await inventory.salvarLocal('Sala D308');
  const id = await inventory.adicionarItem(localId, { nome: 'Carteira' });
  return { localId, id, tipoId: (await db.itens.get(id)).tipoId };
}

test('preenche bancos novos e preserva exclusões e restauração após reabrir', async () => {
  await db.delete();
  await db.open();
  const inicial = await snapshot();
  assert.deepEqual(inicial.locais, []);
  assert.deepEqual(inicial.itens, []);
  assert.deepEqual(inicial.tipos.map(({ nome }) => nome).sort(),
    ['Ar Condicionado', 'CPU', 'Cadeira', 'Carteira', 'Computador', 'Mesa', 'Projetor', 'Quadro']);
  const cpu = inicial.tipos.find(({ nome }) => nome === 'CPU');
  assert.deepEqual(Object.keys(cpu), ['id', 'nome']);
  await inventory.excluirTipo(cpu.id);

  db.close();
  await db.open();
  assert.equal(await db.tipos.count(), 7);
  assert.equal(await db.tipos.get(cpu.id), undefined);
  await restaurarBackup(empty());
  db.close();
  await db.open();
  assert.equal(await db.tipos.count(), 0);
});

async function criarBancoV1({ locais = [], tipos = [], itens = [] }) {
  await db.delete();
  const anterior = new Dexie(db.name);
  anterior.version(1).stores({
    locais: 'id,&chave',
    tipos: 'id,&chave',
    itens: 'id,localId,tipoId,&[localId+tipoId],*patrimonios',
  });
  try {
    await anterior.transaction('rw', anterior.locais, anterior.tipos, anterior.itens, async () => {
      await anterior.locais.bulkAdd(locais);
      await anterior.tipos.bulkAdd(tipos);
      await anterior.itens.bulkAdd(itens);
    });
  } finally {
    anterior.close();
  }
  await db.open();
}

test('migra um catálogo anterior vazio para os oito tipos iniciais', async () => {
  await criarBancoV1({});
  const { locais, tipos, itens } = await snapshot();
  assert.equal(tipos.length, 8);
  assert.deepEqual(locais, []);
  assert.deepEqual(itens, []);
});

test('migra os tipos faltantes uma única vez sem duplicar nomes nem alterar itens', async () => {
  const local = registroNome(crypto.randomUUID(), 'Sala D308');
  const tipo = registroNome(crypto.randomUUID(), 'cAdEiRa');
  const outroTipo = registroNome(crypto.randomUUID(), 'Estante');
  const item = { id: crypto.randomUUID(), localId: local.id, tipoId: tipo.id, quantidade: 3, patrimonios: ['001'] };
  await criarBancoV1({ locais: [local], tipos: [tipo, outroTipo], itens: [item] });

  const migrado = await snapshot();
  assert.deepEqual(migrado.locais, [{ id: local.id, nome: local.nome }]);
  assert.deepEqual(migrado.itens, [item]);
  assert.equal(migrado.tipos.length, 9);
  assert.deepEqual(migrado.tipos.filter(({ nome }) => chaveNome(nome) === 'cadeira'), [{ id: tipo.id, nome: tipo.nome }]);
  assert.ok(migrado.tipos.some(({ id, nome }) => id === outroTipo.id && nome === outroTipo.nome));
  const mesa = migrado.tipos.find(({ nome }) => nome === 'Mesa');
  await inventory.excluirTipo(mesa.id);

  db.close();
  await db.open();
  assert.deepEqual((await snapshot()).tipos, migrado.tipos.filter(({ id }) => id !== mesa.id));
});

test('preserva um catálogo inicial da versão anterior que já foi personalizado', async () => {
  const cadeira = { ...registroNome(crypto.randomUUID(), 'Cadeira'), preCadastrado: true };
  const alterado = registroNome(crypto.randomUUID(), 'Mesa de reunião');
  await criarBancoV1({ tipos: [cadeira, alterado] });
  assert.deepEqual((await db.tipos.toArray()).map(({ nome }) => nome).sort(), ['Cadeira', 'Mesa de reunião']);
});

test('normaliza espaços, caixa e Unicode para impedir nomes equivalentes', async () => {
  assert.equal(chaveNome(' Sala A\u0301 '), chaveNome('sala á'));
  const local = await inventory.salvarLocal(' Sala A\u0301 ');
  assert.equal((await db.locais.get(local)).nome, 'Sala A\u0301');
  await assert.rejects(inventory.salvarLocal('sala á'), /esse nome/);
  await inventory.adicionarItem(local, { nome: ' Café ' });
  await assert.rejects(inventory.adicionarItem(local, { nome: 'CAFE\u0301' }), /esse nome/);
  await assert.rejects(inventory.adicionarItem(crypto.randomUUID(), { nome: 'Órfão' }), /removido/);
  assert.equal(await db.tipos.count(), 1);
});

test('mantém vínculos, quantidade e unicidade global inclusive em gravações concorrentes', async () => {
  const { localId, id, tipoId } = await seed();
  assert.equal(await inventory.adicionarItem(localId, { tipoId }), id);
  const outro = await inventory.salvarLocal('Biblioteca');
  const outroItem = await inventory.adicionarItem(outro, { tipoId });
  await inventory.alterarQuantidade(id, 30);
  await inventory.salvarPatrimonio(id, ' 001245 ');
  await assert.rejects(inventory.salvarPatrimonio(outroItem, '001245'), /Sala D308 \(Carteira\)/);
  const races = await Promise.allSettled([
    inventory.salvarPatrimonio(outroItem, '001246'), inventory.salvarPatrimonio(id, ' 001246 '),
  ]);
  assert.equal(races.filter(({ status }) => status === 'fulfilled').length, 1);
  await inventory.salvarPatrimonio(id, '001247');
  await assert.rejects(inventory.alterarQuantidade(id, 1), /Remova patrimônios/);
  await assert.rejects(inventory.alterarQuantidade(id, 1.5), /inteira positiva/);
  assert.equal((await db.itens.get(id)).quantidade, 30);
  await inventory.salvarPatrimonio(id, '001248', '001247');
  assert.deepEqual((await db.itens.get(id)).patrimonios.slice(-1), ['001248']);
  await inventory.removerPatrimonio(id, '001248');
  await assert.rejects(inventory.excluirTipo(tipoId), /em uso/);
  await inventory.excluirItem(outroItem);
  await inventory.excluirLocal(localId);
  assert.equal(await db.itens.count(), 0);
  assert.equal(await db.tipos.count(), 1);
  await inventory.excluirTipo(tipoId);
  assert.equal(await db.tipos.count(), 0);
});

test('JSON é reversível, inclui tipos sem uso e omite campos internos', async () => {
  const { id, localId, tipoId } = await seed();
  await inventory.salvarPatrimonio(id, ' 001245 ');
  await inventory.renomearTipo(tipoId, 'Carteira escolar');
  await inventory.adicionarItem(localId, { nome: 'Projetor' });
  const projetor = await db.tipos.where('chave').equals('projetor').first();
  await inventory.excluirItem((await db.itens.where({ tipoId: projetor.id }).first()).id);
  const original = await snapshot();
  const json = serializarJSON(original);
  assert.ok(!json.includes('"chave"'));
  assert.equal(original.itens[0].patrimonios[0], '001245');
  assert.equal(original.tipos.length, 2);
  await restaurarBackup(empty());
  await restaurarBackup(lerBackup('\uFEFF' + json));
  assert.deepEqual(publicData(await snapshot()), publicData(original));
});

test('rejeita backups inválidos antes de tocar no banco', async () => {
  const { id } = await seed();
  await inventory.salvarPatrimonio(id, '001');
  const original = await snapshot();
  const invalid = [
    [d => { d.version = 2; }, /Versão/],
    [d => { d.exportadoEm = 'ontem'; }, /Data/],
    [d => { delete d.tipos; }, /conter locais/],
    [d => { d.locais[0].id = 'ruim'; }, /UUID/],
    [d => { d.itens[0].tipoId = crypto.randomUUID(); }, /inexistente/],
    [d => { d.itens[0].quantidade = Number.MAX_SAFE_INTEGER + 1; }, /positiva/],
    [d => { d.itens[0].patrimonios.push('002'); }, /Remova/],
    [d => { d.itens[0].patrimonios = [1]; }, /número patrimonial/],
    [d => { d.itens[0].patrimonios = ['001', ' 001 ']; d.itens[0].quantidade = 2; }, /repetidos/],
    [d => { d.itens.push({ ...d.itens[0], id: crypto.randomUUID() }); }, /mesmo tipo/],
    [d => { d.locais.push({ ...d.locais[0], id: crypto.randomUUID(), nome: ' SALA D308 ' }); }, /nomes repetidos/],
    [d => { d.locais.push({ ...d.locais[0], nome: 'Outra sala' }); }, /IDs repetidos/],
  ];
  for (const [corrupt, expected] of invalid) {
    const broken = structuredClone(original);
    corrupt(broken);
    assert.throws(() => restaurarBackup(broken), expected);
  }
  assert.throws(() => lerBackup('{'), /não contém JSON/);
  assert.deepEqual(publicData(await snapshot()), publicData(original));
});

test('restauração reverte as três coleções se uma gravação falhar', async () => {
  await seed();
  const original = await snapshot();
  const next = structuredClone(original);
  next.locais[0].nome = 'Outro nome';
  const fail = () => { throw new Error('Falha simulada'); };
  db.itens.hook('creating', fail);
  try {
    await assert.rejects(restaurarBackup(next), /Falha simulada/);
  } finally {
    db.itens.hook('creating').unsubscribe(fail);
  }
  assert.deepEqual(publicData(await snapshot()), publicData(original));
});

test('CSV tem BOM, separador, contagens, escape e proteção de fórmulas', async () => {
  const { id, localId, tipoId } = await seed();
  await inventory.salvarLocal('=1+1', localId);
  await inventory.renomearTipo(tipoId, 'Carteira;"A"\nB');
  await inventory.alterarQuantidade(id, 3);
  await inventory.salvarPatrimonio(id, '001;002');
  const csv = serializarCSV(await snapshot());
  assert.equal(csv,
    '\uFEFFLocal;Tipo;Quantidade;Quantidade identificada;Quantidade sem identificação;Patrimônios\r\n' +
    '"\'=1+1";"Carteira;""A""\nB";3;1;2;"[""001;002""]"\r\n');
});
