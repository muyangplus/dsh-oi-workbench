import { type PresetDetail, type ProblemType } from './contract.js';
/** A request that cannot become a problem; the message is for the user. */
export declare class CreateError extends Error {
}
/** What the user filled in, checked. */
export interface NewProblem {
    readonly title: string;
    readonly type: ProblemType;
    readonly difficulty?: number;
    readonly tags: readonly string[];
    readonly timeMs: number;
    readonly memoryMb: number;
}
/** Check the fields of a request. */
export declare function readNewProblem(input: {
    readonly [Key in keyof NewProblem]?: unknown;
}): NewProblem;
/**
 * The files of a new problem by their path in its directory.
 * @param name - name of that directory.
 * @param defaults - what the preset puts into every new `spec.json`.
 */
export declare function problemFiles(name: string, problem: NewProblem, preset: PresetDetail, defaults: object): Readonly<Record<string, string>>;
/** Write a new problem. It appears as a whole or not at all. @param dir - must not exist yet. */
export declare function writeProblem(dir: string, files: Readonly<Record<string, string>>): void;
/** Which generated files of a problem are still as they were generated. Costs one failed read for other problems. */
export declare function untouchedFiles(dir: string): ReadonlySet<string>;
