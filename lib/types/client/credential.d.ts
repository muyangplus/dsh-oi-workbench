import type { ReactElement, ReactNode } from 'react';
import type { OjKind, OjProfile, RememberProblem } from '../api/contract.js';
import type { RunAction } from './shared.js';
/** How to sign in: with a user name and password, or with a login copied from the browser. */
export type SignInMode = 'password' | 'token';
export declare function signInHint(kind: OjKind, mode: SignInMode, remember: boolean): string;
/** Why the operating system cannot keep passwords. */
export declare const RememberBlocked: import("react").Context<RememberProblem | null>;
/** Choice to have the operating system keep the password. */
export declare function RememberCheck(props: {
    readonly checked: boolean;
    readonly onChange: (checked: boolean) => void;
}): ReactElement;
/** Usual environment variable for the credential of a connection. */
export declare function usualCredentialName(kind: OjKind, mode: SignInMode): string;
/** Name of signing in with text copied from the browser. */
export declare const PASTE_LABEL = "\u7C98\u8D34\u767B\u5F55\u4FE1\u606F";
export declare function SignInModes(props: {
    readonly value: SignInMode;
    readonly onChange: (mode: SignInMode) => void;
}): ReactElement;
/** The password, or a masked field that keeps the line breaks of pasted text. */
export declare function SecretField(props: {
    readonly mode: SignInMode;
    readonly value: string;
    readonly onChange: (value: string) => void;
    readonly placeholder?: string;
}): ReactElement;
/** Sign in to a saved connection. Resolves to whether it worked. */
export declare function signIn(run: RunAction, profile: OjProfile, mode: SignInMode, secret: string, remember: boolean): Promise<boolean>;
export declare function CredentialForm(props: {
    readonly profile: OjProfile;
    readonly disabled: boolean;
    readonly run: RunAction;
    /** The password is remembered now. */
    readonly remembered?: boolean;
    readonly onSaved?: () => void;
    /** More buttons. */
    readonly children?: ReactNode;
}): ReactElement;
