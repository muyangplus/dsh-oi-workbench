import type { ReactElement, ReactNode } from 'react';
import type { OjKind, OjProfile } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** What the credential of a connection is. */
export declare function secretKind({ kind, user }: {
    readonly kind: OjKind;
    readonly user: string;
}): string;
/** Store the credential, then sign in with it. Resolves to whether the sign-in worked. */
export declare function saveCredential(run: RunAction, profile: OjProfile, value: string): Promise<boolean>;
export declare function CredentialForm(props: {
    readonly profile: OjProfile;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onSaved?: () => void;
    /** More buttons. */
    readonly children?: ReactNode;
}): ReactElement;
