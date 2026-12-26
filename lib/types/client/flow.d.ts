/**
 * Where a problem stands between writing and publishing, and what to do next.
 *
 * @module @muyangplus/algohone/client/flow
 */
import type { OjProfile, ProblemEntry, ProblemPublication, ProblemStage, ReviewItem } from '../api/contract.js';
/** What to do next with a problem. */
export type Step = 'write' | 'verify' | 'publish' | 'update' | 'done';
/** Button text that leads to each step. */
export declare const STEP_LINKS: Readonly<Record<Step, string>>;
/** Stages whose files are missing. Packaging is not one of them: publishing builds its own package. */
export declare function missingFiles(problem: ProblemEntry): string[];
/** Publications to connections that still exist and still point to the same address. */
export declare function publicationsOn(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemPublication[];
/** What to do next with a problem. A missing editorial does not hold anything up. */
export declare function nextStep(problem: ProblemEntry, profiles: readonly OjProfile[]): Step;
/** Short status of a problem for lists. */
export declare function problemStatus(problem: ProblemEntry, profiles: readonly OjProfile[]): string;
/** Progress shown by the panel: the files, then the verification and the publication. */
export declare function progressOf(problem: ProblemEntry, profiles: readonly OjProfile[]): ProblemStage[];
/** Request for an agent, for the steps that the panel cannot do itself. */
export declare function agentPrompt(problem: ProblemEntry): string;
/** Request for an agent to write a problem that the panel has just created. */
export declare function createPrompt(path: string, title: string, idea: string): string;
/** Request for an agent to rewrite the sample explanation after the panel turned the misleading one on or off. */
export declare function explanationPrompt(problem: ProblemEntry, misleading: boolean): string;
/** Request for an agent to review the chosen parts of a problem. */
export declare function reviewPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string;
/** Request for an agent to carry out the suggestions of the last review. */
export declare function adoptPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string;
