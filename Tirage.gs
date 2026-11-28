/**
 * Les règles du tirage. Pures : rien ici ne lit ni n'écrit la feuille, ce
 * qui permet de les tester hors ligne (tests/tirage.js).
 *
 * Un état : { noms: [...], fiches: { nom: fiche } }, une fiche par participant :
 *   destinataire  la personne qu'il gâte ('' tant qu'il n'a pas tiré)
 *   aChange       il a utilisé son unique changement
 *   attente       depuis quand il attend un échange (ms), null s'il n'attend pas
 *   pourquoi      la dernière raison de son tirage : premier, changement, échange, remélangé
 *   aDevoiler     sa personne a changé depuis qu'il l'a vue : la page rejoue la révélation
 *   venu          il a déjà ouvert la page (lu dans Participants, jamais écrit ici)
 *   modifie       quand sa personne a changé pour la dernière fois (ms)
 *   famille       sa famille, en clé (cle_) ; '' s'il n'en a pas. Elle oriente le tirage
 *                 et n'est jamais montrée.
 *
 * « Le chapeau », ce sont les participants que personne ne gâte encore.
 * Il compte toujours autant de noms qu'il reste de gens à tirer.
 */

/** À deux, chacun saurait qui l'autre gâtait. */
const GROUPE_MIN = 3;

function refuser_(message) {
  const e = new Error(message);
  e.refus = true;   // une règle dit non : on l'explique, ce n'est pas un plantage
  throw e;
}

