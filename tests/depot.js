/**
 * Ce que le dépôt doit garantir sans qu'aucun type ne le dise : chaque fichier
 * du projet Apps Script part bien vers Google, et rien de secret n'y part.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { verifie, section } = require('./outils');

const RACINE = path.join(__dirname, '..');
const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

module.exports = function () {
  section('Le dépôt');
  const projet = fs.readdirSync(RACINE).filter(f => /\.(gs|html)$/.test(f)).concat(['appsscript.json']);
  const copie = lire('tools/copier.sh');
  const oublies = projet.filter(f => !new RegExp('^etape ' + f.replace('.', '\\.') + ' ', 'm').test(copie));
  verifie('copier.sh copie chaque fichier du projet Apps Script', oublies.join(', '), '');

  const inclus = [...lire('Index.html').matchAll(/include\('(\w+)'\)/g)].map(m => m[1] + '.html');
  const absents = inclus.filter(f => !fs.existsSync(path.join(RACINE, f)));
  verifie('chaque fichier inclus par Index.html existe', absents.join(', '), '');

  const clasp = lire('.claspignore'), git = lire('.gitignore');
  verifie('le jeton clasp ne part ni sur Apps Script ni sur GitHub',
          ['.clasprc.json', '.clasp.json'].every(f => clasp.includes(f) && git.includes(f)), true);
  verifie('l\'aperçu local (généré) n\'est pas versionné', git.includes('tools/apercu.html'), true);
};
