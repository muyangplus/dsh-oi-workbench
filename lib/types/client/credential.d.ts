import type { ReactElement, ReactNode } from 'react';
import type { OjKind, OjProfile } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** How to sign in: with a user name and password, or with a cookie or token. */
export type SignInMode = 'password' | 'token';
export declare function signInHint(kind: OjKind, mode: SignInMode): string;
/** Usual environment variable for the credential of a connection. */
export declare function usualCredentialName(kind: OjKind, mode: SignInMode): string;
export declare function SignInModes(props: {
    readonly kind: OjKind;
    readonly value: SignInMode;
    readonly onChange: (mode: SignInMode) => void;
}): ReactElement;
/** Sign in to a saved connection. Resolves to whether it worked. */
export declare function signIn(run: RunAction, profile: OjProfile, mode: SignInMode, secret: string): Promise<boolean>;
export declare function CredentialForm(props: {
    readonly profile: OjProfile;
    readonly disabled: boolean;
    readonly run: RunAction;
    readonly onSaved?: () => void;
    /** More buttons. */
    readonly children?: ReactNode;
}): ReactElement;
