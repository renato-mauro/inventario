import { useState } from 'react';
import { Back, Icon, message, Search, TextForm } from '../components/forms.jsx';
import { adicionarItem, excluirItem, excluirLocal, excluirTipo, renomearTipo, salvarLocal } from '../services/inventory.js';
import { chaveNome } from '../services/validation.js';

const ordenar = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
const total = (itens) => itens.reduce((soma, item) => soma + BigInt(item.quantidade), 0n).toLocaleString('pt-BR');
const matches = (search) => ({ nome }) => chaveNome(nome).includes(chaveNome(search));
const itemURL = (id) => `#/item/${id}`;
const localURL = (id) => `#/local/${id}`;

export function Home({ data, confirm, installationHelp }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const locais = data.locais.filter(matches(search)).sort(ordenar);
  return <>
    <section className="hero">
      <div className="hero-label"><Icon name="geo-alt" /> Inventário da escola</div>
      <h1>Locais</h1>
      <p>Organize o levantamento por sala ou ambiente.</p>
      <button className="btn btn-light" onClick={() => setAdding(!adding)} aria-expanded={adding}><Icon name="plus-lg" /> Novo local</button>
    </section>
    {adding && <section className="panel">
      <h2 className="h5">Cadastrar local</h2>
      <TextForm label="Nome do local" submit="Cadastrar" cancel={() => setAdding(false)}
        onSave={async (nome) => { await salvarLocal(nome); setAdding(false); }} />
    </section>}
    <section className="panel">
      <Search label="Pesquisar locais" value={search} onChange={setSearch} />
      {!data.locais.length && <p className="empty"><Icon name="geo-alt" /> Cadastre o primeiro local para começar.</p>}
      {!!data.locais.length && !locais.length && <p className="empty">Nenhum local encontrado.</p>}
      {locais.map((local) => {
        const itens = data.itens.filter(({ localId }) => localId === local.id);
        return <article className="record" key={local.id}>
          <div className="record-main">
            <h2 className="h5"><a href={localURL(local.id)}>{local.nome}</a></h2>
            <p>{total(itens)} objeto(s) · {itens.length} tipo(s)</p>
          </div>
          <div className="actions">
            <button className="btn btn-outline-secondary" onClick={() => setEditing(local.id)}>Renomear</button>
            <button className="btn btn-outline-danger" onClick={() => confirm(`Excluir “${local.nome}” e todos os seus itens?`, () => excluirLocal(local.id))}>Excluir</button>
          </div>
          {editing === local.id && <TextForm label="Novo nome do local" initial={local.nome} submit="Salvar nome"
            cancel={() => setEditing(null)} onSave={async (nome) => { await salvarLocal(nome, local.id); setEditing(null); }} />}
        </article>;
      })}
    </section>
    {installationHelp}
  </>;
}

export function Location({ data, local, confirm }) {
  const itens = data.itens.filter(({ localId }) => localId === local.id);
  return <>
    <Back />
    <section className="hero">
      <div className="hero-label"><Icon name="geo-alt" /> Local</div>
      <h1>{local.nome}</h1>
      <p>{total(itens)} objeto(s) · {itens.length} tipo(s)</p>
      <a className="btn btn-light" href={`#/tipos/${local.id}`}><Icon name="plus-lg" /> Adicionar tipo</a>
    </section>
    <section className="panel">
      <h2 className="h5">Itens do local</h2>
      {!itens.length && <p className="empty">Adicione um tipo para começar a contagem.</p>}
      {itens.map((item) => {
        const tipo = data.tipos.find(({ id }) => id === item.tipoId);
        return <article className="record" key={item.id}>
          <div className="record-main">
            <h3 className="h5"><a href={itemURL(item.id)}>{tipo.nome}</a></h3>
            <p>{item.quantidade} unidade(s) · {item.patrimonios.length} com patrimônio</p>
          </div>
          <div className="actions">
            <a className="btn btn-outline-secondary" href={itemURL(item.id)}>Editar item</a>
            <button className="btn btn-outline-danger" onClick={() => confirm(`Excluir “${tipo.nome}” deste local?`, () => excluirItem(item.id))}>Excluir item</button>
          </div>
        </article>;
      })}
    </section>
  </>;
}

export function ObjectTypes({ data, local, confirm }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function open(options) {
    const id = await adicionarItem(local.id, options);
    window.location.hash = itemURL(id).slice(1);
  }

  const tipos = data.tipos.filter(matches(search)).sort(ordenar);
  return <>
    <Back to={localURL(local.id)}>Voltar ao local</Back>
    <section className="hero">
      <div className="hero-label"><Icon name="geo-alt" /> {local.nome}</div>
      <h1>Tipos de objeto</h1>
      <p>Escolha um tipo do catálogo ou cadastre um novo.</p>
    </section>
    <section className="panel">
      <h2 className="h5">Novo tipo</h2>
      <TextForm label="Nome do tipo" submit="Criar tipo e item" onSave={(nome) => open({ nome })} />
    </section>
    <section className="panel">
      <Search label="Pesquisar tipos" value={search} onChange={setSearch} />
      {!tipos.length && <p className="empty">{data.tipos.length ? 'Nenhum tipo encontrado.' : 'O catálogo está vazio.'}</p>}
      {error && <p className="text-danger" role="alert">{error}</p>}
      {tipos.map((tipo) => {
        const usos = data.itens.filter(({ tipoId }) => tipoId === tipo.id);
        const item = usos.find(({ localId }) => localId === local.id);
        return <article className="record" key={tipo.id}>
          <div className="record-main">
            <h2 className="h5">{tipo.nome}</h2>
            <p>{usos.length ? `Em ${usos.length} local(is)` : 'Sem uso'}</p>
          </div>
          <div className="actions">
            {item ? <a className="btn btn-outline-primary" href={itemURL(item.id)}>Abrir item</a> :
              <button className="btn btn-primary" disabled={pending} onClick={async () => {
                setError('');
                setPending(true);
                try {
                  await open({ tipoId: tipo.id });
                } catch (failure) {
                  setError(message(failure));
                } finally {
                  setPending(false);
                }
              }}>Usar tipo</button>}
            <button className="btn btn-outline-secondary" onClick={() => setEditing(tipo.id)}>Renomear</button>
            {!usos.length && <button className="btn btn-outline-danger" onClick={() => confirm(`Excluir o tipo “${tipo.nome}” do catálogo?`, () => excluirTipo(tipo.id))}>Excluir</button>}
          </div>
          {editing === tipo.id && <TextForm label="Novo nome do tipo" initial={tipo.nome} submit="Salvar nome"
            cancel={() => setEditing(null)} onSave={async (nome) => { await renomearTipo(tipo.id, nome); setEditing(null); }} />}
        </article>;
      })}
    </section>
  </>;
}
