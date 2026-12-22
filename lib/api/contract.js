/**
 * Shared wire contract between the OI Workbench host API and the Web panel.
 *
 * This module is imported by BOTH halves, so it must stay dependency-free:
 * no Node built-ins, no Cordis, no React. The client bundle inlines the
 * constants and erases the types; the host imports the types only.
 *
 * @module @muyangplus/oi-workbench/api/contract
 */
/** Prefix of every host HTTP route this plugin owns. */
export const API_PREFIX = '/oi-workbench/api';
/** Plugin package name, echoed by `/state`. */
export const PLUGIN_NAME = '@muyangplus/oi-workbench';
/** Online judges a problem package can be built for, in display order. */
export const PACKAGE_LABELS = {
    hydro: 'Hydro',
    hoj: 'HOJ',
    syncoj: 'SyncOJ',
    hustoj: 'HUSTOJ',
    qduoj: 'QDUOJ',
    luogu: '洛谷',
    uoj: 'UOJ',
    domjudge: 'DOMjudge',
    dmoj: 'DMOJ',
};
/** Display name of each OJ kind. */
export const OJ_LABELS = { hydro: 'Hydro', hoj: 'HOJ', syncoj: 'SyncOJ' };
/** Rules each kind of OJ can create a contest with. */
export const CONTEST_RULES = { hydro: ['oi', 'ioi', 'acm'], hoj: ['oi', 'acm'], syncoj: [] };
//# sourceMappingURL=contract.js.map