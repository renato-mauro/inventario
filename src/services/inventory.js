import { db, idNovo } from './database.js';
import { registroNome, texto, validarQuantidade } from './validation.js';

async function existente(tabela, id) {
  const registro = await tabela.get(id);
  if (!registro) throw new Error('O registro já foi removido ou substituído.');
  return registro;
}

async function gravarNome(tabela, nome, id) {
  const registro = registroNome(id ?? idNovo(), nome);
  const duplicata = await tabela.where('chave').equals(registro.chave).first();
  if (duplicata && duplicata.id !== registro.id) throw new Error('Já existe um registro com esse nome.');
  if (id) await existente(tabela, id);
  await tabela.put(registro);
  return registro.id;
}

export function salvarLocal(nome, id) {
  return db.transaction('rw', db.locais, () => gravarNome(db.locais, nome, id));
}

export function renomearTipo(id, nome) {
  return db.transaction('rw', db.tipos, () => gravarNome(db.tipos, nome, id));
}

export function excluirLocal(id) {
  return db.transaction('rw', db.locais, db.itens, async () => {
    await db.itens.where({ localId: id }).delete();
    await db.locais.delete(id);
  });
}

export function excluirTipo(id) {
  return db.transaction('rw', db.tipos, db.itens, async () => {
    if (await db.itens.where({ tipoId: id }).count()) throw new Error('O tipo ainda está em uso.');
    await db.tipos.delete(id);
  });
}

export function adicionarItem(localId, { tipoId, nome }) {
  return db.transaction('rw', db.locais, db.tipos, db.itens, async () => {
    await existente(db.locais, localId);
    const tipo = tipoId ? (await existente(db.tipos, tipoId)).id : await gravarNome(db.tipos, nome);
    const atual = await db.itens.where('[localId+tipoId]').equals([localId, tipo]).first();
    if (atual) return atual.id;
    const id = idNovo();
    await db.itens.add({ id, localId, tipoId: tipo, quantidade: 1, patrimonios: [] });
    return id;
  });
}

export function excluirItem(id) {
  return db.itens.delete(id);
}

export function alterarQuantidade(id, valor, relativo = false) {
  return db.transaction('rw', db.itens, async () => {
    const item = await existente(db.itens, id);
    const quantidade = relativo ? item.quantidade + valor : valor;
    await db.itens.update(id, { quantidade: validarQuantidade(quantidade, item.patrimonios.length) });
  });
}

export function salvarPatrimonio(id, valor, anterior) {
  const codigo = texto(valor, 'um número patrimonial');
  return db.transaction('rw', db.itens, db.locais, db.tipos, async () => {
    const item = await existente(db.itens, id);
    const patrimonios = [...item.patrimonios];
    const indice = anterior === undefined ? patrimonios.length : patrimonios.indexOf(anterior);
    if (indice < 0) throw new Error('O patrimônio já foi alterado ou removido.');
    if (codigo !== anterior) {
      const duplicata = await db.itens.where('patrimonios').equals(codigo).first();
      if (duplicata) {
        const local = await db.locais.get(duplicata.localId);
        const tipo = await db.tipos.get(duplicata.tipoId);
        throw new Error(`Patrimônio já registrado em ${local.nome} (${tipo.nome}).`);
      }
    }
    if (indice >= item.quantidade) throw new Error('A quantidade informada já foi atingida.');
    patrimonios[indice] = codigo;
    await db.itens.update(id, { patrimonios });
    return { codigo, completo: patrimonios.length === item.quantidade };
  });
}

export function removerPatrimonio(id, codigo) {
  return db.transaction('rw', db.itens, async () => {
    const item = await existente(db.itens, id);
    await db.itens.update(id, { patrimonios: item.patrimonios.filter((valor) => valor !== codigo) });
  });
}
