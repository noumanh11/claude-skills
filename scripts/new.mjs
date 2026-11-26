#!/usr/bin/env node
// Scaffolds a plugin, or a skill inside an existing plugin, from templates/.
//   node scripts/new.mjs plugin <category> <plugin> [first-skill]
//   node scripts/new.mjs skill <plugin> <skill>
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, MARKETPLACE, PLUGINS, NAME, readJson, writeJson, rel, categories } from './lib.mjs';

const TEMPLATES = path.join(ROOT, 'templates');
const [kind, a, b, c] = process.argv.slice(2);

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function render(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

function copyTemplate(from, to, vars) {
  for (const d of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, d.name);
    const dest = path.join(to, render(d.name, vars));
    if (d.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyTemplate(src, dest, vars);
    } else {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, render(fs.readFileSync(src, 'utf8'), vars));
    }
  }
}

function checkName(name, what) {
  if (!name || !NAME.test(name) || name.length > 64) die(`${what} "${name || ''}" must be lowercase letters, digits and single hyphens.`);
}

if (kind === 'plugin') {
  const [category, plugin, skill = 'example'] = [a, b, c];
  if (!categories().includes(category)) die(`Unknown category "${category}". Known: ${categories().join(', ')}. A new category is a folder under plugins/ with a README.md.`);
  checkName(plugin, 'Plugin name');
  checkName(skill, 'Skill name');
  const market = readJson(MARKETPLACE);
  if (market.plugins.some((p) => p.name === plugin)) die(`A plugin named "${plugin}" already exists.`);
  const dir = path.join(PLUGINS, category, plugin);
  if (fs.existsSync(dir)) die(`${rel(dir)} already exists.`);

  const description = 'TODO: one sentence saying what this plugin is for.';
  copyTemplate(path.join(TEMPLATES, 'plugin'), dir, { plugin, skill, category, description });
  market.plugins.push({
    name: plugin,
    source: `./plugins/${category}/${plugin}`,
    description,
    version: '0.1.0',
    category,
    keywords: [],
    license: 'MIT',
    homepage: `https://github.com/noumanh11/claude-skills/tree/main/plugins/${category}/${plugin}`,
  });
  market.plugins.sort((x, y) => x.category.localeCompare(y.category) || x.name.localeCompare(y.name));
  writeJson(MARKETPLACE, market);
  console.log(`Created ${rel(dir)} with the skill /${plugin}:${skill}, and listed it in the marketplace.`);
  console.log('Next: fill in every TODO, then run `npm run catalog` and `npm run check`.');
} else if (kind === 'skill') {
  const [plugin, skill] = [a, b];
  checkName(skill, 'Skill name');
  const entry = readJson(MARKETPLACE).plugins.find((p) => p.name === plugin);
  if (!entry) die(`No plugin named "${plugin}" in the marketplace.`);
  const dir = path.join(ROOT, entry.source, 'skills', skill);
  if (fs.existsSync(dir)) die(`${rel(dir)} already exists.`);
  copyTemplate(path.join(TEMPLATES, 'plugin', 'skills', '{{skill}}'), dir, { plugin, skill });
  console.log(`Created ${rel(dir)} (/${plugin}:${skill}).`);
  console.log('Next: write the skill, add it to the plugin README, bump the plugin version, then `npm run catalog` and `npm run check`.');
} else {
  die('Usage:\n  node scripts/new.mjs plugin <category> <plugin> [first-skill]\n  node scripts/new.mjs skill <plugin> <skill>');
}
