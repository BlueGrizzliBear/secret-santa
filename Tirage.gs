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
    fiches[n] = { destinataire: '', aChange: false, attente: null, pourquoi: '', aDevoiler: false, venu: false, modifie: null };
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

/**
 * Peut-on donner à chaque offrant un nom différent de la liste, sans qu'aucun
 * ne tombe sur un nom interdit ? (Couplage biparti, chemins augmentants.)
 */
function appariable_(offrants, noms, interdit) {
  if (offrants.length !== noms.length) return false;
  const tenu = Object.create(null);   // nom → offrant qui le tient
  function placer(o, vus) {
    return noms.some(n => {
      if (vus[n] || interdit(o, n)) return false;
      vus[n] = true;
      if (!(n in tenu) || placer(tenu[n], vus)) { tenu[n] = o; return true; }
      return false;
    });
  }
  return offrants.every(o => placer(o, Object.create(null)));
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
 * pourrait se retrouver seul face à son propre nom.
 * Renvoie { offrant: personne }, ou null s'il n'y a aucune solution.
 */
function attribuer_(chapeau, servir, plusTard, interdit) {
  let reste = chapeau.slice();
  const ordre = melange_(servir), choix = {};
  for (let k = 0; k < ordre.length; k++) {
    const qui = ordre[k], suivants = ordre.slice(k + 1).concat(plusTard);
    const possibles = reste.filter(n => !interdit(qui, n) &&
                                        appariable_(suivants, reste.filter(x => x !== n), interdit));
    if (!possibles.length) return null;
    choix[qui] = auHasard_(possibles);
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
  const choix = attribuer_(chapeau_(etat), [qui], plusTard, (o, n) => o === n);
  if (!choix) {
    refuser_('Il ne reste dans le chapeau que ton propre nom. Préviens l\'organisateur : ' +
             'depuis le Super Admin, il peut te remélanger avec deux autres personnes.');
  }
  donner_(f, choix[qui], f.venu ? 'remélangé' : 'premier');
}

/**
 * L'unique changement. Dans l'ordre :
 *   1. le chapeau : l'ancienne personne y retourne, on en tire une autre ;
 *   2. l'échange : avec le plus ancien de la file d'attente, si aucun des deux
 *      ne tombe sur soi ;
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

  const choix = attribuer_(chapeau_(etat).concat([ancien]), [qui], aTirer_(etat),
                           (o, n) => o === n || (o === qui && n === ancien));
  if (choix) {
    donner_(f, choix[qui], 'changement');
    f.aChange = true;
    return 'chapeau';
  }

  const file = etat.noms.filter(n => n !== qui && etat.fiches[n].attente !== null)
      .sort((a, b) => etat.fiches[a].attente - etat.fiches[b].attente);
  const autre = file.find(q => etat.fiches[q].destinataire !== qui && ancien !== q);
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
  const choix = attribuer_(chapeau, groupe, plusTard, (o, n) => o === n || avant[o] === n);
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
