import Dexie from 'dexie';
import { chaveNome, registroNome } from './validation.js';

const tiposIniciais = [
  'Cadeira', 'Mesa', 'Projetor', 'Carteira', 'Quadro', 'Computador', 'CPU', 'Ar Condicionado',
];

export const db = new Dexie('inventario-patrimonial');
db.version(1).stores({
  locais: 'id,&chave',
  tipos: 'id,&chave',
  itens: 'id,localId,tipoId,&[localId+tipoId],*patrimonios',
});

export function idNovo() {
  if (!globalThis.crypto?.randomUUID) throw new Error('Abra o inventário em HTTPS ou localhost.');
  return crypto.randomUUID();
}

function incluirTiposIniciais(tipos, nomes) {
  return tipos.bulkAdd(nomes.map((nome) => ({ ...registroNome(idNovo(), nome), preCadastrado: true })));
}

db.on('populate', (transacao) => incluirTiposIniciais(transacao.table('tipos'), tiposIniciais));

db.version(2).upgrade(async (transacao) => {
  const tipos = transacao.table('tipos');
  const cadastrados = await tipos.toArray();
  // Alguns bancos da versão 1 já receberam o catálogo na criação.
  if (cadastrados.some(({ preCadastrado }) => preCadastrado)) return;
  const chaves = new Set(cadastrados.map(({ chave }) => chave));
  const faltantes = tiposIniciais.filter((nome) => !chaves.has(chaveNome(nome)));
  if (faltantes.length) await incluirTiposIniciais(tipos, faltantes);
});
