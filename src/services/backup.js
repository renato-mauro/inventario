import { db } from './database.js';
import { validarBackup } from './validation.js';

const nomePublico = ({ id, nome }) => ({ id, nome });
const itemPublico = ({ id, localId, tipoId, quantidade, patrimonios }) =>
  ({ id, localId, tipoId, quantidade, patrimonios });

export async function consultarInventario() {
  return db.transaction('r', db.locais, db.tipos, db.itens, async () => {
    const [locais, tipos, itens] = await Promise.all([
      db.locais.toArray(), db.tipos.toArray(), db.itens.toArray(),
    ]);
    return { locais, tipos, itens };
  });
}

export async function snapshot() {
  const { locais, tipos, itens } = await consultarInventario();
  return {
    version: 1, exportadoEm: new Date().toISOString(),
    locais: locais.map(nomePublico), tipos: tipos.map(nomePublico), itens: itens.map(itemPublico),
  };
}

export function serializarJSON(dados) {
  return JSON.stringify(dados, null, 2) + '\n';
}

export function lerBackup(conteudo) {
  let dados;
  try {
    dados = JSON.parse(conteudo.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('O arquivo não contém JSON válido.');
  }
  return validarBackup(dados);
}

export function restaurarBackup(dados) {
  const { locais, tipos, itens } = validarBackup(dados);
  return db.transaction('rw', db.locais, db.tipos, db.itens, async () => {
    await db.itens.clear();
    await db.locais.clear();
    await db.tipos.clear();
    await db.locais.bulkAdd(locais);
    await db.tipos.bulkAdd(tipos);
    await db.itens.bulkAdd(itens);
  });
}

function campoCSV(valor) {
  const inicial = valor.charCodeAt(0);
  const formula = /^\s*[=+\-@＝＋－＠]/.test(valor) || inicial < 32 || inicial === 127;
  const seguro = formula ? "'" + valor : valor;
  return '"' + seguro.replaceAll('"', '""') + '"';
}

export function serializarCSV({ locais, tipos, itens }) {
  const locaisPorId = new Map(locais.map(({ id, nome }) => [id, nome]));
  const tiposPorId = new Map(tipos.map(({ id, nome }) => [id, nome]));
  const linhas = ['Local;Tipo;Quantidade;Quantidade identificada;Quantidade sem identificação;Patrimônios'];
  for (const item of itens) {
    const identificados = item.patrimonios.length;
    linhas.push([
      campoCSV(locaisPorId.get(item.localId)), campoCSV(tiposPorId.get(item.tipoId)),
      item.quantidade, identificados, item.quantidade - identificados,
      campoCSV(JSON.stringify(item.patrimonios)),
    ].join(';'));
  }
  return '\uFEFF' + linhas.join('\r\n') + '\r\n';
}

export async function baixarInventario(formato) {
  const dados = await snapshot();
  const json = formato === 'json';
  const arquivo = new Blob([json ? serializarJSON(dados) : serializarCSV(dados)], {
    type: json ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
  });
  const data = dados.exportadoEm.slice(0, 19).replace('T', '-').replaceAll(':', '');
  const link = document.createElement('a');
  const url = URL.createObjectURL(arquivo);
  link.href = url;
  link.download = `inventario-${data}.${formato}`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
