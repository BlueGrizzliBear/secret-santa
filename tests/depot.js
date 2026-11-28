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

  // La famille ne doit jamais sortir vers le navigateur : on la lit à quatre endroits, et nulle part ailleurs.
  // Une réponse ou un message qui la citerait passerait par une fonction hors de cette liste.
  const PERMIS = ['nouvelEtat_', 'memeFamille_', 'lireParticipants_', 'lire_'];
  const sansCommentaires = t => t.replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '))
                                 .replace(/\/\/[^\n]*/g, c => ' '.repeat(c.length));
  const ailleurs = [];
  projet.filter(f => f !== 'appsscript.json').forEach(f => {
    const code = sansCommentaires(lire(f));
    for (const m of code.matchAll(/\.famille\b|\bfamille\s*:/g)) {
      const avant = [...code.slice(0, m.index).matchAll(/function\s+(\w+)\s*\(/g)].pop();
      const dans = avant ? avant[1] : '(hors fonction)';
      if (!PERMIS.includes(dans)) ailleurs.push(f + ' : ' + dans);
    }
  });
  verifie('la famille n\'est lue que par ' + PERMIS.join(', '), [...new Set(ailleurs)].join(', '), '');
};
