#!/usr/bin/env node
// Checks the whole repository against docs/skill-standard.md. Exits 1 on any error.
//   node scripts/check.mjs
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, MARKETPLACE, README, NAME, SEMVER, MAX_NAME, MAX_DESCRIPTION,
  readJson, rel, categories, pluginDirsOnDisk, skillsOf, buildCatalog, replaceCatalog,
} from './lib.mjs';

const errors = [];
const warnings = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const checkName = (where, name, what) => {
  if (typeof name !== 'string' || !NAME.test(name) || name.length > MAX_NAME)
    fail(where, `${what} "${name}" must be lowercase letters, digits and single hyphens, ${MAX_NAME} characters at most`);
};

// Patterns that look like real credentials. Placeholders such as "..." or "<token>" do not match.
const SECRET_PATTERNS = [
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, 'GitHub token'],
  [/\bglpat-[A-Za-z0-9_-]{20,}\b/, 'GitLab token'],
  [/\bsk-[A-Za-z0-9_-]{24,}\b/, 'API secret key'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}\b/, 'Slack token'],
];

function scanSecrets(file) {
  const text = fs.readFileSync(file, 'utf8');
  for (const [re, what] of SECRET_PATTERNS) if (re.test(text)) fail(rel(file), `looks like it contains a ${what}`);
}

function walk(dir, out = []) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.name === '.git' || d.name === 'node_modules') continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// ---- marketplace ------------------------------------------------------------

let market;
try {
  market = readJson(MARKETPLACE);
} catch (e) {
  fail(rel(MARKETPLACE), `not valid JSON: ${e.message}`);
}

if (market) {
  checkName(rel(MARKETPLACE), market.name, 'marketplace name');
  if (!market.owner || !market.owner.name) fail(rel(MARKETPLACE), 'owner.name is required');
  if (!Array.isArray(market.plugins)) fail(rel(MARKETPLACE), 'plugins must be an array');

  const known = new Set(categories());
  const seen = new Set();
  const listedDirs = new Set();

  for (const entry of market.plugins || []) {
    const where = `${rel(MARKETPLACE)} → ${entry.name || '(unnamed)'}`;
    checkName(where, entry.name, 'plugin name');
    if (seen.has(entry.name)) fail(where, 'plugin name is listed twice');
    seen.add(entry.name);

    if (typeof entry.source !== 'string' || !entry.source.startsWith('./plugins/'))
      fail(where, 'source must be a "./plugins/<category>/<plugin>" path');
    const dir = path.join(ROOT, entry.source || '');
    listedDirs.add(path.resolve(dir));
    const parts = String(entry.source || '').replace(/^\.\//, '').split('/');
    if (parts.length !== 3) fail(where, 'source must be exactly plugins/<category>/<plugin>');
    if (parts[2] && parts[2] !== entry.name) fail(where, `folder "${parts[2]}" must match the plugin name`);
    if (!known.has(entry.category)) fail(where, `category "${entry.category}" is not a folder under plugins/ with a README.md`);
    if (parts[1] && parts[1] !== entry.category) fail(where, `category "${entry.category}" must match its folder "${parts[1]}"`);
    if (!SEMVER.test(String(entry.version))) fail(where, 'version must be semantic, like 1.2.0');
    if (!entry.description) fail(where, 'description is required');

    const manifest = path.join(dir, '.claude-plugin', 'plugin.json');
    if (!fs.existsSync(manifest)) {
      fail(where, `${rel(manifest)} is missing`);
      continue;
    }
    let plugin;
    try {
      plugin = readJson(manifest);
    } catch (e) {
      fail(rel(manifest), `not valid JSON: ${e.message}`);
      continue;
    }
    if (plugin.name !== entry.name) fail(rel(manifest), `name "${plugin.name}" differs from the marketplace entry "${entry.name}"`);
    if (plugin.version !== entry.version) fail(rel(manifest), `version ${plugin.version} differs from the marketplace entry ${entry.version}; bump both together`);
    if (plugin.description !== entry.description) warn(rel(manifest), 'description differs from the marketplace entry');
    if (!plugin.license) warn(rel(manifest), 'no license field');
    if (!fs.existsSync(path.join(dir, 'README.md'))) fail(where, 'plugin folder needs a README.md');

    const skills = skillsOf(dir);
    const hasOther = ['commands', 'agents', 'hooks'].some((d) => fs.existsSync(path.join(dir, d)));
    if (!skills.length && !hasOther) fail(where, 'plugin has no skills/, commands/, agents/ or hooks/');

    for (const s of skills) {
      const sw = rel(s.file);
      if (!fs.existsSync(s.file)) {
        fail(rel(path.dirname(s.file)), 'skill folder has no SKILL.md');
        continue;
      }
      if (!s.meta) {
        fail(sw, 'missing front matter (--- name / description ---)');
        continue;
      }
      checkName(sw, s.meta.name, 'skill name');
      if (s.meta.name !== s.folder) fail(sw, `name "${s.meta.name}" must match its folder "${s.folder}"`);
      const d = s.meta.description;
      if (typeof d !== 'string' || d.length < 40) fail(sw, 'description must say what the skill does and when to use it (40 characters at least)');
      else if (d.length > MAX_DESCRIPTION) fail(sw, `description is ${d.length} characters; ${MAX_DESCRIPTION} at most`);
      const lines = fs.readFileSync(s.file, 'utf8').split('\n').length;
      if (lines > 500) warn(sw, `${lines} lines; move reference material into separate files beside SKILL.md`);
    }
  }

  for (const { dir } of pluginDirsOnDisk())
    if (!listedDirs.has(path.resolve(dir))) fail(rel(dir), 'plugin folder is not listed in .claude-plugin/marketplace.json');

  // README catalogue must be current.
  try {
    const readme = fs.readFileSync(README, 'utf8');
    if (replaceCatalog(readme, buildCatalog()) !== readme) fail('README.md', 'catalogue is out of date: run `npm run catalog`');
  } catch (e) {
    fail('README.md', e.message);
  }
}

for (const file of walk(ROOT)) if (/\.(md|json|mjs|js|ts|sh|ps1|ya?ml|txt)$/i.test(file)) scanSecrets(file);

// A scaffolded plugin is not finished until every TODO from the template is replaced.
for (const file of walk(path.join(ROOT, 'plugins')))
  if (/\bTODO\b/.test(fs.readFileSync(file, 'utf8'))) fail(rel(file), 'still has a TODO from the template');

for (const w of warnings) console.log(`warning  ${w}`);
for (const e of errors) console.log(`error    ${e}`);
const plugins = market && Array.isArray(market.plugins) ? market.plugins.length : 0;
console.log(errors.length ? `\n${errors.length} error(s).` : `\nAll checks passed: ${plugins} plugin(s), ${categories().length} categories.`);
process.exit(errors.length ? 1 : 0);
