'use strict';

let reussis = 0, rates = 0;

function verifie(libelle, obtenu, attendu) {
  const ok = Object.is(obtenu, attendu);
  ok ? reussis++ : rates++;
  console.log(`  ${ok ? '✅' : '❌'} ${libelle}` +
              (ok ? '' : `\n       attendu « ${attendu} », obtenu « ${obtenu} »`));
}

const section = t => console.log(`\n━━━ ${t} ━━━`);

/** Lance fn et renvoie le message du refus, ou null si rien n'a été refusé. */
function refus(fn) {
  try { fn(); return null; } catch (e) {
    if (!e.refus) throw e;   // un vrai plantage n'est pas un refus
    return e.message;
  }
}

function bilan() {
  console.log(`\n${rates ? '❌' : '✅'} ${reussis} réussis, ${rates} ratés\n`);
  process.exitCode = rates ? 1 : 0;
}

/* Vérifications écrites sans le code testé : elles ne doivent rien lui emprunter. */

/** Les personnes données sont des participants, toutes différentes, jamais soi. Renvoie l'erreur, ou ''. */
function defautDuTirage(etat) {
  const vus = {};
  for (const n of etat.noms) {
    const d = etat.fiches[n].destinataire;
    if (!d) continue;
    if (d === n) return n + ' se gâte lui-même';
    if (!etat.noms.includes(d)) return n + ' gâte un inconnu (' + d + ')';
    if (vus[d]) return d + ' est gâté deux fois';
    vus[d] = true;
  }
  const sans = etat.noms.filter(n => !etat.fiches[n].destinataire);
  const chapeau = etat.noms.filter(n => !vus[n]);
  if (sans.length !== chapeau.length) return 'chapeau de ' + chapeau.length + ' pour ' + sans.length + ' à tirer';
  if (!toutLeMondePeutTirer(sans, chapeau)) return 'les derniers ne peuvent plus tirer : ' + sans + ' / ' + chapeau;
  for (const n of etat.noms) {
    const f = etat.fiches[n];
    if (f.attente !== null && !(f.destinataire && f.aChange)) return n + ' attend sans personne ou sans avoir changé';
  }
  return '';
}

/** Force brute : existe-t-il une façon de servir tous les « sans » avec le chapeau, sans tomber sur soi ? */
function toutLeMondePeutTirer(sans, chapeau) {
  if (!sans.length) return true;
  const [q, ...reste] = sans;
  return chapeau.some((n, i) => n !== q &&
    toutLeMondePeutTirer(reste, chapeau.slice(0, i).concat(chapeau.slice(i + 1))));
}

module.exports = { verifie, section, refus, bilan, defautDuTirage, toutLeMondePeutTirer };
