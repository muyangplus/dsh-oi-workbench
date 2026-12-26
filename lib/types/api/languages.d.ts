import type { ContestLanguage, LanguageChoice, OjKind, OjLanguage } from './contract.js';
/** Local languages in the order they are shown. */
export declare const LOCAL_LANGUAGES: readonly ContestLanguage[];
/** What a map starts as: languages with the same name, for C and C++ those compiled like the local ones where the OJ tells. */
export declare function suggestLanguages(kind: OjKind, online: readonly OjLanguage[]): LanguageChoice;
/** A choice in a uniform shape, or what is wrong with it. */
export declare function readChoice(value: unknown): LanguageChoice | string;
/** Without languages the OJ no longer has. */
export declare function keepOnline({ submit, ids }: LanguageChoice, online: readonly OjLanguage[]): LanguageChoice;
/** Whether contestants could submit anything. */
export declare function allowsAny({ submit, ids }: LanguageChoice): boolean;
