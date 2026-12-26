/**
 * Ids of new problems. A rule is either the first id, such as `P1001`, or text
 * with variables, such as `{{英文名}}` or `W{{难度}}{{编号:01}}`. A counted id is
 * the first one from its start that the OJ does not have.
 *
 * @module @muyangplus/algohone/api/numbering
 */
import type { OjKind } from './contract.js';
/** Used when neither the connection nor the OJ says otherwise. */
export declare const DEFAULT_RULE = "P1001";
/** What a rule can take from a problem, besides the counter `编号`. */
export declare const ID_VARIABLES: readonly ["英文名", "难度", "目录"];
/** What the rule needs to know about a problem. */
export interface NumberedProblem {
    /** Path relative to the root; its last part is the English name. */
    readonly path: string;
    readonly difficulty?: number | undefined;
}
export interface NumberedId {
    readonly id: string;
    /** The id has no counter and is taken, maybe by this very problem. */
    readonly exists: boolean;
    /** Why the id cannot be used. */
    readonly problem?: string;
}
/** Whether a rule can be used on an OJ; answers with the reason when it cannot. */
export declare function ruleProblem(kind: OjKind, rule: string): string | undefined;
/**
 * Ids for problems by a rule that {@link ruleProblem} accepts. Gaps are filled, and leading zeros are kept.
 * `next` is another free id for the first problem.
 */
export declare function assignIds(kind: OjKind, rule: string, problems: readonly NumberedProblem[], used: Iterable<string>): {
    readonly items: readonly NumberedId[];
    readonly next: string;
};
/** The first id of the series most of the given ids belong to, or `undefined` when no two of them form one. */
export declare function detectRule(used: Iterable<string>): string | undefined;
