/**
 * Tests — node tests/run-tests.js
 *
 * Tout tourne hors ligne : les vrais .gs sont chargés dans un bac à sable
 * Node avec un faux classeur (voir bac-a-sable.js).
 */
'use strict';

const { bilan } = require('./outils');

require('./tirage')();
require('./serveur')();
require('./depot')();
bilan();
