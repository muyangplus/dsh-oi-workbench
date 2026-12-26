/**
 * Where a problem stands between writing and publishing, and what to do next.
 *
 * @module @muyangplus/algohone/client/flow
 */
import type { BatchItem, CommandResult, ContestAnalysis, ContestEntry, OjProfile, ProblemEntry, ProblemPublication, ProblemStage, ReviewItem, WorkbenchAction } from '../api/contract.js';
import type { UnlistedTag } from '../api/tag-change.js';
import type { Instruction } from './send.js';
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
/** Request for an agent to write the editorial, the only file that may be missing in a later step. */
export declare function editorialPrompt(problem: ProblemEntry): string;
/** Request for an agent to write a problem that the panel has just created. */
export declare function createPrompt(path: string, title: string, idea: string): string;
/** Request for an agent to rewrite the sample explanation after the panel turned the misleading one on or off. */
export declare function explanationPrompt(problem: ProblemEntry, misleading: boolean): string;
/** Request for an agent to review the chosen parts of a problem. */
export declare function reviewPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string;
/** Request for an agent to carry out the suggestions of the last review. */
export declare function adoptPrompt(problem: ProblemEntry, items: readonly ReviewItem[]): string;
/** Request for an agent to judge difficulty and tags. It hands in suggestions, which the panel shows for confirmation. */
export declare function factsPrompt(problems: readonly ProblemEntry[]): Instruction;
/** Request for an agent to say what to do with tags outside the list of topics. It hands in suggestions, like {@link factsPrompt}. */
export declare function tagsPrompt(tags: readonly UnlistedTag[]): Instruction;
/** Request for an agent to deal with what a command reported; undefined when there is nothing to do. */
export declare function outputPrompt(entry: {
    readonly kind: WorkbenchAction['kind'];
    readonly title: string;
    readonly ok: boolean;
    readonly message: string;
    readonly command: CommandResult | undefined;
    readonly problem?: string | undefined;
    /** Problems an import created. */
    readonly imported?: readonly string[] | undefined;
}): Instruction | undefined;
/** Request for an agent to deal with a saved result of a check that did not pass. */
export declare function checkPrompt(problem: ProblemEntry, what: string, message: string): Instruction;
/** Request for an agent to go through everything that failed in a batch. */
export declare function batchPrompt(title: string, failed: readonly BatchItem[]): Instruction;
/** Request for an agent to turn the findings of an analysis into changes of the problems. Only totals are sent, no names or scores of students. */
export declare function analysisPrompt(contest: ContestEntry, report: ContestAnalysis): Instruction | undefined;
/** Request for an agent to draft the text for the duplicate search. */
export declare function similarPrompt(problem: ProblemEntry): Instruction;
