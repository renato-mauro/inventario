import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iniciarScanner, erroCamera } from '../../src/services/scanner.js';

const tick = () => new Promise((resolve) => setImmediate(resolve));

function fixture() {
  const calls = [];
  const track = { stop() { this.readyState = 'ended'; calls.push('track'); } };
  const stream = { getTracks: () => [track] };
  const video = { srcObject: null };
  let callback;
  return {
    calls, stream, video,
    scan: (value) => callback({ getText: () => value }),
    fail: (error) => callback(undefined, error),
    options: {
      video,
      media: { getUserMedia: async () => stream },
      decode: async (source, element, read) => {
        element.srcObject = source;
        callback = read;
        return { stop: () => calls.push('stop') };
      },
      salvar: async (codigo) => ({ codigo, completo: codigo === '02' }),
      sucesso: ({ codigo }) => calls.push('salvo ' + codigo),
      falha: (error, camera) => calls.push(camera ? erroCamera(error) : error.message),
      terminar: () => calls.push('fim'),
    },
  };
}

test('scanner simulado aguarda commit, ignora callbacks repetidos e libera câmera no limite', async () => {
  const { options, scan, calls, video } = fixture();
  let commit;
  const save = options.salvar;
  options.salvar = (codigo) => codigo === '01' ? new Promise((resolve) => { commit = resolve; }) : save(codigo);
  iniciarScanner(options);
  await tick();
  const pending = scan(' 01 ');
  await scan('01');
  await scan('02');
  assert.deepEqual(calls, []);
  commit({ codigo: '01', completo: false });
  await pending;
  await scan('01');
  await scan('02');
  await scan('03');
  assert.deepEqual(calls, ['salvo 01', 'salvo 02', 'stop', 'track', 'fim']);
  assert.equal(video.srcObject, null);
});

test('scanner sinaliza duplicata apenas uma vez e fecha por ação explícita', async () => {
  const { options, scan, calls } = fixture();
  options.salvar = async () => { throw new Error('Patrimônio já registrado em Sala D308.'); };
  const stop = iniciarScanner(options);
  await tick();
  await scan('01');
  await scan('01');
  stop();
  stop();
  assert.deepEqual(calls, ['Patrimônio já registrado em Sala D308.', 'stop', 'track']);
});

test('permissão negada não inicia decoder nem tenta outra câmera', async () => {
  const { options, calls } = fixture();
  let attempts = 0;
  options.media.getUserMedia = async () => {
    attempts++;
    throw new DOMException('', 'NotAllowedError');
  };
  options.decode = () => assert.fail('Decoder iniciado sem permissão.');
  iniciarScanner(options);
  await tick();
  assert.equal(attempts, 1);
  assert.match(calls[0], /Acesso à câmera negado/);
});

test('tenta outra câmera se a preferida falhar e libera stream recebido após desmontagem', async () => {
  const { options, calls, stream } = fixture();
  let release;
  const requests = [];
  options.media.getUserMedia = async ({ video }) => {
    requests.push(video);
    if (video !== true) throw new DOMException('', 'NotFoundError');
    return new Promise((resolve) => { release = resolve; });
  };
  options.decode = () => assert.fail('Decoder iniciado após desmontagem.');
  const stop = iniciarScanner(options);
  await tick();
  stop();
  release(stream);
  await tick();
  assert.deepEqual(requests, [{ facingMode: { ideal: 'environment' } }, true]);
  assert.deepEqual(calls, ['track']);
});

test('erro fatal do decoder libera o stream e sinaliza falha de câmera', async () => {
  const { options, calls, fail } = fixture();
  iniciarScanner(options);
  await tick();
  await fail(new Error('Falha no decoder'));
  assert.deepEqual(calls, ['stop', 'track', 'Não foi possível iniciar a leitura pela câmera.']);
});