function cle_(nom) {
  return String(nom).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function nouvelEtat_(noms) {
  const vus = {};
  noms.forEach(n => {
    if (vus[cle_(n)]) refuser_('« ' + vus[cle_(n)] + ' » et « ' + n + ' » se confondent dans la liste des participants. ' +
                               'L\'organisateur doit les distinguer (ex. « Léa B. » et « Léa M. »).');
    vus[cle_(n)] = n;
  });
  const fiches = {};
  noms.forEach(n => {
    fiches[n] = { destinataire: '', aChange: false, attente: null, pourquoi: '', aDevoiler: false, venu: false, modifie: null,
                  famille: '' };
  });
  return { noms: noms.slice(), fiches: fiches };
}

function chapeau_(etat) {
  const gates = {};
  etat.noms.forEach(n => { if (etat.fiches[n].destinataire) gates[etat.fiches[n].destinataire] = true; });
  return etat.noms.filter(n => !gates[n]);
}

function aTirer_(etat) {
  return etat.noms.filter(n => !etat.fiches[n].destinataire);
}

/** Sans famille, on n'est de la famille de personne. */
function memeFamille_(etat, a, b) {
  const f = etat.fiches[a].famille;
  return !!f && f === etat.fiches[b].famille;
}

/**
 * Le moins qu'on puisse payer pour donner à chaque offrant un nom différent de
 * la liste. cout(o, n) vaut 0, 1 (un cadeau dans sa famille) ou Infinity
 * (interdit) ; Infinity s'il n'y a aucune solution. (Méthode hongroise.)
 */
function coutMin_(offrants, noms, cout) {
  const n = noms.length;
  if (offrants.length !== n) return Infinity;
  const M = n + 1;   // un seul interdit coûte plus que tous les cadeaux en famille réunis
  const a = offrants.map(o => noms.map(x => Math.min(cout(o, x), M)));
  const zero = () => new Array(n + 1).fill(0);
  const u = zero(), v = zero(), p = zero(), way = zero();
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(n + 1).fill(Infinity), pris = new Array(n + 1).fill(false);
    do {
      pris[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (pris[j]) continue;
        const c = a[i0 - 1][j - 1] - u[i0] - v[j];
        if (c < minv[j]) { minv[j] = c; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (pris[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  let total = 0;
  for (let j = 1; j <= n; j++) total += a[p[j] - 1][j - 1];
  return total >= M ? Infinity : total;
}

function auHasard_(liste) {
  return liste[Math.floor(Math.random() * liste.length)];
}

function melange_(liste) {
  const a = liste.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)), t = a[i];
    a[i] = a[j]; a[j] = t;
  }
  return a;
}

/**
 * Tire une personne pour chacun de `servir`, au hasard, dans `chapeau`.
 * Chaque choix laisse une solution à ceux qui restent, y compris `plusTard`
 * (ceux qui tireront à leur prochaine visite) : sans ça, le dernier à passer
 * pourrait se retrouver seul face à son propre nom. Et parmi ces choix, seuls
 * restent ceux qui permettent encore de finir avec le moins possible de cadeaux
 * dans une même famille : tirés un par un, on finit aussi bien que tirés d'un coup.
 * Renvoie { offrant: personne }, ou null s'il n'y a aucune solution.
 */
function attribuer_(etat, chapeau, servir, plusTard, interdit) {
  const cout = (o, n) => (interdit(o, n) ? Infinity : memeFamille_(etat, o, n) ? 1 : 0);
  let reste = chapeau.slice();
  const ordre = melange_(servir), choix = {};
  for (let k = 0; k < ordre.length; k++) {
    const qui = ordre[k], suivants = ordre.slice(k + 1).concat(plusTard), prix = {};
    reste.forEach(n => {
      const c = cout(qui, n);
      prix[n] = c === Infinity ? c : c + coutMin_(suivants, reste.filter(x => x !== n), cout);
    });
    const mieux = Math.min.apply(null, reste.map(n => prix[n]));
    if (mieux === Infinity) return null;
    choix[qui] = auHasard_(reste.filter(n => prix[n] === mieux));
    reste = reste.filter(x => x !== choix[qui]);
  }
  return choix;
}

function donner_(fiche, personne, pourquoi) {
  fiche.destinataire = personne;
  fiche.pourquoi = pourquoi;
  fiche.aDevoiler = true;
  fiche.modifie = Date.now();
}

function fiche_(etat, qui) {
  const f = etat.fiches[qui];
  if (!f) refuser_('« ' + qui + ' » n\'est pas sur la liste des participants.');
  return f;
}

/** Premier passage (ou premier après une remise à zéro) : on tire dans le chapeau. */
function tirer_(etat, qui) {
  const f = fiche_(etat, qui);
  if (f.destinataire) refuser_('Tu as déjà tiré ton nom.');
  const plusTard = aTirer_(etat).filter(n => n !== qui);
  const choix = attribuer_(etat, chapeau_(etat), [qui], plusTard, (o, n) => o === n);
  if (!choix) {
    refuser_('Il ne reste dans le chapeau que ton propre nom. Préviens l\'organisateur : ' +
             'depuis le Super Admin, il peut te remélanger avec deux autres personnes.');
  }
  donner_(f, choix[qui], f.venu ? 'remélangé' : 'premier');
}

/**
 * L'unique changement. Dans l'ordre :
 *   1. le chapeau : l'ancienne personne y retourne, on en tire une autre ;
 *   2. l'échange : avec quelqu'un de la file d'attente, si aucun des deux ne
 *      tombe sur soi ; d'abord celui après qui il reste le moins de cadeaux en
 *      famille, puis le plus ancien ;
 *   3. sinon, la file d'attente. On garde sa personne jusqu'à ce que
 *      quelqu'un d'autre change, ou que l'organisateur remélange.
 * Renvoie 'chapeau', 'echange' ou 'attente'.
 */
function changer_(etat, qui) {
  const f = fiche_(etat, qui);
  if (!f.destinataire) refuser_('Tu n\'as pas encore tiré de nom.');
  if (f.attente !== null) refuser_('Ton changement est déjà demandé : tu attends un échange.');
  if (f.aChange) refuser_('Tu as déjà utilisé ton changement.');
  const ancien = f.destinataire;

  const choix = attribuer_(etat, chapeau_(etat).concat([ancien]), [qui], aTirer_(etat),
                           (o, n) => o === n || (o === qui && n === ancien));
  if (choix) {
    donner_(f, choix[qui], 'changement');
    f.aChange = true;
    return 'chapeau';
  }

  // Ce que l'échange change au compte des cadeaux en famille : les deux qu'il crée, moins celui de l'autre qu'il défait.
  // (Celui de qui, vers ancien, disparaît quel que soit l'autre.)
  const enFamille = q => Number(memeFamille_(etat, qui, etat.fiches[q].destinataire)) + Number(memeFamille_(etat, q, ancien)) -
                         Number(memeFamille_(etat, q, etat.fiches[q].destinataire));
  const autre = etat.noms
      .filter(q => q !== qui && etat.fiches[q].attente !== null && etat.fiches[q].destinataire !== qui && ancien !== q)
      .sort((a, b) => enFamille(a) - enFamille(b) || etat.fiches[a].attente - etat.fiches[b].attente)[0];
  if (autre) {
    const fq = etat.fiches[autre];
    donner_(f, fq.destinataire, 'échange');
    donner_(fq, ancien, 'échange');
    fq.attente = null;
    f.aChange = true;
    return 'echange';
  }

  f.attente = Date.now();
  f.aChange = true;
  return 'attente';
}

/** Ce que ferait un changement maintenant, sans rien toucher. null s'il n'y a plus droit. */
function planChangement_(etat, qui) {
  const f = fiche_(etat, qui);
  if (!f.destinataire || f.aChange || f.attente !== null) return null;
  // L'issue (chapeau, échange ou attente) ne dépend pas du hasard, seulement de l'état.
  return changer_({ noms: etat.noms, fiches: JSON.parse(JSON.stringify(etat.fiches)) }, qui);
}

/**
 * Super Admin : les personnes du groupe sont redistribuées entre ses membres.
 * Personne ne retombe sur la même, ni sur soi ; les autres ne bougent pas.
 * Chaque membre peut de nouveau changer une fois.
 */
function remelanger_(etat, groupe) {
  const vus = {};
  groupe.forEach(n => {
    fiche_(etat, n);
    if (vus[n]) refuser_('« ' + n + ' » est coché deux fois.');
    vus[n] = true;
  });
  if (groupe.length < GROUPE_MIN) refuser_('Coche au moins ' + GROUPE_MIN + ' personnes.');

  const avant = {};
  groupe.forEach(n => { avant[n] = etat.fiches[n].destinataire; });
  const chapeau = chapeau_(etat).concat(groupe.map(n => avant[n]).filter(Boolean));
  const plusTard = aTirer_(etat).filter(n => !vus[n]);
  const choix = attribuer_(etat, chapeau, groupe, plusTard, (o, n) => o === n || avant[o] === n);
  if (!choix) {
    refuser_('Impossible avec ce groupe : quelqu\'un retomberait sur la même personne ou sur soi. ' +
             'Coche quelqu\'un de plus.');
  }
  groupe.forEach(n => {
    const f = etat.fiches[n];
    // Qui n'a jamais vu son premier nom le découvre comme un premier tirage.
    const jamaisVu = !f.venu && (!avant[n] || (f.aDevoiler && f.pourquoi === 'premier'));
    donner_(f, choix[n], jamaisVu ? 'premier' : 'remélangé');
    f.aChange = false;
    f.attente = null;
  });
}

/**
 * Super Admin : efface le tirage et le changement de quelqu'un, comme s'il n'était jamais venu.
 * Son ancienne personne retourne dans le chapeau, il retire à sa prochaine visite, et les autres
 * ne bougent pas. (Si tous les autres ont déjà tiré, le chapeau ne contient que son ancienne
 * personne : il la retire. Pour lui en donner une autre, il faut un remélange.)
 */
function remettreAZero_(etat, qui) {
  const f = fiche_(etat, qui);
  if (!f.destinataire) refuser_('« ' + qui + ' » n\'a encore rien tiré : rien à remettre à zéro.');
  Object.assign(f, { destinataire: '', aChange: false, attente: null, pourquoi: '', aDevoiler: false, modifie: null, venu: false });
}

/** Efface tous les tirages et les changements. Les visites restent. */
function toutReinitialiser_(etat) {
  etat.noms.forEach(n => {
    const f = etat.fiches[n];
    Object.assign(f, { destinataire: '', aChange: false, attente: null, pourquoi: '', aDevoiler: false, modifie: null });
  });
}

function marquerVu_(etat, qui) {
  fiche_(etat, qui).aDevoiler = false;
}

/**
 * Un état lu dans la feuille peut avoir été abîmé à la main. Plutôt que de
 * deviner, on refuse et on dit à l'organisateur quoi faire.
 */
function verifier_(etat) {
  const gates = {};
  const casse = raison => refuser_('Le tirage est incohérent : ' + raison + '. L\'organisateur doit le corriger ' +
                                   'dans l\'onglet Tirages, ou tout réinitialiser depuis le Super Admin.');
  etat.noms.forEach(n => {
    const f = etat.fiches[n], d = f.destinataire;
    if (f.attente !== null && !(d && f.aChange)) casse(n + ' attend un échange sans avoir de personne');
    if (!d) return;
    if (d === n) casse(n + ' se gâte lui-même');
    if (!etat.fiches[d]) casse(n + ' gâte « ' + d + ' », qui n\'est pas dans Participants');
    if (gates[d]) casse(d + ' est gâté par ' + gates[d] + ' et par ' + n);
    gates[d] = n;
  });
}
