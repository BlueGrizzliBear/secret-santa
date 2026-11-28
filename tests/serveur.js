/**
 * Le serveur (Code.gs) et le classeur (Admin.gs), sur un faux classeur :
 * le menu installe les onglets, les appels de la page lisent et écrivent la
 * feuille, et rien de secret ne sort vers le navigateur.
 */
'use strict';

const { bacASable } = require('./bac-a-sable');
const { verifie, section, defautDuTirage } = require('./outils');

const NOMS = ['Alice', 'Bruno', 'Camille', 'Dimitri', 'Élodie', 'Farid',
              'Garance', 'Hector', 'Iris', 'Jonas', 'Katia', 'Lucien'];
const MDP = 'sapin-de-test';

/** Une fausse interface du classeur : répond aux invites dans l'ordre prévu. */
function fausseUi(reponses) {
  const ui = {
    ButtonSet: { OK: 'OK', OK_CANCEL: 'OK_CANCEL', YES_NO: 'YES_NO' },
    Button: { OK: 'OK', CANCEL: 'CANCEL', YES: 'YES', NO: 'NO' },
    alertes: [],
    createMenu: () => { const m = { addItem: () => m, addSeparator: () => m, addToUi: () => m }; return m; },
    prompt: () => {
      const r = reponses.shift();
      if (r === undefined) throw new Error('invite inattendue');
      return { getSelectedButton: () => (r === null ? 'CANCEL' : 'OK'), getResponseText: () => r || '' };
    },
    alert: (...args) => { ui.alertes.push(args.filter(a => typeof a === 'string').join(' ')); return reponses.length ? reponses.shift() : 'OK'; },
  };
  return ui;
}

/** Un classeur installé, avec des participants, leurs codes et un mot de passe. */
function partie(o = {}) {
  const ui = fausseUi([]);
  const g = bacASable({ graine: o.graine || 7, ui });
  g.ui = ui;
  g.installer();
  ui.prompt = fausseUi([(o.noms || NOMS).join(', ')]).prompt;
  g.ajouterParticipants();
  g.monde.proprietes.MOT_DE_PASSE_ADMIN = MDP;
  g.code = nom => String(onglet(g, 'Participants').valeurs.find(r => r[0] === nom)[1]);
  return g;
}
const onglet = (g, nom) => g.monde.classeur.getSheetByName(nom);
/** Ce que dit l'onglet Tirages : { offrant: destinataire }. */
function tirages(g) {
  const t = {};
  onglet(g, 'Tirages').valeurs.slice(1).forEach(r => { if (r[0]) t[r[0]] = r[1]; });
  return t;
}
const photoTirages = g => JSON.stringify(onglet(g, 'Tirages').valeurs);

const CLES_VUE = ['ok', 'nom', 'personne', 'pourquoi', 'aDevoiler', 'aChange', 'attente', 'siChange', 'noms', 'resultat'];

/** Une réponse au navigateur ne doit nommer que soi, sa personne et la liste des participants. */
function fuite(g, r) {
  if (!r.ok) return /Alice|Bruno|Camille|Dimitri|Élodie|Farid|Garance|Hector|Iris|Jonas|Katia|Lucien/.test(r.error) ? 'erreur qui nomme : ' + r.error : '';
  const cles = Object.keys(r).filter(k => !CLES_VUE.includes(k));
  if (cles.length) return 'champs inattendus : ' + cles;
  if (r.personne !== tirages(g)[r.nom]) return r.nom + ' reçoit ' + r.personne + ' au lieu de sa personne';
  const reste = JSON.stringify(Object.assign({}, r, { nom: 0, personne: 0, noms: 0 }));
  const nomme = NOMS.find(n => reste.includes(n));
  return nomme ? 'la réponse à ' + r.nom + ' nomme ' + nomme : '';
}

/** Comme Sheets ne le fait pas : sans casse ni accents. Écrit ici, sans rien emprunter au code testé. */
const sansAccents = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Écrit les familles dans la colonne D de Participants : { nom: famille }. */
function ecrireFamilles(g, familles) {
  onglet(g, 'Participants').valeurs.slice(1).forEach(r => { if (r[0] in familles) r[3] = familles[r[0]]; });
}
/** Une réponse, participant ou Super Admin, qui laisse passer une famille. Renvoie la famille, ou ''. */
function familleSortie(r, familles) {
  const texte = sansAccents(JSON.stringify(r));
  return Object.values(familles).map(sansAccents).find(f => texte.includes(f)) || '';
}
const enFamille = (g, familles) => {
  const t = tirages(g), f = n => sansAccents(familles[n] || '');
  return Object.keys(t).filter(n => f(n) && f(n) === f(t[n])).length;
};

