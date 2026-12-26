/**
 * Language map of an OJ connection: which languages of the OJ stand for each
 * local one, and which of them new problems accept. Changes are saved at once.
 *
 * @module @muyangplus/algohone/client/languages
 */
import type { ReactElement } from 'react';
import type { OjProfile } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** Shows nothing for an OJ that does not take languages with a problem. */
export declare function LanguageMap({ profile, configured, disabled, run }: {
    readonly profile: OjProfile;
    readonly configured: boolean;
    readonly disabled: boolean;
    readonly run: RunAction;
}): ReactElement | null;
