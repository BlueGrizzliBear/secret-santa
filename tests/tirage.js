/**
 * Les règles du tirage (Tirage.gs), sans feuille : on les nourrit d'états
 * construits à la main et on vérifie ce qu'elles en font.
 */
'use strict';

const { bacASable } = require('./bac-a-sable');
const { verifie, section, refus, defautDuTirage } = require('./outils');

const DOUZE = ['Alice', 'Bruno', 'Camille', 'Dimitri', 'Élodie', 'Farid',
               'Garance', 'Hector', 'Iris', 'Jonas', 'Katia', 'Lucien'];

/** Un état où chacun a déjà la personne indiquée (« A>B » : A gâte B). */
function etatAvec(g, noms, paires) {
  const e = g.nouvelEtat_(noms);
  (paires || []).forEach(p => { const [a, b] = p.split('>'); e.fiches[a].destinataire = b; });
  return e;
}
const photo = e => JSON.stringify(e);
const personnes = e => e.noms.map(n => n + '>' + (e.fiches[n].destinataire || '·')).join(' ');

module.exports = function () {

  section('Appariement : peut-on encore servir tout le monde ?');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const soi = (o, n) => o === n;
    verifie('seul avec son propre nom : impossible', g.appariable_(['A'], ['A'], soi), false);
    verifie('seul avec un autre nom : possible', g.appariable_(['A'], ['B'], soi), true);
    verifie('deux qui se tirent l\'un l\'autre : possible', g.appariable_(['A', 'B'], ['A', 'B'], soi), true);
    verifie('plus de tireurs que de noms : impossible', g.appariable_(['A', 'B'], ['C'], soi), false);
    verifie('deux qui veulent le même seul nom permis : impossible',
            g.appariable_(['A', 'B'], ['A', 'C'], (o, n) => o === n || n === 'A'), false);
  }

  section('Premier passage : chacun tire, jamais soi-même');
  {
    let refusAvecGarde = 0, defauts = 0;
    for (let graine = 1; graine <= 300; graine++) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      const e = g.nouvelEtat_(DOUZE);
      const ordre = DOUZE.slice().sort(() => g.alea() - 0.5);
      for (const qui of ordre) {
        if (refus(() => g.tirer_(e, qui))) refusAvecGarde++;
        if (defautDuTirage(e)) defauts++;
      }
    }
    verifie('300 tirages complets, ordres de passage variés : aucun refus', refusAvecGarde, 0);
    verifie('…et aucun état incohérent en cours de route', defauts, 0);

    // La garde compte : sans elle, le dernier à passer tombe parfois seul face à son propre nom.
    let refusSansGarde = 0;
    for (let graine = 1; graine <= 300; graine++) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      g.appariable_ = () => true;
      const e = g.nouvelEtat_(DOUZE);
      for (const qui of DOUZE) if (refus(() => g.tirer_(e, qui))) refusSansGarde++;
    }
    verifie('sans la garde d\'appariement, des derniers restent bloqués', refusSansGarde > 0, true);
  }
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = g.nouvelEtat_(['A', 'B', 'C']);
    g.tirer_(e, 'A');
    verifie('le premier tirage est à dévoiler', e.fiches.A.aDevoiler, true);
    verifie('…pour la raison « premier »', e.fiches.A.pourquoi, 'premier');
    e.fiches.B.venu = true;
    g.tirer_(e, 'B');
    verifie('quelqu\'un qui était déjà venu retire : « remélangé »', e.fiches.B.pourquoi, 'remélangé');
    const avant = e.fiches.A.destinataire;
    verifie('tirer quand on a déjà quelqu\'un est refusé', !!refus(() => g.tirer_(e, 'A')), true);
    verifie('…et ne change rien', e.fiches.A.destinataire, avant);
    g.marquerVu_(e, 'A');
    verifie('une fois vu, plus rien à dévoiler', e.fiches.A.aDevoiler, false);
  }
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D', 'E'], ['A>B', 'B>C', 'C>D', 'D>A']);
    const msg = refus(() => g.tirer_(e, 'E'));
    verifie('arrivé en dernier, seul face à son nom : refus qui dit quoi faire',
            /organisateur/.test(msg || ''), true);
  }

  section('Changer : par le chapeau');
  let ecarts = 0;
  for (let graine = 1; graine <= 40; graine++) {
    const g = bacASable({ fichiers: ['Tirage.gs'], graine });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B']);
    const issue = g.changer_(e, 'A');
    const f = e.fiches.A;
    if (graine === 1) {
      verifie('il reste des noms : on tire dans le chapeau', issue, 'chapeau');
      verifie('le changement est dépensé', f.aChange, true);
      verifie('la nouvelle personne est à dévoiler, raison « changement »',
              f.aDevoiler && f.pourquoi, 'changement');
    }
    if (!['C', 'D'].includes(f.destinataire) || defautDuTirage(e)) {
      ecarts++;
      console.log('       graine ' + graine + ' : ' + personnes(e));
    }
  }
  verifie('40 graines : toujours C ou D, jamais B (l\'ancienne) ni A', ecarts, 0);

  section('Changer : tout le monde a tiré, file d\'attente puis échange');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>C', 'C>D', 'D>A']);
    verifie('plan annoncé avant de changer : la file d\'attente', g.planChangement_(e, 'A'), 'attente');
    verifie('le plan ne touche à rien', photo(e), photo(etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>C', 'C>D', 'D>A'])));
    verifie('A change : chapeau vide, A attend', g.changer_(e, 'A'), 'attente');
    verifie('A garde B en attendant', e.fiches.A.destinataire, 'B');
    verifie('A est dans la file', e.fiches.A.attente !== null, true);
    verifie('et a dépensé son changement', e.fiches.A.aChange, true);
    verifie('plan de C : l\'échange avec A', g.planChangement_(e, 'C'), 'echange');
    verifie('C change : échange avec A, qui attendait', g.changer_(e, 'C'), 'echange');
    verifie('C prend B, l\'ancienne personne de A', e.fiches.C.destinataire, 'B');
    verifie('A prend D, l\'ancienne personne de C', e.fiches.A.destinataire, 'D');
    verifie('A sort de la file', e.fiches.A.attente, null);
    verifie('les deux ont un nom à dévoiler, raison « échange »',
            [e.fiches.A, e.fiches.C].every(f => f.aDevoiler && f.pourquoi === 'échange'), true);
    verifie('C a dépensé son changement', e.fiches.C.aChange, true);
    verifie('état cohérent', defautDuTirage(e), '');
  }
  {
    // A et B se gâtent l'un l'autre : échanger leurs personnes les ferait se gâter eux-mêmes.
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>A', 'C>D', 'D>C']);
    g.changer_(e, 'A');
    e.fiches.A.attente = 1000;   // dates de file explicites : A avant B
    verifie('B change, mais l\'échange avec A le ferait se gâter : B attend', g.changer_(e, 'B'), 'attente');
    e.fiches.B.attente = 2000;
    verifie('C change : échange avec le plus ancien de la file possible', g.changer_(e, 'C'), 'echange');
    verifie('…c\'est A (le plus ancien) : A prend D', e.fiches.A.destinataire, 'D');
    verifie('…et C prend B', e.fiches.C.destinataire, 'B');
    verifie('B attend toujours', e.fiches.B.attente, 2000);
    verifie('état cohérent', defautDuTirage(e), '');
  }

  section('Changer : ce qui est refusé ne coûte rien');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>C', 'C>D', 'D>A']);
    g.changer_(e, 'A');
    let avant = photo(e);
    verifie('changer en attendant déjà : refusé', !!refus(() => g.changer_(e, 'A')), true);
    verifie('…sans rien changer', photo(e), avant);
    const e2 = etatAvec(g, ['A', 'B', 'C'], ['A>B']);
    g.changer_(e2, 'A');
    avant = photo(e2);
    verifie('changer une deuxième fois : refusé', !!refus(() => g.changer_(e2, 'A')), true);
    verifie('…sans rien changer', photo(e2), avant);
    verifie('pas de plan pour qui a déjà changé', g.planChangement_(e2, 'A'), null);
    const e3 = g.nouvelEtat_(['A', 'B', 'C']);
    verifie('changer sans avoir encore tiré : refusé', !!refus(() => g.changer_(e3, 'A')), true);
  }

  section('Remélanger une sélection (Super Admin)');
  let rates = 0;
  for (let graine = 1; graine <= 60; graine++) {
    const g = bacASable({ fichiers: ['Tirage.gs'], graine });
    const paires = ['A>B', 'B>C', 'C>D', 'D>E', 'E>F', 'F>A'];
    const e = etatAvec(g, ['A', 'B', 'C', 'D', 'E', 'F'], paires);
    e.fiches.A.aChange = true; e.fiches.B.aChange = true; e.fiches.B.attente = 5;
    g.remelanger_(e, ['A', 'B', 'D']);
    const ok = e.fiches.A.destinataire !== 'B' && e.fiches.B.destinataire !== 'C' && e.fiches.D.destinataire !== 'E' &&
      ['C', 'E', 'F'].every(n => e.fiches[n].destinataire === paires.find(p => p[0] === n)[2]) &&
      ['A', 'B', 'D'].every(n => !e.fiches[n].aChange && e.fiches[n].attente === null &&
                                 e.fiches[n].aDevoiler && e.fiches[n].pourquoi === 'remélangé') &&
      !defautDuTirage(e);
    if (!ok) { rates++; console.log('       graine ' + graine + ' : ' + personnes(e)); }
  }
  verifie('60 graines : jamais la même personne ni soi, les autres intacts, le changement rendu', rates, 0);
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>A', 'C>D', 'D>C']);
    const avant = photo(e);
    verifie('moins de 3 personnes : refusé', !!refus(() => g.remelanger_(e, ['A', 'B'])), true);
    verifie('un nom inconnu : refusé', !!refus(() => g.remelanger_(e, ['A', 'B', 'Zoé'])), true);
    verifie('un nom en double : refusé', !!refus(() => g.remelanger_(e, ['A', 'B', 'A'])), true);
    // A et B se gâtent, C gâte D : A et B ne peuvent prendre ni l'autre ni eux-mêmes, il ne reste que D pour deux.
    verifie('groupe sans solution (A, B, C) : refusé', !!refus(() => g.remelanger_(e, ['A', 'B', 'C'])), true);
    verifie('…et rien n\'a bougé', photo(e), avant);
  }
  {
    // Arrivé après tout le monde, E est seul face à son nom ; un remélange avec deux autres le débloque.
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D', 'E'], ['A>B', 'B>C', 'C>D', 'D>A']);
    g.remelanger_(e, ['E', 'A', 'B']);
    verifie('le retardataire a maintenant une personne', !!e.fiches.E.destinataire, true);
    verifie('…qu\'il découvrira comme un premier tirage', e.fiches.E.pourquoi, 'premier');
    verifie('état cohérent, tout le monde servi', defautDuTirage(e) === '' && e.noms.every(n => e.fiches[n].destinataire), true);
  }

  section('Tout réinitialiser et vérifier l\'état');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C'], ['A>B', 'B>C', 'C>A']);
    e.fiches.A.aChange = true; e.fiches.A.venu = true;
    g.toutReinitialiser_(e);
    verifie('plus personne n\'a de personne', e.noms.every(n => !e.fiches[n].destinataire), true);
    verifie('les changements sont rendus', e.fiches.A.aChange, false);
    verifie('les visites restent (pour dire « remélangé » au retour)', e.fiches.A.venu, true);

    const soi = etatAvec(g, ['A', 'B', 'C'], ['A>A']);
    verifie('quelqu\'un qui se gâte : état refusé', !!refus(() => g.verifier_(soi)), true);
    const double = etatAvec(g, ['A', 'B', 'C'], ['A>C', 'B>C']);
    verifie('quelqu\'un gâté deux fois : état refusé', !!refus(() => g.verifier_(double)), true);
    const inconnu = etatAvec(g, ['A', 'B', 'C'], ['A>Zoé']);
    verifie('une personne qui n\'est pas sur la liste : état refusé', !!refus(() => g.verifier_(inconnu)), true);
    verifie('un état sain passe', refus(() => g.verifier_(etatAvec(g, ['A', 'B', 'C'], ['A>B']))), null);
    verifie('deux participants au même nom : refusé', !!refus(() => g.nouvelEtat_(['Léa', 'Lea'])), true);
  }

  section('Au hasard, longtemps : l\'état reste toujours cohérent');
  {
    let pas = 0, premierDefaut = '';
    for (let graine = 1; graine <= 200 && !premierDefaut; graine++) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      const noms = DOUZE.slice(0, 5 + (graine % 8));
      const e = g.nouvelEtat_(noms);
      const auHasard = a => a[Math.floor(g.alea() * a.length)];
      for (let i = 0; i < 60 && !premierDefaut; i++) {
        const r = g.alea(), qui = auHasard(noms);
        if (r < 0.45) refus(() => g.tirer_(e, qui));
        else if (r < 0.8) refus(() => g.changer_(e, qui));
        else if (r < 0.95) {
          const groupe = noms.filter(() => g.alea() < 0.4);
          refus(() => g.remelanger_(e, groupe));
        } else g.toutReinitialiser_(e);
        pas++;
        const d = defautDuTirage(e) || refus(() => g.verifier_(e));
        if (d) premierDefaut = 'graine ' + graine + ', pas ' + i + ' : ' + d;
      }
    }
    verifie(pas + ' opérations au hasard sur 200 parties : aucun défaut', premierDefaut, '');
  }
};
