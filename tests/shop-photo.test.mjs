import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compile} from './compile-fixture.mjs';

const editor = await compile('lib/editor-form.ts', {});
const {encodeEditorForm, readEditorForm, maxEditorBodyBytes, maxShopPhotoMB, maxStoredShopPhotoBytes} = await import(editor);
const {prepareShopPhoto} = await import(await compile('components/prepare-shop-photo.ts', {
  '@/lib/editor-form': editor,
  '@/lib/video-security': await compile('lib/video-security.ts', {}),
}));

function draft(header, size) {
  const form = new FormData();
  form.set('title', 'Savannah Sky Pure Air Pro');
  form.set('variants', '[{"stock":4}]');
  form.set('photo', new File([header, new Uint8Array(size - header.length)], 'original'));
  return form;
}
const jpg = new Uint8Array([255, 216, 255]);
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const webp = new TextEncoder().encode('RIFF....WEBP');

test('text-only edits, empty inputs and small photos keep their original data without decoding', async () => {
  const form = new FormData();
  await prepareShopPhoto(form);
  assert.equal(form.has('photo'), false);
  for (const size of [0, maxStoredShopPhotoBytes]) {
    const original = new File([new Uint8Array(size)], 'original.jpg');
    form.set('photo', original);
    await prepareShopPhoto(form);
    assert.equal(form.get('photo'), original);
  }
});

test('a file over the original limit is rejected before decoding and the draft survives', async () => {
  const form = draft(jpg, maxShopPhotoMB * 1024 * 1024 + 1);
  const original = form.get('photo');
  await assert.rejects(prepareShopPhoto(form), /up to 25 MB/);
  assert.equal(form.get('photo'), original);
  assert.equal(form.get('title'), 'Savannah Sky Pure Air Pro');
});

// Simulate browser decoding and encoding so the real form transport runs under Node.
function browser(t, encode) {
  const draws = [];
  const context = {drawImage(image, ...rect) { draws.push(rect); }};
  const canvas = {getContext: () => context, toBlob: encode};
  globalThis.Image = class {
    naturalWidth = 3024;
    naturalHeight = 4032;
    async decode() {}
  };
  globalThis.document = {createElement: () => canvas};
  t.after(() => {delete globalThis.Image; delete globalThis.document;});
  return {draws, canvas, revoke: t.mock.method(URL, 'revokeObjectURL')};
}

test('large portrait is resized without cropping and survives a product form round trip', async t => {
  const form = draft(jpg, maxShopPhotoMB * 1024 * 1024);
  const {draws, canvas, revoke} = browser(t, (done, type) => {
    assert.equal(type, 'image/jpeg');
    done(new Blob([jpg, new Uint8Array(draws.length === 1 ? maxStoredShopPhotoBytes : 600000)], {type}));
  });
  await prepareShopPhoto(form);
  assert.deepEqual(draws, [[0, 0, 1536, 2048], [0, 0, 1152, 1536]]);
  assert.equal(revoke.mock.callCount(), 1);
  assert.equal(canvas.width, 0);
  const body = await encodeEditorForm(form);
  assert.ok(Buffer.byteLength(body) < maxEditorBodyBytes);
  const saved = await readEditorForm(new Request('https://academy.test/api/shop/admin', {
    method: 'POST', headers: {'content-type': 'application/json'}, body,
  }));
  assert.equal(saved.get('title'), form.get('title'));
  assert.equal(saved.get('variants'), form.get('variants'));
  assert.equal(saved.get('photo').type, 'image/jpeg');
  assert.equal(saved.get('photo').size, 600003);
});

test('transparent photos request WebP and keep a browser PNG fallback', async t => {
  browser(t, (done, type) => {
    assert.equal(type, 'image/webp');
    done(new Blob([png], {type: 'image/png'}));
  });
  for (const header of [png, webp]) {
    const form = draft(header, maxStoredShopPhotoBytes + 1);
    await prepareShopPhoto(form);
    assert.equal(form.get('photo').type, 'image/png');
    assert.equal(form.get('photo').name, 'product.png');
  }
});

test('invalid headers and encoder failure preserve the input and release resources', async t => {
  const {draws, revoke} = browser(t, done => done(null));
  for (const header of [new Uint8Array(12), jpg]) {
    const form = draft(header, maxStoredShopPhotoBytes + 1);
    const original = form.get('photo');
    await assert.rejects(prepareShopPhoto(form), /Your edits are still here/);
    assert.equal(form.get('photo'), original);
    if (header !== jpg) assert.equal(draws.length, 0);
  }
  assert.equal(revoke.mock.callCount(), 2);
});