module.exports = function () {

  section('Le menu du classeur');
  {
    const g = partie();
    const noms = g.monde.classeur.getSheets().map(o => o.getName());
    verifie('deux onglets, la feuille vide d\'origine est reprise', noms.join(','), 'Participants,Tirages');
    verifie('l\'onglet Tirages est caché', onglet(g, 'Tirages').isSheetHidden(), true);
    g.installer();
    verifie('installer deux fois ne casse rien', g.monde.classeur.getSheets().length, 2);
    const p = onglet(g, 'Participants').valeurs.slice(1);
    verifie('les 12 participants sont importés', p.length, 12);
    const codes = p.map(r => String(r[1]));
    verifie('chacun a un code à 4 chiffres qui ne commence pas par 0', codes.every(c => /^[1-9]\d{3}$/.test(c)), true);
    verifie('les codes sont tous différents', new Set(codes).size, 12);

    g.ui.prompt = fausseUi(['alice, Mathis ; Nour']).prompt;
    g.ajouterParticipants();
    const apres = onglet(g, 'Participants').valeurs.slice(1).map(r => r[0]);
    verifie('réimporter n\'ajoute que les nouveaux (« alice » est déjà là)', apres.length, 14);
    verifie('…et ne touche pas aux codes existants', onglet(g, 'Participants').valeurs.slice(1, 13).map(r => String(r[1])).join(), codes.join());

    const p2 = onglet(g, 'Participants').valeurs;
    p2[0] = ['Nom', 'Code', 'Première visite'];   // un classeur installé avant la colonne Famille
    const lignes = JSON.stringify(p2.slice(1));
    g.installer();
    verifie('réinstaller ajoute l\'en-tête Famille en D1', p2[0][3], 'Famille');
    verifie('…sans toucher aux participants', JSON.stringify(p2.slice(1)), lignes);

    g.ui.prompt = fausseUi(['court']).prompt;
    g.definirMotDePasse();
    verifie('mot de passe trop court : refusé', g.monde.proprietes.MOT_DE_PASSE_ADMIN, MDP);
    g.ui.prompt = fausseUi(['un-vrai-mot-de-passe']).prompt;
    g.definirMotDePasse();
    verifie('mot de passe enregistré dans les propriétés du script', g.monde.proprietes.MOT_DE_PASSE_ADMIN, 'un-vrai-mot-de-passe');
  }

  section('Entrer avec son code');
  {
    const g = partie();
    verifie('pas 4 chiffres : refusé', g.entrer({ code: '12' }).ok, false);
    verifie('code inconnu : refusé', g.entrer({ code: '0000' }).ok, false);
    const codes = NOMS.map(g.code), voisin = g.code('Alice').slice(0, 3) +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(d => !codes.includes(g.code('Alice').slice(0, 3) + d));
    verifie('le code d\'Alice à un chiffre près : refusé', g.entrer({ code: voisin }).ok, false);
    const r = g.entrer({ code: g.code('Alice') });
    verifie('bon code : on entre', r.ok, true);
    verifie('c\'est bien Alice', r.nom, 'Alice');
    verifie('elle a tiré quelqu\'un d\'autre qu\'elle', !!r.personne && r.personne !== 'Alice', true);
    verifie('…à dévoiler, comme premier tirage', r.aDevoiler && r.pourquoi, 'premier');
    verifie('le tirage est écrit dans l\'onglet Tirages', tirages(g).Alice, r.personne);
    const visite = onglet(g, 'Participants').valeurs[1][2];
    verifie('sa première visite est notée', typeof visite.getTime, 'function');
    verifie('la boule reçoit les autres prénoms, pas le sien', r.noms.length === 11 && !r.noms.includes('Alice'), true);
    const r2 = g.entrer({ code: ' ' + g.code('Alice') + ' ' });
    verifie('revenir ne retire pas', r2.personne, r.personne);
    verifie('…et ne réécrit pas la première visite', onglet(g, 'Participants').valeurs[1][2], visite);
    g.vu({ code: g.code('Alice') });
    verifie('une fois vu, plus rien à dévoiler, même en revenant', g.entrer({ code: g.code('Alice') }).aDevoiler, false);

    onglet(g, 'Participants').valeurs[2][1] = Number(g.code('Bruno'));
    verifie('un code que Sheets a converti en nombre marche encore', g.entrer({ code: g.code('Bruno') }).nom, 'Bruno');

    g.monde.verrouLibre = false;
    const occupe = g.entrer({ code: g.code('Camille') });
    verifie('serveur occupé : on le dit, sans rien écrire', !occupe.ok && /monde/.test(occupe.error) && !tirages(g).Camille, true);
  }

  section('Changer, et ce qui sort vers le navigateur');
  {
    let fuites = '', defauts = '', familles = '';
    const FAMILLES = {};
    NOMS.forEach((n, i) => { FAMILLES[n] = ['Famille-Rouge', 'Famille-Verte', 'Famille-Bleue'][i % 3]; });
    for (let graine = 1; graine <= 12 && !fuites && !defauts && !familles; graine++) {
      const g = partie({ graine });
      ecrireFamilles(g, FAMILLES);
      // Chaque réponse est confrontée à la feuille au moment où elle part.
      const audit = r => {
        if ('nom' in r || !r.ok) fuites = fuites || fuite(g, r);
        familles = familles || familleSortie(r, FAMILLES);
      };
      const ordre = NOMS.slice().sort(() => g.alea() - 0.5);
      ordre.forEach(n => audit(g.entrer({ code: g.code(n) })));
      ordre.filter(() => g.alea() < 0.5).forEach(n => audit(g.changer({ code: g.code(n) })));
      audit(g.adminRemelanger({ motDePasse: MDP, noms: ordre.slice(0, 4) }));
      audit(g.adminEtat({ motDePasse: MDP }));
      // Les refus aussi : leurs messages ne doivent pas plus citer une famille que les réponses.
      ordre.forEach(n => audit(g.changer({ code: g.code(n) })));
      ordre.forEach(n => audit(g.changer({ code: g.code(n) })));
      audit(g.entrer({ code: '0000' }));
      audit(g.adminRemelanger({ motDePasse: MDP, noms: ordre.slice(0, 2) }));
      audit(g.adminEtat({ motDePasse: 'faux' }));
      ordre.forEach(n => audit(g.entrer({ code: g.code(n) })));
      const e = g.lire_().etat;
      defauts = defautDuTirage(e);
    }
    verifie('12 parties complètes : aucune réponse ne nomme ce qu\'elle ne devrait pas', fuites, '');
    verifie('…aucune, Super Admin compris, ne laisse passer une famille', familles, '');
    verifie('…et la feuille reste cohérente', defauts, '');
  }
  {
    // Chaque famille tapée de trois façons : la casse et les accents ne comptent pas.
    // (Comparées telles quelles, ce seraient six familles d'une personne, et rien n'empêcherait Alice ▸ Bruno.)
    const SIX = NOMS.slice(0, 6), FAMILLES = {
      Alice: 'Famille-Rouge', Bruno: 'famille-rouge', Camille: 'FAMILLE-ROUGÉ',
      Dimitri: 'Famille-Verte', Élodie: 'famille-verte', Farid: 'FAMILLE-VÉRTE' };
    let total = 0;
    for (let graine = 1; graine <= 20; graine++) {
      const g = partie({ graine, noms: SIX });
      ecrireFamilles(g, FAMILLES);
      SIX.slice().sort(() => g.alea() - 0.5).forEach(n => g.entrer({ code: g.code(n) }));
      total += enFamille(g, FAMILLES) + (Object.keys(tirages(g)).length === 6 ? 0 : 100);
    }
    verifie('deux familles de trois, lues dans la colonne Famille : 20 parties, aucun cadeau en famille', total, 0);
  }
  {
    const g = partie({ noms: ['Alice', 'Bruno', 'Camille', 'Dimitri'] });
    ['Alice', 'Bruno', 'Camille', 'Dimitri'].forEach(n => g.entrer({ code: g.code(n) }));
    const a = g.entrer({ code: g.code('Alice') });
    verifie('tout le monde a tiré : changer mène à la file d\'attente', a.siChange, 'attente');
    const c = g.changer({ code: g.code('Alice') });
    verifie('Alice change : elle attend', c.ok && c.resultat, 'attente');
    verifie('…en gardant sa personne', c.personne, a.personne);
    verifie('…et la page le sait', c.attente, true);
    const avant = photoTirages(g);
    const encore = g.changer({ code: g.code('Alice') });
    verifie('changer encore : refusé', encore.ok, false);
    verifie('…sans rien écrire', photoTirages(g), avant);
  }

  section('Le Super Admin');
  {
    const g = partie();
    verifie('mauvais mot de passe : refusé', g.adminEtat({ motDePasse: 'faux' }).ok, false);
    delete g.monde.proprietes.MOT_DE_PASSE_ADMIN;
    verifie('pas encore de mot de passe : refusé', g.adminEtat({ motDePasse: '' }).ok, false);
    g.monde.proprietes.MOT_DE_PASSE_ADMIN = MDP;

    NOMS.slice(0, 6).forEach(n => g.entrer({ code: g.code(n) }));
    const a = g.adminEtat({ motDePasse: MDP });
    verifie('il voit les 12 participants et leurs codes', a.participants.length === 12 && a.participants[0].code === g.code('Alice'), true);
    verifie('qui a ouvert la page', a.participants.filter(p => p.statut === 'ouvert').length, 6);
    verifie('combien ont tiré', a.tires, 6);

    // Le panneau ne dépend pas de qui gâte qui : on échange deux personnes dans la feuille, il ne bouge pas.
    const t = onglet(g, 'Tirages').valeurs;
    const i = t.findIndex(r => r[0] === 'Alice'), j = t.findIndex(r => r[0] === 'Bruno');
    if (t[i][1] !== 'Bruno' && t[j][1] !== 'Alice') {
      [t[i][1], t[j][1]] = [t[j][1], t[i][1]];
      verifie('échanger deux tirages dans la feuille ne change rien au panneau',
              JSON.stringify(g.adminEtat({ motDePasse: MDP })), JSON.stringify(a));
    }

    // Remettre quelqu'un à zéro : un sucre d'orge sur la ligne de qui a tiré.
    const aRemettre = () => g.adminEtat({ motDePasse: MDP }).participants.filter(p => p.peutRemettre).map(p => p.nom).join();
    verifie('le sucre d\'orge est sur la ligne des 6 qui ont tiré', aRemettre(), NOMS.slice(0, 6).join());
    verifie('Alice change', g.changer({ code: g.code('Alice') }).ok, true);
    verifie('mauvais mot de passe : refusé', g.adminRemettreAZero({ motDePasse: 'faux', nom: 'Alice' }).ok, false);
    const photo = photoTirages(g);
    verifie('remettre à zéro qui n\'a pas tiré : refusé', g.adminRemettreAZero({ motDePasse: MDP, nom: 'Lucien' }).ok, false);
    verifie('…sans rien écrire', photoTirages(g), photo);
    const zero = g.adminRemettreAZero({ motDePasse: MDP, nom: 'Alice' });
    verifie('remettre Alice à zéro', zero.ok && /Alice/.test(zero.message), true);
    verifie('…son tirage est effacé de la feuille', 'Alice' in tirages(g), false);
    const ligneAlice = r => r.participants.find(p => p.nom === 'Alice');
    verifie('…sa première visite aussi : le panneau dit « pas encore »', ligneAlice(zero).statut, 'jamais');
    verifie('…et plus de sucre d\'orge sur sa ligne', ligneAlice(zero).peutRemettre, false);
    const revient = g.entrer({ code: g.code('Alice') });
    verifie('Alice revient : elle retire, comme un premier tirage', !!revient.personne && revient.aDevoiler && revient.pourquoi, 'premier');
    verifie('…et peut de nouveau changer', revient.aChange, false);
    verifie('…sa visite est notée de nouveau', ligneAlice(g.adminEtat({ motDePasse: MDP })).statut, 'ouvert');

    verifie('remélanger 2 personnes : refusé', g.adminRemelanger({ motDePasse: MDP, noms: ['Alice', 'Bruno'] }).ok, false);
    const avant = tirages(g);
    const r = g.adminRemelanger({ motDePasse: MDP, noms: ['Alice', 'Bruno', 'Camille'] });
    verifie('remélanger 3 personnes', r.ok, true);
    const apres = tirages(g);
    verifie('chacune a une autre personne', ['Alice', 'Bruno', 'Camille'].every(n => apres[n] !== avant[n]), true);
    verifie('les autres n\'ont pas bougé', ['Dimitri', 'Élodie', 'Farid'].every(n => apres[n] === avant[n]), true);
    verifie('le message ne nomme personne de leurs personnes', /\d personnes/.test(r.message), true);

    const z = g.adminToutReinitialiser({ motDePasse: MDP });
    verifie('tout réinitialiser', z.ok, true);
    verifie('l\'onglet Tirages est vide', Object.keys(tirages(g)).length, 0);
    verifie('les premières visites restent', g.adminEtat({ motDePasse: MDP }).participants.filter(p => p.statut === 'ouvert').length, 6);
    verifie('qui revient retire, en « remélangé »', g.entrer({ code: g.code('Alice') }).pourquoi, 'remélangé');
  }

  section('Une feuille abîmée à la main');
  {
    const g = partie();
    NOMS.forEach(n => g.entrer({ code: g.code(n) }));
    onglet(g, 'Participants').valeurs.find(r => r[0] === 'Bruno')[0] = 'Bruno M.';
    const r = g.entrer({ code: g.code('Alice') });
    verifie('un prénom renommé après le tirage : la page refuse', r.ok, false);
    verifie('…en disant à l\'organisateur quoi faire', /organisateur/.test(r.error), true);
    verifie('…sans nommer personne (le détail trahirait des tirages)', fuite(g, r), '');
    const a = g.adminEtat({ motDePasse: MDP });
    verifie('le Super Admin s\'ouvre quand même, avec l\'alerte', a.ok && /Bruno/.test(a.alerte), true);
    g.adminToutReinitialiser({ motDePasse: MDP });
    verifie('tout réinitialiser répare', g.entrer({ code: g.code('Alice') }).ok, true);
  }
};
