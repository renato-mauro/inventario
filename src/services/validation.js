export function texto(valor, campo) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new Error(`Informe ${campo}.`);
  }
  return valor.trim();
}

export function chaveNome(nome) {
  return nome.trim().normalize('NFC').toLocaleLowerCase('pt-BR').normalize('NFC');
}

export function registroNome(id, valor) {
  const nome = texto(valor, 'um nome');
  return { id, nome, chave: chaveNome(nome) };
}

export function validarQuantidade(quantidade, identificados) {
  if (!Number.isSafeInteger(quantidade) || quantidade < 1) {
    throw new Error('Informe uma quantidade inteira positiva e segura.');
  }
  if (quantidade < identificados) {
    throw new Error('Remova patrimônios antes de reduzir a quantidade.');
  }
  return quantidade;
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw new Error('O arquivo contém um UUID inválido.');
  return id;
}

function unico(conjunto, valor, mensagem) {
  if (conjunto.has(valor)) throw new Error(mensagem);
  conjunto.add(valor);
}

function validarNomes(colecao) {
  const ids = new Set();
  const nomes = new Set();
  return colecao.map((registro) => {
    const id = validarId(registro?.id);
    const resultado = registroNome(id, registro.nome);
    unico(ids, id.toLowerCase(), 'O arquivo contém IDs repetidos.');
    unico(nomes, resultado.chave, 'O arquivo contém nomes repetidos.');
    return resultado;
  });
}

export function validarBackup(dados) {
  if (dados?.version !== 1) throw new Error('Versão de backup incompatível.');
  if (typeof dados.exportadoEm !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(dados.exportadoEm) ||
      !Number.isFinite(Date.parse(dados.exportadoEm))) {
    throw new Error('Data de exportação inválida.');
  }
  if (![dados.locais, dados.tipos, dados.itens].every(Array.isArray)) {
    throw new Error('O arquivo precisa conter locais, tipos e itens.');
  }
  const locais = validarNomes(dados.locais);
  const tipos = validarNomes(dados.tipos);
  const localIds = new Set(locais.map(({ id }) => id));
  const tipoIds = new Set(tipos.map(({ id }) => id));
  const itemIds = new Set();
  const pares = new Set();
  const codigos = new Set();
  const itens = dados.itens.map((registro) => {
    const id = validarId(registro?.id);
    const { localId, tipoId, quantidade, patrimonios } = registro;
    unico(itemIds, id.toLowerCase(), 'O arquivo contém IDs de itens repetidos.');
    if (!localIds.has(localId) || !tipoIds.has(tipoId)) throw new Error('Item com local ou tipo inexistente.');
    unico(pares, `${localId}/${tipoId}`, 'Há mais de um item do mesmo tipo no local.');
    if (!Array.isArray(patrimonios)) throw new Error('Lista de patrimônios inválida.');
    validarQuantidade(quantidade, patrimonios.length);
    return {
      id, localId, tipoId, quantidade,
      patrimonios: patrimonios.map((valor) => {
        const codigo = texto(valor, 'um número patrimonial');
        unico(codigos, codigo, 'O arquivo contém patrimônios repetidos.');
        return codigo;
      }),
    };
  });
  return { ...dados, locais, tipos, itens };
}
