/**
 * Secret Santa — Noël 2026
 *
 * Application web Apps Script : chacun entre son code à 4 chiffres et
 * découvre la personne qu'il gâte. Les règles du tirage sont dans Tirage.gs,
 * le menu du classeur et le Super Admin dans Admin.gs.
 *
 * Données : deux onglets du classeur qui contient ce script.
 *   Participants  Nom · Code · Première visite · Famille (l'organisateur le remplit)
 *   Tirages       Offrant · Destinataire · …            (écrit par l'app, caché)
 *
 * Toute lecture-écriture se fait sous verrou, sur une lecture fraîche : deux
 * personnes qui tirent au même moment ne peuvent pas prendre le même nom.
 */

const ONGLET_PARTICIPANTS = 'Participants';
const ONGLET_TIRAGES = 'Tirages';
const COLONNES_PARTICIPANTS = ['Nom', 'Code', 'Première visite', 'Famille'];   // Famille : en dernier, tapée à la main
const COL_VISITE = COLONNES_PARTICIPANTS.indexOf('Première visite') + 1;
const COLONNES_TIRAGES = ['Offrant', 'Destinataire', 'A changé', 'En attente depuis', 'Pourquoi', 'À dévoiler', 'Modifié le'];
const ATTENTE_VERROU_MS = 30000;

/* ══════════════════════════════════════════════════════════════════════════
 *  1. APPLICATION WEB
 * ══════════════════════════════════════════════════════════════════════════ */

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
      .setTitle('Secret Santa — Noël 2026')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
      // Autorise l'intégration dans la page vitrine (bluegrizzlibear.github.io/secret-santa),
      // pour que chacun garde une adresse courte du début à la fin.
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Inclut Stylesheet.html, Boule.html et JavaScript.html dans Index.html. */
function include(fichier) {
  return HtmlService.createHtmlOutputFromFile(fichier).getContent();
}

/* ══════════════════════════════════════════════════════════════════════════
 *  2. API APPELÉE PAR LA PAGE (google.script.run)
 *     ⚠️ Aucune réponse ne dit qui gâte qui, sauf à chacun sa propre personne.
 * ══════════════════════════════════════════════════════════════════════════ */

/** Entrer avec son code. Au premier passage, on tire son nom dans le chapeau. */
function entrer(req) {
  return sousVerrou_(() => {
    const { etat, participants } = lirePourParticipant_();
    const moi = parCode_(participants, req && req.code);
    const f = etat.fiches[moi.nom];
    if (!f.destinataire) {
      tirer_(etat, moi.nom);
      ecrireTirages_(etat);
    }
    if (!moi.venu) onglet_(ONGLET_PARTICIPANTS).getRange(moi.ligne, COL_VISITE).setValue(new Date());
    return vue_(etat, moi.nom);
  });
}

/** La page a joué la révélation : on ne la rejouera plus. */
function vu(req) {
  return sousVerrou_(() => {
    const { etat, participants } = lirePourParticipant_();
    const moi = parCode_(participants, req && req.code);
    if (etat.fiches[moi.nom].aDevoiler) {
      marquerVu_(etat, moi.nom);
      ecrireTirages_(etat);
    }
    return vue_(etat, moi.nom);
  });
}

/** L'unique changement : chapeau, échange ou file d'attente (voir changer_). */
function changer(req) {
  return sousVerrou_(() => {
    const { etat, participants } = lirePourParticipant_();
    const moi = parCode_(participants, req && req.code);
    const resultat = changer_(etat, moi.nom);
    ecrireTirages_(etat);
    return Object.assign(vue_(etat, moi.nom), { resultat: resultat });
  });
}

/**
 * Tout ce que la page reçoit. Le reste du tirage ne quitte jamais le serveur.
 * `noms` (tous les autres participants) sert au rouleau de la boule ; ce n'est
 * pas un secret, tout le monde sait qui participe.
 */
function vue_(etat, qui) {
  const f = etat.fiches[qui];
  return {
    ok: true,
    nom: qui,
    personne: f.destinataire,
    pourquoi: f.pourquoi,
    aDevoiler: f.aDevoiler,
    aChange: f.aChange,
    attente: f.attente !== null,
    siChange: planChangement_(etat, qui),
    noms: etat.noms.filter(n => n !== qui).sort((a, b) => a.localeCompare(b, 'fr'))
  };
}

/* ══════════════════════════════════════════════════════════════════════════
 *  3. VERROU ET ERREURS
 * ══════════════════════════════════════════════════════════════════════════ */

/** Exécute fn sous le verrou du script. Un refus des règles devient un message pour la page. */
function sousVerrou_(fn) {
  const verrou = LockService.getScriptLock();
  if (!verrou.tryLock(ATTENTE_VERROU_MS)) return echec_('Trop de monde au même moment. Réessaie dans quelques secondes.');
  try {
    const r = fn();
    SpreadsheetApp.flush();   // tout est écrit AVANT de relâcher le verrou
    return r;
  } catch (e) {
    if (e.refus) return echec_(e.message);
    throw e;
  } finally {
    verrou.releaseLock();
  }
}

