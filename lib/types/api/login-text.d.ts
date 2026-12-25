/**
 * Finding the login state in whatever was pasted from the browser: one value, a cookie, request headers, a request
 * copied as cURL, fetch or PowerShell, or cookies exported as a table or as JSON.
 *
 * @module @muyangplus/algohone/api/login-text
 */
import type { OjKind } from './contract.js';
/**
 * Find the login state of one OJ in pasted text.
 * @param kind - the OJ it is for.
 * @param pasted - text as pasted by the user.
 * @returns the cookie header or the token; an `Error` that never quotes the text when there is none.
 */
export declare function readLogin(kind: OjKind, pasted: string): string;
