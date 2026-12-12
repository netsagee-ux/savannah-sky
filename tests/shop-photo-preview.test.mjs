import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {compile, moduleUrl} from './compile-fixture.mjs';

const {default: Editor} = await import(await compile('components/shop-product-editor.tsx', {
  react: import.meta.resolve('react'),
  '@/lib/shop-types': await compile('lib/shop-types.ts', {}),
}));
const id = 'dec9ce28-dbe8-4f9b-8eee-7a924d9eba61';
const product = {id, title: 'Lamp', price: 8000, description: 'Nail lamp', published: 0,
  has_photo: 1, updated_at: '2026-12-08T11:22:00.000Z', variants: []};
const render = entry => renderToStaticMarkup(createElement(Editor, {id, product: entry, categories: [], busy: false}));

test('product editor links to the versioned original and explains draft visibility', () => {
  const markup = render(product);
  assert.ok(markup.includes('/api/shop/photos/' + id + '?v=' + encodeURIComponent(product.updated_at)));
  assert.match(markup, /Saved photo of Lamp/);
  assert.match(markup, /Only staff can see this draft/);
  assert.doesNotMatch(render({...product, published: 1}), /Only staff can see this draft/);
  assert.doesNotMatch(render({...product, has_photo: 0}), /\/api\/shop\/photos\//);
  assert.doesNotMatch(render(null), /\/api\/shop\/photos\//);
});

test('a hidden photo is served privately to an authorised editor only', async () => {
  const database = moduleUrl(`
    export const shopDatabase = async () => ({
      prepare: () => ({bind: id => ({first: async () => id === '${id}'
        ? {photo: new Uint8Array([1,2,3]), mime: 'image/jpeg', published: 0} : null})})
    });
  `);
  for (const allowed of [false, true]) {
    const {GET} = await import(await compile('app/api/shop/photos/[id]/route.ts', {
      '@/lib/shop-schema': database,
      '@/lib/server': moduleUrl('export const admin = async () => ' + allowed),
    }));
    const response = await GET(new Request('https://academy.test/api/shop/photos/' + id), {params: Promise.resolve({id})});
    if (allowed) {
      assert.equal(response.status, 200);
      assert.match(response.headers.get('Cache-Control'), /private,no-store/);
      assert.equal(response.headers.get('Content-Type'), 'image/jpeg');
      assert.deepEqual(new Uint8Array(await response.arrayBuffer()), new Uint8Array([1,2,3]));
    } else {
      assert.equal(response.status, 404);
      assert.equal(await response.text(), '');
    }
  }
});
