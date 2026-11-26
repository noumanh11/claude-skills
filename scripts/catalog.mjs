#!/usr/bin/env node
// Rewrites the catalogue table in README.md from the marketplace and the skills on disk.
//   node scripts/catalog.mjs
import fs from 'node:fs';
import { README, buildCatalog, replaceCatalog } from './lib.mjs';

const before = fs.readFileSync(README, 'utf8');
const after = replaceCatalog(before, buildCatalog());
if (after === before) console.log('README.md catalogue already current.');
else {
  fs.writeFileSync(README, after);
  console.log('README.md catalogue updated.');
}
