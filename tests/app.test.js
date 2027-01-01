// Lancer depuis le dossier app : node --test tests/app.test.js
const test = require('node:test');
const assert = require('node:assert');
const { mergeBrands } = require('../sync.js');
const brands = require('../data/brands.json');

test('les nouveautés passent en tête sans écraser ordre ni ajouts manuels', () => {
  const local = [{ id: 'b', name: 'B' }, { id: 'perso', name: 'Perso' }, { id: 'a', name: 'A' }];
  const remote = [{ id: 'a', name: 'A corrigé' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
  const result = mergeBrands(local, remote);
  assert.deepStrictEqual(result.brands.map((x) => x.name), ['C', 'B', 'Perso', 'A corrigé']);
  assert.strictEqual(result.added, 1);
});

test('brands.json : identifiants uniques et fiches complètes', () => {
  assert.strictEqual(new Set(brands.map((b) => b.id)).size, brands.length);
  for (const b of brands) {
    for (const key of ['id', 'name', 'category', 'photo', 'summary']) assert.ok(b[key], `${b.id}: ${key}`);
  }
});