function echec_(message) {
  return { ok: false, error: message };
}

/**
 * Lecture pour un participant. Si la feuille est incohérente, le détail (qui
 * nomme des tirages) est réservé au Super Admin : le participant n'a qu'un
 * message général.
 */
function lirePourParticipant_() {
  try {
    const lu = lire_();
    verifier_(lu.etat);
    return lu;
  } catch (e) {
    if (!e.refus) throw e;
    return refuser_('Le tirage est à réparer. Préviens l\'organisateur : le Super Admin lui dira quoi faire.');
  }
}

/** Trouve le participant qui a ce code. */
function parCode_(participants, code) {
  const c = String(code || '').trim();
  if (!/^\d{4}$/.test(c)) refuser_('Il faut les 4 chiffres de ton code.');
  const trouves = participants.filter(p => p.code === c);
  if (!trouves.length) refuser_('Ce code ne correspond à personne. Vérifie l\'invitation.');
  if (trouves.length > 1) refuser_('Ce code est attribué deux fois. Préviens l\'organisateur.');
  return trouves[0];
}

/* ══════════════════════════════════════════════════════════════════════════
 *  4. LA FEUILLE
 * ══════════════════════════════════════════════════════════════════════════ */

function classeur_() {
  const ss = SpreadsheetApp.getActive();
  if (!ss) throw new Error('Ce script doit être lié à un Google Sheet (Extensions ▸ Apps Script).');
  return ss;
}

function onglet_(nom) {
  const o = classeur_().getSheetByName(nom);
  if (!o) refuser_('L\'onglet « ' + nom + ' » est introuvable. L\'organisateur doit lancer « 🎄 Noël ▸ Installer les onglets ».');
  return o;
}

function lignes_(o, nbColonnes) {
  const n = o.getLastRow();
  return n < 2 ? [] : o.getRange(2, 1, n - 1, nbColonnes).getValues();
}

const texte_ = v => String(v === null || v === undefined ? '' : v).trim();
const ms_ = v => (v && typeof v.getTime === 'function' ? v.getTime() : null);   // une Date de Sheets, ou rien
const date_ = ms => (ms === null || ms === undefined ? '' : new Date(ms));

/** Les participants : { ligne, nom, code, venu }, dans l'ordre de la feuille. */
function lireParticipants_() {
  return lignes_(onglet_(ONGLET_PARTICIPANTS), COLONNES_PARTICIPANTS.length)
      .map((r, i) => ({ ligne: i + 2, nom: texte_(r[0]), code: texte_(r[1]), venu: texte_(r[2]) !== '', famille: texte_(r[3]) }))
      .filter(p => p.nom);
}

/** L'état complet du tirage, prêt pour les règles de Tirage.gs. */
function lire_() {
  const participants = lireParticipants_();
  const etat = nouvelEtat_(participants.map(p => p.nom));
  // La famille oriente le tirage ; elle ne sort jamais vers le navigateur (vue_, panneau_).
  participants.forEach(p => { etat.fiches[p.nom].venu = p.venu; etat.fiches[p.nom].famille = cle_(p.famille); });
  lignes_(onglet_(ONGLET_TIRAGES), COLONNES_TIRAGES.length).forEach(r => {
    const qui = texte_(r[0]);
    if (!qui) return;
    const f = etat.fiches[qui];
    if (!f) refuser_('L\'onglet Tirages cite « ' + qui + ' », qui n\'est plus dans Participants. ' +
                     'Remets son prénom tel quel, ou tout réinitialise.');
    Object.assign(f, {
      destinataire: texte_(r[1]),
      aChange: r[2] === true,
      attente: ms_(r[3]),
      pourquoi: texte_(r[4]),
      aDevoiler: r[5] === true,
      modifie: ms_(r[6])
    });
  });
  return { etat: etat, participants: participants };
}

/** Réécrit tout l'onglet Tirages (une douzaine de lignes : plus simple et plus sûr qu'un patch). */
function ecrireTirages_(etat) {
  const o = onglet_(ONGLET_TIRAGES), n = o.getLastRow();
  if (n > 1) o.getRange(2, 1, n - 1, COLONNES_TIRAGES.length).clearContent();
  const lignes = etat.noms
      .filter(nom => etat.fiches[nom].destinataire)
      .map(nom => {
        const f = etat.fiches[nom];
        return [nom, f.destinataire, f.aChange, date_(f.attente), f.pourquoi, f.aDevoiler, date_(f.modifie)];
      });
  if (lignes.length) o.getRange(2, 1, lignes.length, COLONNES_TIRAGES.length).setValues(lignes);
}

/** Tire un code à 4 chiffres encore libre (jamais de 0 en tête : Sheets le mangerait). */
function nouveauCode_(pris) {
  for (let essai = 0; essai < 10000; essai++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!pris[code]) { pris[code] = true; return code; }
  }
  throw new Error('Plus aucun code à 4 chiffres disponible.');
}
