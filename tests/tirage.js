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

  section('Répartition : le moins de cadeaux en famille, sans jamais bloquer');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const soi = (o, n) => (o === n ? Infinity : 0);
    verifie('seul avec son propre nom : impossible', g.coutMin_(['A'], ['A'], soi), Infinity);
    verifie('seul avec un autre nom : possible', g.coutMin_(['A'], ['B'], soi), 0);
    verifie('deux qui se tirent l\'un l\'autre : possible', g.coutMin_(['A', 'B'], ['A', 'B'], soi), 0);
    verifie('plus de tireurs que de noms : impossible', g.coutMin_(['A', 'B'], ['C'], soi), Infinity);
    verifie('deux qui veulent le même seul nom permis : impossible',
            g.coutMin_(['A', 'B'], ['A', 'C'], (o, n) => (o === n || n === 'A' ? Infinity : 0)), Infinity);
    verifie('personne à servir : rien à payer', g.coutMin_([], [], soi), 0);
    verifie('tout le monde de la même famille : un cadeau en famille chacun',
            g.coutMin_(['A', 'B'], ['A', 'B'], (o, n) => (o === n ? Infinity : 1)), 2);
    verifie('une seule répartition sans famille : elle est trouvée',
            g.coutMin_(['A', 'B'], ['A', 'B'], (o, n) => (o === n ? 1 : 0)), 0);
    // Les deux répartitions sans famille passent par C ▸ 3, interdit : le mieux possible en coûte 2.
    const m = { A: [Infinity, 0, 1], B: [0, Infinity, 1], C: [1, 1, Infinity] };
    verifie('un nom interdit oblige deux cadeaux en famille',
            g.coutMin_(['A', 'B', 'C'], ['1', '2', '3'], (o, n) => m[o][n - 1]), 2);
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
      g.coutMin_ = () => 0;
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

  section('Remettre un participant à zéro (Super Admin)');
  {
    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'C>D']);
    g.changer_(e, 'A');
    const ancienne = e.fiches.A.destinataire;
    g.remettreAZero_(e, 'A');
    const f = e.fiches.A;
    verifie('A n\'a plus de personne, plus de changement utilisé, rien à dévoiler',
            [f.destinataire, f.aChange, f.attente, f.aDevoiler].join(), ',false,,false');
    verifie('…son ancienne personne retourne dans le chapeau', g.chapeau_(e).includes(ancienne), true);
    verifie('…les autres ne bougent pas', e.fiches.C.destinataire, 'D');
    verifie('…l\'état reste cohérent', defautDuTirage(e), '');
    g.tirer_(e, 'A');
    verifie('A retire, comme un premier tirage', !!e.fiches.A.destinataire && e.fiches.A.pourquoi, 'premier');
    verifie('…et peut de nouveau changer', g.planChangement_(e, 'A') !== null, true);

    const e2 = etatAvec(g, ['A', 'B', 'C', 'D'], ['A>B', 'B>C', 'C>D', 'D>A']);
    g.changer_(e2, 'A');
    g.remettreAZero_(e2, 'A');
    verifie('qui attendait un échange sort de la file', e2.fiches.A.attente, null);
    verifie('…et retire : le seul nom libre, B, son ancienne personne', refus(() => g.tirer_(e2, 'A')) === null && e2.fiches.A.destinataire, 'B');

    const avant = photo(e2);
    verifie('remettre à zéro qui n\'a rien tiré : refusé', !!refus(() => g.remettreAZero_(g.nouvelEtat_(['A', 'B', 'C']), 'A')), true);
    verifie('remettre à zéro un inconnu : refusé', !!refus(() => g.remettreAZero_(e2, 'Zoé')), true);
    verifie('…sans rien changer', photo(e2), avant);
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

  section('Familles : le moins possible de cadeaux dans une même famille');
  {
    const enFamille = e => e.noms.filter(n => {
      const f = e.fiches[n].famille, d = e.fiches[n].destinataire;
      return f && d && f === e.fiches[d].famille;
    }).length;
    /** Le meilleur tirage complet, cherché parmi toutes les permutations : sans rien emprunter au code testé. */
    function meilleur(noms, famille) {
      let min = Infinity;
      (function placer(i, pris, cout) {
        if (cout >= min) return;
        if (i === noms.length) { min = cout; return; }
        noms.forEach(n => {
          if (pris.has(n) || n === noms[i]) return;
          pris.add(n);
          placer(i + 1, pris, cout + (famille[noms[i]] && famille[noms[i]] === famille[n] ? 1 : 0));
          pris.delete(n);
        });
      })(0, new Set(), 0);
      return min;
    }
    /** Chacun tire à son tour, dans un ordre au hasard ; `trafic` modifie le module avant le tirage. */
    function partie(graine, trafic) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      const noms = DOUZE.slice(0, 5 + (graine % 3)), nf = 2 + (graine % 2), famille = {};
      noms.forEach(n => { const k = Math.floor(g.alea() * (nf + 1)); famille[n] = k < nf ? 'famille-' + k : ''; });
      const e = g.nouvelEtat_(noms);
      noms.forEach(n => { e.fiches[n].famille = famille[n]; });
      if (trafic) trafic(g);
      const ordre = noms.slice().sort(() => g.alea() - 0.5);
      let refuses = 0;
      ordre.forEach(n => { if (refus(() => g.tirer_(e, n))) refuses++; });
      return { e, refuses, attendu: meilleur(noms, famille) };
    }
    let ecarts = '', total = 0, refuses = 0;
    for (let graine = 1; graine <= 150; graine++) {
      const r = partie(graine);
      refuses += r.refuses;
      total += enFamille(r.e);
      if (!ecarts && (enFamille(r.e) !== r.attendu || defautDuTirage(r.e)))
        ecarts = 'graine ' + graine + ' : ' + enFamille(r.e) + ' cadeaux en famille, ' + r.attendu + ' possibles — ' + personnes(r.e);
    }
    verifie('150 tirages un par un : autant de cadeaux en famille que le meilleur tirage d\'un coup', ecarts, '');
    verifie('…sans un seul refus', refuses, 0);

    let sansPreference = 0, sansAnticipation = 0;
    for (let graine = 1; graine <= 150; graine++) {
      sansPreference += enFamille(partie(graine, g => { g.memeFamille_ = () => false; }).e);
      sansAnticipation += enFamille(partie(graine, g => {
        const vrai = g.coutMin_;
        g.coutMin_ = (o, n, c) => vrai(o, n, (a, b) => (c(a, b) === Infinity ? Infinity : 0));
      }).e);
    }
    verifie('la préférence compte : sans elle, plus de cadeaux en famille (' + sansPreference + ' contre ' + total + ')',
            sansPreference > total, true);
    verifie('l\'anticipation compte : en choisissant au mieux pour soi seul, plus de cadeaux en famille (' +
            sansAnticipation + ' contre ' + total + ')', sansAnticipation > total, true);
  }
  {
    const familles = (e, f) => Object.keys(f).forEach(n => { e.fiches[n].famille = f[n]; });
    let ecarts = 0;
    for (let graine = 1; graine <= 30; graine++) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      const e = etatAvec(g, ['A', 'B', 'C', 'D', 'E'], ['A>C']);
      familles(e, { A: 'x', B: 'x', C: 'y', D: 'y', E: 'y' });
      if (g.changer_(e, 'A') !== 'chapeau' || !['D', 'E'].includes(e.fiches.A.destinataire)) ecarts++;
    }
    verifie('changer par le chapeau : 30 graines, jamais B, de la même famille que A', ecarts, 0);

    const g = bacASable({ fichiers: ['Tirage.gs'] });
    const e = etatAvec(g, ['A', 'B', 'C', 'D', 'E', 'F'], ['A>C', 'B>E', 'C>F', 'D>A', 'E>B', 'F>D']);
    familles(e, { A: 'x', B: 'x', C: 'y', D: 'y', E: 'z', F: 'z' });
    Object.assign(e.fiches.E, { aChange: true, attente: 1000 });
    Object.assign(e.fiches.F, { aChange: true, attente: 2000 });
    verifie('échange : E attend depuis plus longtemps, mais l\'échange donnerait B à A, de sa famille',
            g.changer_(e, 'A'), 'echange');
    verifie('…A échange donc avec F et prend D', e.fiches.A.destinataire, 'D');
    verifie('…F prend C', e.fiches.F.destinataire, 'C');
    verifie('…E attend toujours', e.fiches.E.attente, 1000);

    // B gâte G, de sa famille : l'échange avec B défait ce cadeau en famille autant qu'il en crée un.
    const g3 = bacASable({ fichiers: ['Tirage.gs'] });
    const e3 = etatAvec(g3, ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
                        ['A>C', 'F>D', 'E>G', 'B>A', 'C>B', 'D>E', 'G>F']);
    familles(e3, { A: 'x', D: 'x', C: 'y', E: 'y', G: 'y', F: 'z', B: '' });
    Object.assign(e3.fiches.F, { aChange: true, attente: 1000 });
    Object.assign(e3.fiches.E, { aChange: true, attente: 2000 });
    verifie('échange : F attend depuis plus longtemps, mais avec E il reste moins de cadeaux en famille',
            g3.changer_(e3, 'A') === 'echange' && e3.fiches.A.destinataire, 'G');
    verifie('…E prend C, F attend toujours', e3.fiches.E.destinataire + ' ' + e3.fiches.F.attente, 'C 1000');

    // Sans famille, on n'est de la famille de personne : deux sans-famille peuvent tomber l'un sur l'autre.
    let entreSansFamille = 0;
    for (let graine = 1; graine <= 40; graine++) {
      const g4 = bacASable({ fichiers: ['Tirage.gs'], graine });
      const e4 = g4.nouvelEtat_(['A', 'B', 'C', 'D']);
      familles(e4, { A: '', B: '', C: 'x', D: 'y' });
      g4.tirer_(e4, 'A');
      if (e4.fiches.A.destinataire === 'B') entreSansFamille++;
    }
    verifie('deux personnes sans famille ne sont pas de la même famille (A tombe parfois sur B)', entreSansFamille > 0, true);

    let refuses = 0, defauts = 0;
    for (let graine = 1; graine <= 50; graine++) {
      const g2 = bacASable({ fichiers: ['Tirage.gs'], graine });
      const noms = ['A', 'B', 'C', 'D', 'E', 'F'], e2 = g2.nouvelEtat_(noms);
      familles(e2, { A: 'x', B: 'x', C: 'x', D: 'x', E: 'x', F: '' });
      noms.slice().sort(() => g2.alea() - 0.5).forEach(n => { if (refus(() => g2.tirer_(e2, n))) refuses++; });
      if (defautDuTirage(e2) || noms.some(n => !e2.fiches[n].destinataire)) defauts++;
    }
    verifie('une famille de 5 sur 6 : 50 tirages, personne n\'est bloqué', refuses + defauts, 0);
  }

  section('Au hasard, longtemps : l\'état reste toujours cohérent');
  {
    let pas = 0, premierDefaut = '';
    for (let graine = 1; graine <= 200 && !premierDefaut; graine++) {
      const g = bacASable({ fichiers: ['Tirage.gs'], graine });
      const noms = DOUZE.slice(0, 5 + (graine % 8));
      const e = g.nouvelEtat_(noms);
      noms.forEach((n, i) => { e.fiches[n].famille = ['rouge', 'verte', 'bleue', ''][i % 4]; });
      const auHasard = a => a[Math.floor(g.alea() * a.length)];
      for (let i = 0; i < 60 && !premierDefaut; i++) {
        const r = g.alea(), qui = auHasard(noms);
        if (r < 0.45) refus(() => g.tirer_(e, qui));
        else if (r < 0.8) refus(() => g.changer_(e, qui));
        else if (r < 0.88) refus(() => g.remettreAZero_(e, qui));
        else if (r < 0.97) {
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
