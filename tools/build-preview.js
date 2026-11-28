/**
 * Génère un aperçu local de l'application :
 *   node tools/build-preview.js && open tools/apercu.html
 *
 * Le fichier produit contient le VRAI code serveur, branché sur un faux
 * classeur (tools/faux-classeur.js) gardé dans le navigateur : on peut entrer
 * avec un code, changer, sortir, revenir avec un autre code, et le tirage
 * suit. Ajouter ?neuf à l'adresse repart d'un classeur vierge.
 *
 * Il ne fait pas partie du projet Apps Script : ne le copiez pas dans
 * l'éditeur Google.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { bacASable } = require('../tests/bac-a-sable');

const RACINE = path.join(__dirname, '..');
const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

const PRENOMS = ['Alice', 'Bruno', 'Camille', 'Dimitri', 'Élodie', 'Farid',
                 'Garance', 'Hector', 'Iris', 'Jonas', 'Katia', 'Lucien'];
const MOT_DE_PASSE = 'mot-de-passe-de-demo';

/* Le classeur de départ, monté par le vrai menu : graine fixe, donc mêmes codes à chaque génération. */
const g = bacASable({
  graine: 20261225,
  ui: { ButtonSet: {}, Button: { OK: 'OK' }, alert() {},
        prompt: () => ({ getSelectedButton: () => 'OK', getResponseText: () => PRENOMS.join(', ') }) },
});
g.installer();
g.ajouterParticipants();
const depart = g.monde.classeur.versJSON();
const codes = g.monde.classeur.getSheetByName('Participants').valeurs.slice(1);

const serveur = ['Tirage.gs', 'Code.gs', 'Admin.gs'].map(lire).join('\n');
const API = ['entrer', 'vu', 'changer', 'adminEtat', 'adminRemelanger', 'adminRemettreAZero', 'adminToutReinitialiser'];

const google = `<script>
${lire('tools/faux-classeur.js')}
</script>
<script>
var CLE_APERCU = 'noel-apercu';
if (/[?&]neuf\\b/.test(location.search)) localStorage.removeItem(CLE_APERCU);
// Pour essayer les cas lents ou en panne : ?latence=1500 (ms par aller-retour, 180 sinon),
// ?panne=changer (cet appel échoue comme un réseau coupé).
var LATENCE = +((/[?&]latence=(\\d+)/.exec(location.search) || [])[1] || 180);
var PANNE = (/[?&]panne=(\\w+)/.exec(location.search) || [])[1] || '';
var classeurApercu = FauxClasseur.Classeur.depuisJSON(localStorage.getItem(CLE_APERCU) || ${JSON.stringify(depart)});
var SpreadsheetApp = FauxClasseur.fauxSpreadsheetApp(function () { return classeurApercu; });
var LockService = { getScriptLock: function () { return { tryLock: function () { return true; }, releaseLock: function () {} }; } };
var PropertiesService = { getScriptProperties: function () { return {
  getProperty: function (k) { return k === 'MOT_DE_PASSE_ADMIN' ? ${JSON.stringify(MOT_DE_PASSE)} : null; } }; } };
var Utilities = { sleep: function () {} };
</script>
<script>
${serveur}
</script>
<script>
window.google = { script: { run: (function () {
  var succes = null, echec = null, api = {
    withSuccessHandler: function (f) { succes = f; return api; },
    withFailureHandler: function (f) { echec = f; return api; }
  };
  ${JSON.stringify(API)}.forEach(function (nom) {
    api[nom] = function (req) {
      var s = succes, e = echec;
      succes = echec = null;
      setTimeout(function () {   // la latence d'un vrai aller-retour
        if (nom === PANNE) { if (e) e(new Error('panne simulée : ' + nom)); return; }
        var r;
        try { r = window[nom](JSON.parse(JSON.stringify(req))); }
        catch (err) { if (e) e(err); else console.error(err); return; }
        localStorage.setItem(CLE_APERCU, classeurApercu.versJSON());
        if (s) s(JSON.parse(JSON.stringify(r)));   // comme Apps Script : la réponse est sérialisée
      }, LATENCE);
    };
  });
  return api;
})() } };
</script>`;

const page = lire('Index.html')
  .replace("<?!= include('Stylesheet'); ?>", () => '<title>Aperçu — Secret Santa Noël 2026</title>\n' +
           '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + lire('Stylesheet.html'))
  .replace("<?!= include('Boule'); ?>", () => google + '\n' + lire('Boule.html'))
  .replace("<?!= include('JavaScript'); ?>", () => lire('JavaScript.html'));

if (page.includes('<?')) throw new Error('Un scriptlet Apps Script n\'a pas été remplacé.');

const sortie = path.join(__dirname, 'apercu.html');
fs.writeFileSync(sortie, page);
console.log('Aperçu écrit : ' + sortie);
console.log('Mot de passe Super Admin de l\'aperçu : ' + MOT_DE_PASSE + '\n');
console.log('Codes (prénoms fictifs) :');
codes.forEach(r => console.log('  ' + String(r[0]).padEnd(10) + r[1]));
