/**
 * Shared wire contract between the AlgoHone host API and the Web panel.
 *
 * This module is imported by BOTH halves, so it must stay dependency-free:
 * no Node built-ins, no Cordis, no React. The client bundle inlines the
 * constants and erases the types; the host imports the types only.
 *
 * @module @muyangplus/algohone/api/contract
 */
/** Prefix of every host HTTP route this plugin owns. */
export declare const API_PREFIX = "/algohone/api";
/** Plugin package name, echoed by `/state`. */
export declare const PLUGIN_NAME = "@muyangplus/algohone";
/** Online judges a problem package can be built for, in display order. */
export declare const PACKAGE_LABELS: {
    readonly hydro: "Hydro";
    readonly hoj: "HOJ";
    readonly syncoj: "SyncOJ";
    readonly hustoj: "HUSTOJ";
    readonly qduoj: "QDUOJ";
    readonly luogu: "洛谷";
    readonly uoj: "UOJ";
    readonly domjudge: "DOMjudge";
    readonly dmoj: "DMOJ";
};
/** One online judge with its own package format. */
export type PackageKind = keyof typeof PACKAGE_LABELS;
/** Build target for one problem package; `both` is Hydro plus HOJ. */
export type BuildTarget = PackageKind | 'both';
/** Read-only facts about one discovered problem directory. */
export interface ProblemBadges {
    /** `problem.md` exists. */
    readonly hasProblemMd: boolean;
    /** `solution/solution.md` exists. */
    readonly hasSolution: boolean;
    /** `std/std.cpp` or `std/std.*` in another supported language exists. */
    readonly hasStd: boolean;
    /** `spec.json` exists (every discovered problem has it). */
    readonly hasSpec: boolean;
    /** Number of declared test cases (`spec.cases` length, or 0). */
    readonly caseCount: number;
    /** `data/` holds at least one `.in` file. */
    readonly hasData: boolean;
    /** Title in `spec.json`, usually Chinese; absent when it is not set. */
    readonly title?: string;
    /** Difficulty from 1 to 10 in `spec.json`; absent when it is not set. */
    readonly difficulty?: number;
    /** Knowledge points in `spec.json`. */
    readonly tags: readonly string[];
    /** Whether a solution can earn part of the score; `false` for problems that must be passed as a whole. */
    readonly partial: boolean;
}
/** Rendered Markdown. */
export interface RenderedMarkdown {
    /** Safe to insert as is: raw HTML of the source is escaped. */
    readonly html: string;
    /** Formulas or images that could not be shown. */
    readonly warnings: readonly string[];
}
/** One rendered `problem.md`. */
export interface ProblemStatement extends RenderedMarkdown {
    /** What the statement consists of; the fixed parts are left out. Empty when it could not be analysed. */
    readonly parts: readonly StatementPart[];
    /** The sample explanation follows a wrong solution on purpose. */
    readonly misleading: boolean;
    /** The wrong solution it leads to, and whether the data catches it. */
    readonly trap: {
        readonly source: string;
        readonly status: 'unset' | 'unknown' | 'unverified' | 'alive' | 'caught';
        readonly message: string;
    } | null;
}
/** Parts of a statement that can be left out, in order. The generator has the same list in `statement_parts.py`. */
export declare const STATEMENT_PARTS: {
    readonly background: "题目背景";
    readonly explanation: "样例解释";
    readonly bigSamples: "大样例";
    readonly table: "测试点表格";
    readonly limits: "时间与空间限制";
    readonly notes: "说明与提示";
};
export type StatementPartKey = keyof typeof STATEMENT_PARTS;
/** One part of a statement as the panel lists it. */
export interface StatementPart {
    /** A {@link StatementPartKey}, or the heading of a section the author added. */
    readonly key: string;
    readonly label: string;
    /** `problem.md` has it. */
    readonly present: boolean;
    /** Contestants see it. */
    readonly shown: boolean;
}
/** Group of a file in the panel. */
export type ProblemFileGroup = 'statement' | 'solutions' | 'data' | 'tools' | 'other';
/** One file of a problem. */
export interface ProblemFile {
    /** Slash-separated path relative to the problem directory. */
    readonly path: string;
    readonly group: ProblemFileGroup;
    /** What it is for, when that is known. */
    readonly note?: string;
    /** Top directory it is folded into, because there can be many files like it. */
    readonly folder?: string;
}
/** Files of one problem in display order. */
export interface ProblemFiles {
    readonly files: readonly ProblemFile[];
    /** There are more files than listed. */
    readonly more: boolean;
}
/** Content of one file. */
export interface ProblemFileText {
    /** Size of the whole file in bytes. */
    readonly size: number;
    /** The beginning of the file; null when it is not text. */
    readonly text: string | null;
    readonly truncated: boolean;
    /** Rendered Markdown, safe to insert as is. */
    readonly html?: string;
}
/** Programs of the skill that are submitted to an OJ to measure its speed. */
export declare const SHARED_PROGRAMS: readonly ["benchmark.cpp", "speed_check.cpp"];
export type SharedProgram = (typeof SHARED_PROGRAMS)[number];
/** One step of the authoring workflow, judged by the files present. */
export interface ProblemStage {
    readonly label: string;
    readonly done: boolean;
}
/** One problem directory discovered under the workbench root. */
export interface ProblemEntry {
    /** Slash-separated path relative to the workbench root. */
    readonly name: string;
    /** Absolute directory path. */
    readonly path: string;
    readonly badges: ProblemBadges;
    /** Authoring stages in workflow order. */
    readonly stages: readonly ProblemStage[];
    readonly verified: VerifiedState;
    /** Where it was published from this machine. */
    readonly publications: readonly ProblemPublication[];
}
/**
 * Outcome of the last verification; `stale` when a file it used has changed since, `pending` when nothing failed
 * but some cases must be judged again because the computer was busy.
 */
export type VerifiedState = 'none' | 'ok' | 'failed' | 'stale' | 'pending';
/** One OJ connection a problem was published to. */
export interface ProblemPublication {
    readonly profileId: string;
    /** Address of the connection at that time; a record of another address no longer applies. */
    readonly base: string;
    /** Absent when it is not in a team. */
    readonly team?: TeamRef;
    /** Problem id on the OJ; empty when the OJ assigned it. */
    readonly pid: string;
    /** ISO time of the last publication, update or matching comparison; absent when the OJ is only known to differ. */
    readonly at?: string;
    /** The local problem changed since, or differed at the last comparison. */
    readonly stale: boolean;
}
/** Online-judge kind the profile addresses. */
export type OjKind = 'hydro' | 'hoj' | 'syncoj' | 'domjudge' | 'qduoj' | 'uoj';
/** Display name of each OJ kind. */
export declare const OJ_LABELS: Readonly<Record<OjKind, string>>;
/** OJs that share the scripts in `oj-bridge/`; the workbench does not read their scores. */
export type BasicOjKind = 'domjudge' | 'qduoj' | 'uoj';
/** Whether new problems are published with an id chosen here. UOJ assigns its own; on SyncOJ an id belongs to a contest. */
export declare function choosesIds(kind: OjKind): boolean;
/** Whether an OJ is one of {@link BasicOjKind}. */
export declare function isBasicOj(kind: OjKind): kind is BasicOjKind;
/**
 * One stored OJ connection profile. Secrets never live here: only the NAME of
 * the environment variable that carries the password/token.
 */
export interface OjProfile {
    /** Stable local id (`hydro-main`, `hoj-test`, ...). */
    readonly id: string;
    readonly kind: OjKind;
    /** Display name shown by the panel. */
    readonly name: string;
    /** Instance base URL, for example `https://hydro.example.com`. */
    readonly base: string;
    /** User name to sign in with; empty when a cookie or token is given directly. */
    readonly user: string;
    /** Name of the environment variable to use when nothing was entered in the panel. It holds the password when there is a {@link user} (except for SyncOJ, which only takes access tokens), and otherwise a cookie or token. */
    readonly credentialEnv: string;
    /** How to reach the OJ. Left out, it follows the environment and the system proxy; `proxy` uses {@link proxy}, or the system proxy when that is left out. */
    readonly route?: 'direct' | 'proxy';
    /** HTTP proxy for the route `proxy`, such as `http://127.0.0.1:7890`. */
    readonly proxy?: string;
    /** How new problems are numbered: the first id, such as `P1001`, or text with variables, such as `{{英文名}}`; see `numbering.ts`. Left out, they continue the ids the OJ already has. Not used for UOJ, which assigns ids, and SyncOJ, whose ids belong to a contest. */
    readonly idRule?: string;
    /** Languages of the OJ and which local ones they stand for; see `languages.ts`. Left out, new problems allow what the OJ or the package decides. */
    readonly languages?: OjLanguages;
}
/** A language contestants can choose on an OJ. */
export interface OjLanguage {
    /** What the OJ calls it in problem settings, such as `cc.cc14o2` on Hydro and `C++ With O2` on HOJ. */
    readonly id: string;
    readonly name: string;
    /** How it is compiled; empty when the OJ does not tell. */
    readonly command: string;
}
export interface LanguageChoice {
    /** Local languages that new problems accept. */
    readonly submit: readonly ContestLanguage[];
    /** Ids on the OJ, by local language. */
    readonly ids: Readonly<Partial<Record<ContestLanguage, readonly string[]>>>;
}
export interface OjLanguages extends LanguageChoice {
    /** What the OJ had when it was last read. */
    readonly online: readonly OjLanguage[];
    readonly readAt: string;
}
/** Whether publishing decides the languages of a problem there. DOMjudge and UOJ do not take them with a problem, and SyncOJ has only C and C++. */
export declare function mapsLanguages(kind: OjKind): boolean;
/** A team on an OJ, with problems and contests of its own that only its members see. */
export interface TeamRef {
    readonly id: number;
    readonly name: string;
}
/** A team the account of a connection can publish to. */
export interface OjTeam extends TeamRef {
    /** Short name; HOJ puts it in front of the id of every problem in the team. */
    readonly short: string;
    readonly members: number;
}
/** Whether problems and contests can be put into a team on this OJ. */
export declare function hasTeams(kind: OjKind): boolean;
/** Whether a problem was published to this connection, and there to this team or outside of any. */
export declare function isPublishedAt(entry: Pick<ProblemPublication, 'profileId' | 'base' | 'team'>, profile: OjProfile, team?: TeamRef): boolean;
/** Name of a connection, and of the team there if any. */
export declare function placeName(profile: OjProfile, team?: TeamRef): string;
/** Persisted OJ configuration. */
export interface OjConfig {
    readonly profiles: readonly OjProfile[];
    /** `id` of the profile the panel treats as default, or empty. */
    readonly activeProfileId: string;
}
/** Whether a connection has a credential; never carries the value. */
export interface CredentialStatus {
    readonly configured: boolean;
    /** Signed in from the panel, rather than with an environment variable or a password saved by an earlier version. */
    readonly signedIn?: true;
    /** The operating system keeps the password, and an expired login is renewed with it. */
    readonly remembered?: true;
    /** Layer supplying the value: `env`, `memory`, or one named by the DSH credential service. */
    readonly source?: string;
}
/** One publication to an OJ: a problem, or a contest made of published problems. */
export interface PublishJob {
    /** Problem path relative to the root, or the title of the contest. */
    readonly problem: string;
    /** Id of the contest plan; absent when a problem is published. */
    readonly contest?: string;
    /** Whether it overwrites a problem that is already published. */
    readonly update?: boolean;
    /** Display name of the OJ connection. */
    readonly target: string;
    readonly status: 'running' | 'ok' | 'failed';
    readonly step: number;
    readonly steps: number;
    /** Current step while running, final result afterwards. */
    readonly message: string;
    readonly command?: CommandResult;
}
/** What a batch does with each of its problems, or with each contest plan for `contest-build`. */
export type BatchOp = 'check' | 'build' | 'publish-plan' | 'publish' | 'contest-build';
/** Steps of `generator/batch_check.py`; `data` rewrites `data/`. */
export type BatchStep = 'data' | 'validate' | 'verify' | 'stress' | 'check';
/** Display name of each step. */
export declare const BATCH_STEPS: Readonly<Record<BatchStep, string>>;
/** What publishing one problem to a connection would do. */
export interface BatchPlan {
    /** `same`: online and unchanged. */
    readonly change: 'create' | 'update' | 'same';
    /** Empty when the OJ or `spec.json` decides. */
    readonly pid: string;
    /** {@link OjComparison.fingerprint}, needed to update. */
    readonly expect?: string;
    /** What an update would overwrite. */
    readonly changes?: readonly string[];
    readonly warnings?: readonly string[];
}
/** One problem or contest plan of a batch. */
export interface BatchItem {
    /** Path relative to the root, or the id of the contest plan. */
    readonly name: string;
    /** `warn`: finished with something to look at; `skipped`: nothing to do or stopped before it. */
    readonly status: 'waiting' | 'running' | 'ok' | 'warn' | 'failed' | 'skipped';
    readonly message: string;
    /** Answer of `publish-plan`. */
    readonly plan?: BatchPlan;
    /** Rules that can be applied to the unexpected timeouts of this problem. */
    readonly timeouts?: readonly TimeoutRule[];
}
/** The running or most recent batch; the host keeps it running when the panel closes. */
export interface BatchJob {
    readonly id: string;
    readonly op: BatchOp;
    readonly title: string;
    readonly status: 'running' | 'stopping' | 'done' | 'stopped' | 'failed';
    /** Why the batch as a whole failed or ended early. */
    readonly message: string;
    readonly steps?: readonly BatchStep[];
    /** Step that is running. */
    readonly step?: BatchStep;
    /** Finished and total units of work: one per problem and step. */
    readonly done: number;
    readonly total: number;
    readonly profileId?: string;
    readonly team?: TeamRef;
    readonly items: readonly BatchItem[];
}
/** Where the panel shows what can be done with the selected problems. */
export type BatchView = 'bar' | 'page';
/** Where the groups are in the list of knowledge points: in a column beside it, or as tags above it. */
export type TopicView = 'side' | 'top';
/** What to do with a tag that is not in the list of knowledge points. Topics and groups are given by name. */
export type TagChange = 
/** Make it an alias of a topic; the problems get the name of the topic. */
{
    readonly how: 'alias';
    readonly into: string;
}
/** Add a topic. The tag becomes an alias when the name differs, and so do `aliases`, which may be other tags outside the list. */
 | {
    readonly how: 'add';
    readonly name: string;
    readonly group: string;
    readonly difficulty: number;
    readonly aliases: readonly string[];
}
/** Only change the problems: write these topics in its place, or remove it when there are none. */
 | {
    readonly how: 'replace';
    readonly topics: readonly string[];
};
/** Difficulty and tags of one problem before and after `problems-edit`. */
export interface ProblemEdit {
    readonly name: string;
    readonly before: {
        readonly difficulty?: number;
        readonly tags: readonly string[];
    };
    readonly after: {
        readonly difficulty?: number;
        readonly tags: readonly string[];
    };
}
/** Result of one program on one test case. */
export type Verdict = 'AC' | 'WA' | 'TLE' | 'MLE' | 'RE';
/** What a solution is for: the model solution, a brute force, or a deliberate mistake. */
export type SolutionRole = 'std' | 'brute' | 'wrong';
/** What is wrong with a solution, see `KINDS` in `generator/solutions.py`. */
export type SolutionKind = 'detail' | 'idea' | 'slow' | 'close';
/** One solution in a {@link VerifyReport}. */
export interface VerifiedSolution {
    /** Path relative to the problem directory. */
    readonly source: string;
    readonly role: SolutionRole;
    readonly expect: readonly Verdict[];
    /** Whether `expect` was written in `spec.json` rather than derived from the role. */
    readonly declared: boolean;
    /** What is wrong with it, which caps its score; `null` when not labelled. Missing in results saved before 0.6.4. */
    readonly kind?: SolutionKind | null;
    /** Why a `close` solution may still get full marks. */
    readonly keep?: string | null;
    /** `null` when it did not compile. The lowest possible score while cases are pending or skipped. */
    readonly score: number | null;
    /** The highest possible score. This and the next three are missing in results saved before 0.7.0. */
    readonly scoreMax?: number | null;
    /** Cases that may only have timed out because the computer was busy. */
    readonly pending?: readonly string[];
    /** Cases left out because they could not change the conclusion. */
    readonly skipped?: readonly string[];
    /** False while the conclusion depends on the pending cases. */
    readonly settled?: boolean;
    /** Longest measured time; `null` when a case was stopped at the limit. */
    readonly maxMs: number | null;
    /** Time limit of its language, and how many times the limit of C++ that is. Missing in results saved before 0.6.4. */
    readonly timeMs?: number;
    readonly timeFactor?: number;
    /** `maxMs` converted to the standard environment; `null` without one. */
    readonly convertedMs?: number | null;
    readonly cases: Readonly<Record<string, {
        readonly verdict: Verdict;
        readonly ms: number | null;
        readonly detail: string;
        /** Judged again this many times because it timed out at first. */
        readonly retests?: number;
    }>>;
    /** Where the result differs from the expectation; empty when it matches. */
    readonly problems: readonly string[];
    readonly warnings: readonly string[];
    /** Cases that timed out although `expect` does not allow it. This and the next four are missing in results saved before 0.8.0. */
    readonly timeouts?: readonly string[];
    /** Other rules that can be applied to those timeouts. */
    readonly choices?: readonly TimeoutRule[];
    /** The rule that was used, and its factor. */
    readonly rule?: readonly [TimeoutRule, number | null];
    /** What the user chose for this solution; `null` when the setting applies. */
    readonly chosen?: TimeoutRule | null;
    /** The result would be different under `strict`. */
    readonly relied?: boolean;
}
/** A solution that scores more than its kind or its declared score allows. */
export interface OverscoredSolution {
    readonly source: string;
    readonly kind: SolutionKind | null;
    readonly score: number;
    readonly limit: number;
    /** Result of the automatic search for a counterexample; `file` is relative to the problem directory. */
    readonly stress: {
        readonly status: 'found' | 'none' | 'skipped';
        readonly message: string;
        readonly file?: string;
    };
}
/** Output of `verify_solutions.py --json`. The optional fields are missing in results saved before 0.6.4. */
export interface VerifyReport {
    readonly ok: boolean;
    /** `pending` when nothing failed but some solutions must be judged again. Missing in results saved before 0.7.0. */
    readonly status?: 'ok' | 'failed' | 'pending';
    /** Time limit of C and C++, in milliseconds. */
    readonly timeMs: number;
    /** What C++ solutions were compiled with. */
    readonly compile?: string;
    readonly warnings: readonly string[];
    /** Failures that do not belong to one solution: the interactor or the answer bound. */
    readonly problems?: readonly string[];
    /** Speed of this computer; `null` when it could not be measured. `factor` is `null` without a standard environment. */
    readonly machine?: {
        readonly factor: number | null;
        readonly busy: boolean;
        readonly message: string;
    } | null;
    readonly overscored?: readonly OverscoredSolution[];
    /** Input file names in display order. */
    readonly cases: readonly string[];
    readonly solutions: readonly VerifiedSolution[];
}
/** Checks whose results are kept in the problem directory. */
export type CheckKind = 'verify' | 'validate' | 'stress';
/** Last saved result of one check, whichever entry it was run from. */
export interface SavedCheck {
    readonly kind: CheckKind;
    /** Whether the check passed. */
    readonly ok: boolean;
    readonly message: string;
    /** ISO time. */
    readonly finishedAt: string;
    /** Files changed since then; the result is out of date unless this is empty. */
    readonly changed: readonly string[];
    /** Only for `verify`. */
    readonly report?: VerifyReport;
}
/** Output of `find_similar.py --json`: whether the search text gives away the unpublished statement. */
export interface SimilarReport {
    /** Nothing was found; the user still has to read the text before publishing it. */
    readonly ok: boolean;
    /** Content of `similar.txt`; empty when it is missing. */
    readonly text: string;
    readonly errors: readonly string[];
    readonly warnings: readonly string[];
    /** Search sites the user can paste the text into. The system never sends it. */
    readonly sites: readonly {
        readonly name: string;
        readonly url: string;
        readonly note: string;
    }[];
}
/** Parts of a problem review; each one is optional. The host lists them with their labels. */
export type ReviewKey = 'statement' | 'difficulty' | 'mistakes' | 'idea' | 'scores' | 'limits' | 'blind';
/** One opinion of a review. Nothing is changed until the user agrees. */
export interface ReviewFinding {
    /** `must` misleads contestants or misjudges programs; `should` is an improvement. */
    readonly level: 'must' | 'should';
    readonly where: string;
    readonly issue: string;
    /** Text that can be adopted as it is; may be empty. */
    readonly suggestion: string;
}
/** A mistake contestants are likely to make, and what the last verification says about it. */
export interface ReviewMistake {
    readonly layer: string;
    readonly idea: string;
    /** Program relative to the problem directory; empty when nobody wrote it yet. */
    readonly source: string;
    /**
     * `weak`: fails, but not in the way its layer should; `unknown`: no valid verification; `missing`: no program.
     * Absent for `blind`, whose reviewer knows nothing about the programs.
     */
    readonly status?: 'killed' | 'alive' | 'weak' | 'unknown' | 'missing';
    /** Input files it fails on. */
    readonly cases?: readonly string[];
}
/** Last result of one part of a review. */
export interface ReviewResult {
    readonly summary: string;
    readonly findings: readonly ReviewFinding[];
    /** For `difficulty` and `blind`: the estimate, and what `spec.json` says now. */
    readonly difficulty?: number;
    readonly level?: string | null;
    readonly current?: number | null;
    readonly currentLevel?: string | null;
    readonly reasons?: readonly string[];
    readonly expected?: string;
    /** For `mistakes` and `blind`. */
    readonly mistakes?: readonly ReviewMistake[];
    /** Only for `blind`: what a reviewer came up with who saw nothing but the statement. */
    readonly solved?: boolean;
    readonly solution?: string;
    readonly complexity?: string;
    readonly tags?: readonly string[];
    /** Tags of `spec.json` the reviewer did not name, and the other way round. */
    readonly tagsMissed?: readonly string[];
    readonly tagsAdded?: readonly string[];
}
/** One part of a review; without `result` it was never reviewed. */
export interface ReviewItem {
    readonly key: ReviewKey;
    readonly label: string;
    readonly hint: string;
    /** Selected unless the user chooses otherwise. */
    readonly default: boolean;
    /** ISO time. */
    readonly finishedAt?: string;
    /** Files changed since then. */
    readonly changed?: readonly string[];
    readonly result?: ReviewResult;
}
/** Output of `review_problem.py --json`. */
export interface ReviewState {
    readonly items: readonly ReviewItem[];
}
/** The running or most recent verification of one problem. */
export interface VerifyJob {
    /** Problem path relative to the root. */
    readonly problem: string;
    readonly status: 'running' | 'ok' | 'failed';
    readonly step: number;
    /** Number of solutions; 0 until the first one starts. */
    readonly steps: number;
    /** Current solution while running, final result afterwards. */
    readonly message: string;
    /** ISO time; absent while running. */
    readonly finishedAt?: string;
    /** Absent while running, and when the run ended before every solution was judged. */
    readonly report?: VerifyReport;
}
/** Contest rules offered per OJ. */
export type ContestRule = 'oi' | 'ioi' | 'acm';
/** Rules each kind of OJ can create a contest with. */
export declare const CONTEST_RULES: Readonly<Record<OjKind, readonly ContestRule[]>>;
/** One contest on a SyncOJ server. */
export interface SyncojContest {
    readonly id: number;
    readonly name: string;
    /** SyncOJ status, such as `draft` or `running`. */
    readonly status: string;
}
/** What SyncOJ would import into a contest. */
export interface SyncojPreview {
    readonly contest: SyncojContest;
    /** Running, frozen, or between its start and end time. */
    readonly inProgress: boolean;
    readonly problems: readonly {
        readonly key: string;
        readonly ident: string;
        readonly title: string;
        /** Whether the contest already has a problem with this ident. */
        readonly exists: boolean;
        readonly kind: string;
        readonly timeMs: number | null;
        readonly memoryMb: number | null;
        readonly cases: number;
        readonly score: number;
        readonly warnings: readonly string[];
    }[];
    readonly notes: readonly string[];
    /** What the local check of the problems suggests to look at first. */
    readonly reminders: readonly string[];
}
/** One difference between a published problem and the local one, described as what an update would do. */
export interface OjChange {
    /** Group shown by the panel: settings, statement, judging, or a kind of file. */
    readonly area: string;
    readonly name: string;
    readonly kind: 'changed' | 'added' | 'removed';
    /** Short value on the OJ; empty when there is none. */
    readonly remote: string;
    readonly local: string;
    /** Lines of a diff, already shortened. */
    readonly detail: readonly string[];
}
/** Ids for problems that are new on an OJ, answer of `oj-next-ids`. */
export interface NextIds {
    /** One per requested problem, in the same order. `exists`: the id is on the OJ already and was not replaced, because it may be that very problem. `problem`: why the id cannot be used. */
    readonly items: readonly {
        readonly id: string;
        readonly origin: 'spec' | 'rule';
        readonly exists: boolean;
        readonly problem?: string;
    }[];
    /** A free id to use instead for the first problem. */
    readonly next: string;
    /** What the ids follow: the rule of the connection, the first id of the series found on the OJ, or the built-in default. */
    readonly from: string;
    readonly source: 'rule' | 'detected' | 'default';
    /** Whether the ids of the OJ were read. Without them, only problems published from here are avoided. */
    readonly checked: boolean;
    /** Why they were not read, when reading was tried. */
    readonly failure?: string;
}
/** A published Hydro or HOJ problem compared with the local one. */
export interface OjComparison {
    readonly pid: string;
    readonly url: string;
    readonly same: boolean;
    /** Confirms an update of exactly this state; any later change on either side makes it invalid. */
    readonly fingerprint: string;
    readonly changes: readonly OjChange[];
    /** Test data files that only the OJ has. */
    readonly extras: readonly string[];
    /** Whether an update always deletes {@link extras}. */
    readonly extrasRemoved: boolean;
    /** Settings that are shown but never changed, such as the visibility. */
    readonly facts: readonly {
        readonly label: string;
        readonly value: string;
    }[];
    readonly warnings: readonly string[];
    /** Number of local files compared. */
    readonly checked: number;
}
/** One saved contest plan (a manifest draft the panel can rebuild). */
export interface ContestEntry {
    readonly id: string;
    readonly title: string;
    /** Problem directory paths, relative to the root. */
    readonly problems: readonly string[];
    /** Id of the template preset; absent when it follows the one in use. */
    readonly preset?: string;
    /** Lines of the paper's cover; absent when they come from the preset. */
    readonly subtitle?: string;
    readonly level?: string;
    readonly time?: string;
    /** ISO timestamp of the last save. */
    readonly updatedAt: string;
}
/** Conditions for some of the problems of a contest. */
export interface PickGroup {
    readonly count: number;
    /** Lowest and highest difficulty, both inclusive. */
    readonly min?: number;
    readonly max?: number;
    /** Name of a difficulty level of the preset, instead of `min` and `max`. */
    readonly level?: string;
    /** The problem needs at least one of these; empty accepts all. */
    readonly tags?: readonly string[];
}
/** Problems picked for one {@link PickGroup}. */
export interface PickedGroup {
    /** {@link ProblemEntry.name}, easiest first. */
    readonly problems: readonly string[];
    /** How many problems could not be found. */
    readonly missing: number;
    /** Problems that nearly qualified, by what kept them out; only counted when some are missing. */
    readonly skipped: {
        readonly used: number;
        readonly unfinished: number;
        readonly unrated: number;
        readonly taken: number;
    };
}
/** Score statistics of one problem, or of the whole contest. */
export interface ScoreStats {
    readonly full: number;
    /** Contestants with a known score. The fields below are `null` when it is 0. */
    readonly count: number;
    readonly mean: number | null;
    readonly median: number | null;
    readonly stdev: number | null;
    readonly max: number | null;
    /** Contestants with zero, in each tenth of the full score, and with the full score. */
    readonly histogram: readonly number[];
}
/** How many contestants passed one test case or subtask. */
export interface PassRate {
    readonly passed: number;
    /** Contestants it was judged for; judges skip cases of a subtask that already failed. */
    readonly ran: number;
    /** `null` when nobody ran it. */
    readonly rate: number | null;
}
/** Output of `analyze_contest.py --json`. It never names a contestant. */
export interface ContestAnalysis {
    readonly title: string;
    /** Contestants who submitted anything. */
    readonly contestants: number;
    readonly absent: number;
    readonly total: ScoreStats;
    readonly problems: readonly (ScoreStats & {
        readonly label: string;
        readonly title: string;
        readonly submitted: number;
        /** Correlation with the total of the other problems; `null` when it cannot be computed. */
        readonly discrimination: number | null;
        readonly cases: readonly (PassRate & {
            readonly name: string;
        })[];
        readonly groups: readonly (PassRate & {
            readonly label: string;
            readonly score: number | null;
            readonly cases: readonly string[];
        })[];
        readonly findings: readonly string[];
    })[];
    readonly warnings: readonly string[];
}
/** The running or most recent analysis of one contest plan. */
export interface AnalysisJob {
    /** Id of the contest plan. */
    readonly contest: string;
    readonly status: 'running' | 'ok' | 'failed';
    /** Current step while running, final result afterwards. */
    readonly message: string;
    /** The last successful analysis; a later run that fails keeps it. */
    readonly last?: {
        /** Name of the score table, or of the OJ connection. */
        readonly source: string;
        /** ISO time. */
        readonly at: string;
        readonly report: ContestAnalysis;
    };
}
/** User name of a contestant on one OJ. */
export interface ScoreAccount {
    /** Id of the OJ connection, or `table` for score tables that belong to none. */
    readonly source: string;
    readonly account: string;
}
/** One student: the accounts that belong together, and the name to show. */
export interface ScorePerson {
    readonly id: string;
    readonly name: string;
    readonly accounts: readonly ScoreAccount[];
    /** Whether the user named the student or put accounts together; the others are made from one account each. */
    readonly saved: boolean;
}
/** Saved scores of every contestant of one contest plan. */
export interface ScoreContest {
    /** Id of the contest plan. */
    readonly id: string;
    readonly title: string;
    readonly source: string;
    /** Local date, `YYYY-MM-DD`; contests are shown in this order. */
    readonly date: string;
    readonly problems: readonly {
        /** {@link ProblemEntry.name} when the scores were saved. */
        readonly name: string;
        readonly difficulty?: number;
        /** Knowledge points by their current names. */
        readonly topics: readonly string[];
    }[];
    /** `rates` follows `problems`, each from 0 to 1; `null` has no score yet. Contestants who submitted nothing are left out. */
    readonly rows: readonly {
        readonly person: string;
        readonly rates: readonly (number | null)[];
    }[];
}
/** Everything the analysis of several contests needs. It names students, so it is not offered to agents. */
export interface ScoreBook {
    /** Oldest first. */
    readonly contests: readonly ScoreContest[];
    readonly people: readonly ScorePerson[];
    readonly sources: readonly {
        readonly id: string;
        readonly label: string;
    }[];
    /** Pairs of {@link ScorePerson.id} that look like one student. */
    readonly suggestions: readonly {
        readonly ids: readonly [string, string];
        readonly reason: string;
    }[];
    /** Group of each knowledge point. */
    readonly groups: Readonly<Record<string, string>>;
    readonly levels: readonly DifficultyLevel[];
}
/** AI coding agents the system can be connected to besides DeepSeek Harness. */
export type AgentId = 'claude' | 'codex' | 'cursor' | 'gemini' | 'copilot' | 'opencode';
/** Install for every project of the user, or only for the workbench root. */
export type EnvironmentScope = 'user' | 'project';
/** One installed half (skill directory or MCP entry) of an agent environment. */
export interface EnvironmentPart {
    /** `foreign`: same name but not written by this system; `unreadable`: config cannot be parsed safely. */
    readonly state: 'absent' | 'current' | 'outdated' | 'foreign' | 'unreadable';
    readonly path: string;
    readonly version?: string;
}
/** Connection status of one agent in one scope. */
export interface AgentEntry {
    readonly agent: AgentId;
    readonly label: string;
    readonly scope: EnvironmentScope;
    readonly skill: EnvironmentPart;
    readonly mcp: EnvironmentPart;
    /** Panel inside the agent's own interface; absent for agents that have none. */
    readonly panel?: EnvironmentPart;
    /** Version installed through the agent's own plugin or extension mechanism. */
    readonly native?: string;
}
/** Installation status of the DeepSeek Harness plugin, which its own `dsh plugin` command manages. */
export interface HarnessEntry {
    readonly agent: 'dsh';
    readonly label: string;
    readonly scope: 'user';
    /** DeepSeek Harness profile that holds the plugin, or would receive it. */
    readonly profile: string;
    readonly plugin: EnvironmentPart;
    /** Command that installs or updates the plugin by hand. */
    readonly command: string;
}
export type EnvironmentEntry = AgentEntry | HarnessEntry;
/** Release notes of one version, in Markdown; `text` is empty when that release carries none. */
export interface ReleaseNote {
    readonly version: string;
    readonly text: string;
}
/** What a timeout of a solution that should not time out means; same as `ON_TIMEOUT` in `generator/benchmark.py`. */
export type TimeoutRule = 'strict' | 'wide' | 'accept';
/** Display text of each rule. */
export declare const TIMEOUT_RULES: Readonly<Record<TimeoutRule, string>>;
/** How local judging decides that a solution is too slow. */
export interface JudgingSettings {
    readonly onTimeout: TimeoutRule;
    /** With `wide`, the limit of those solutions is this many times as long. */
    readonly wideFactor: number;
    /** A solution is stopped at this many times the limit; one that ends between the limit and this can be judged again. */
    readonly limitFactor: number;
    /** Milliseconds `benchmark.cpp` takes on the machine that judges officially, used to convert local times; `null` when not set. */
    readonly standardMs: number | null;
    /** The saved time comes from an older `benchmark.cpp`, so it is not used until it is entered again. */
    readonly standardOutdated?: boolean;
}
/** Speed of this computer compared with the built-in standard judge machine; ratios above 1 mean slower. */
export interface SpeedReport {
    readonly ratio: number;
    /** Smallest and largest ratio of the parts: programs differ in how much slower they get. */
    readonly low: number;
    readonly high: number;
    readonly parts: readonly {
        readonly name: string;
        readonly label: string;
        readonly ratio: number;
    }[];
    /** Why the computer was too busy for a reliable result; `null` when it was idle. */
    readonly busy: string | null;
    /** The machine it is compared with. */
    readonly standard: string;
    /** One line that carries the result to another computer. */
    readonly share?: string;
}
/** One line of the environment check. */
export interface DoctorCheck {
    readonly name: string;
    /** `warn`: something optional does not work; `skip`: not checked, because an earlier one failed. */
    readonly status: 'ok' | 'warn' | 'error' | 'skip';
    readonly detail: string;
    readonly fix?: string;
}
/** The guide shown on the first start. */
export interface GuideState {
    /** `new`: open the guide; `news`: used before the guide existed, so only mention it; `done`: neither. */
    readonly status: 'new' | 'news' | 'done';
    /** Latest comparison. */
    readonly speed?: SpeedReport;
}
/** Colors of code to choose from, with their names in the panel. */
export declare const CODE_THEMES: {
    readonly blue: "蓝色关键字";
    readonly purple: "紫色关键字";
};
export type CodeTheme = keyof typeof CODE_THEMES;
/** Judging again when a test case times out. */
export interface RetestSettings {
    readonly enabled: boolean;
    /** Judged again at most this many times. */
    readonly times: number;
}
/** User settings of the self-update. */
export interface UpdateSettings {
    /** Look for new versions once a day. */
    readonly check: boolean;
    /** Install a new version once it is found; has no effect without `check`. */
    readonly auto: boolean;
    /** `beta` also offers test releases; `stable` offers releases only. */
    readonly channel: 'stable' | 'beta';
    /** Where the package was published; `auto` picks between the sources. */
    readonly source: 'auto' | 'npm' | 'github';
    /**
     * Where to download `source` from: `auto`, a named mirror, or a mirror URL.
     * `direct` uses the source itself, and npm also has `npm-config`. Always `auto` when `source` is `auto`.
     */
    readonly mirror: string;
    /** Proxy URL; empty follows the npm configuration and the environment. */
    readonly proxy: string;
}
/** Self-update facts shown by the panel and the command line. */
export interface UpdateState {
    readonly settings: UpdateSettings;
    /** Named mirrors of each source, from the shared list of mirrors. */
    readonly mirrors: Readonly<Record<'npm' | 'github', readonly {
        readonly id: string;
        readonly name: string;
    }[]>>;
    /** Version this process started with. */
    readonly running: string;
    /** The files on disk are newer than the running process. */
    readonly restart: boolean;
    /** What this process is doing right now. */
    readonly active?: 'check' | 'install';
    /** ISO timestamp of the last attempt, successful or not. */
    readonly checkedAt?: string;
    readonly latest?: string;
    /** Display name of the source that answered the last successful check. */
    readonly via?: string;
    /** `latest` carries a valid signature of the npm registry. */
    readonly verified?: boolean;
    readonly error?: string;
    /** Something installed is older than `latest`. */
    readonly available: boolean;
    /** At least one outdated part can be installed from here. */
    readonly installable: boolean;
    /** Installing also replaces the running program, which then has to restart. */
    readonly replaces: boolean;
    /** Commands for the outdated parts the user has to update. */
    readonly manual: readonly string[];
    /** Notes of the versions between the installed one and `latest`, newest first. */
    readonly notes: readonly ReleaseNote[];
    /** The most recent update installed from here. */
    readonly last?: {
        readonly from: string;
        readonly to: string;
        readonly at: string;
        readonly notes: readonly ReleaseNote[];
    };
}
/** {@link UpdateState} with what the panel needs to ask the user. */
export interface PanelUpdate extends UpdateState {
    /** The panel should bring up the update or the pending restart by itself. */
    readonly ask: boolean;
    /** Tasks that are running, in any process; an update waits for them. */
    readonly tasks: readonly string[];
    /** The panel can restart itself; otherwise the user restarts its host. */
    readonly restartable: boolean;
}
/** What serves the panel: the DSH Web GUI, or the system's own local server. */
export type PanelHost = 'dsh' | 'standalone';
/** Texts of a preset: C++ solutions, editorials, statements, instructions for the agent, and the contest description on the OJ. */
export type TemplateKind = 'code' | 'editorial' | 'statement' | 'requirements' | 'misleading' | 'contest';
/** Display names of the texts. */
export declare const TEMPLATE_LABELS: Readonly<Record<TemplateKind, string>>;
/** One text that new work starts from. */
export interface UserTemplate {
    /** Absolute path of the file in effect, or where it would be saved. */
    readonly path: string;
    /** Empty when no template is set. */
    readonly text: string;
    /** Built-in text to start editing from. */
    readonly example: string;
}
/** Defaults of new problems and contests. */
export interface PresetRules {
    /** Score per test case, per subtask, or only for passing everything. */
    readonly scoring: 'points' | 'subtasks' | 'all';
    /** Rule preselected when a contest is published. */
    readonly contest: ContestRule;
    readonly io: 'file' | 'standard';
    /** What C++ solutions are compiled with. */
    readonly cppStandard: CppStandard;
    readonly optimize: OptimizeLevel;
    /** How many times the limit of C++ solutions in other languages get. */
    readonly timeFactors: Readonly<Record<RelaxedLanguage, number>>;
    /** Languages contestants may use, told to the agent and printed on the paper. */
    readonly languages: readonly ContestLanguage[];
    /** Limits a new problem starts with. */
    readonly timeMs: number;
    readonly memoryMb: number;
    /** Length of a contest. */
    readonly hours: number;
}
export declare const CONTEST_LANGUAGES: {
    readonly cpp: "C++";
    readonly c: "C";
    readonly java: "Java";
    readonly kotlin: "Kotlin";
    readonly python: "Python";
};
export type ContestLanguage = keyof typeof CONTEST_LANGUAGES;
export declare const CPP_STANDARDS: readonly ["c++14", "c++17", "c++20", "c++23", "c++26"];
export type CppStandard = typeof CPP_STANDARDS[number];
export declare const OPTIMIZE_LEVELS: readonly ["O0", "O1", "O2", "O3"];
export type OptimizeLevel = typeof OPTIMIZE_LEVELS[number];
export declare const RELAXED_LANGUAGES: {
    readonly java: "Java";
    readonly kotlin: "Kotlin";
    readonly python: "Python";
};
export type RelaxedLanguage = keyof typeof RELAXED_LANGUAGES;
export declare const MAX_TIME_FACTOR = 10;
/** What the statements of new problems consist of. */
export interface PresetParts {
    readonly hide: readonly StatementPartKey[];
    /** Sample explanations follow a natural wrong solution, as the `misleading` text says. */
    readonly misleading: boolean;
}
/** First page of the paper. */
export interface PresetCover {
    readonly subtitle: string;
    readonly level: string;
    readonly notes: readonly string[];
}
/** Name of a range of difficulties, both ends inclusive. Problems store the number. */
export interface DifficultyLevel {
    readonly name: string;
    readonly min: number;
    readonly max: number;
}
/** One item of a preset that can be changed on its own. */
export type PresetItem = 'rules' | 'parts' | 'cover' | 'levels' | TemplateKind;
/** Kinds of contests the guide offers. All but `custom` are built-in presets. */
export declare const SERIES: {
    readonly noi: {
        readonly label: "NOI 系列";
        readonly use: "CSP、NOIP、省选、NOI";
    };
    readonly xcpc: {
        readonly label: "ICPC / CCPC";
        readonly use: "区域赛、省赛、校赛";
    };
    readonly ioi: {
        readonly label: "IOI";
        readonly use: "按子任务给分";
    };
    readonly custom: {
        readonly label: "自定义";
        readonly use: "自己的 OJ 或其他赛制，默认值自己决定";
    };
};
export type SeriesId = keyof typeof SERIES;
/** What choosing another series does to the defaults of new problems and contests. */
export interface SeriesPlan {
    readonly series: SeriesId;
    /** Defaults that become different. */
    readonly changes: readonly {
        readonly label: string;
        readonly from: string;
        readonly to: string;
    }[];
    /** Items the user changed, which stay as they are. */
    readonly kept: readonly string[];
    /** Contest plans without a preset of their own; they follow the new defaults as well. */
    readonly contests: number;
}
/** A judge machine this computer can be compared with. Never decides whether a solution is too slow. */
export interface ReferenceMachine {
    readonly id: string;
    readonly name: string;
    /** `estimate`: from public benchmarks; `measured`: a result somebody sent; `unknown`: public data does not allow an estimate. */
    readonly kind: 'estimate' | 'measured' | 'unknown' | 'own' | 'builtin';
    /** How many times slower than the built-in standard machine, with the range it is believed to be in. */
    readonly ratio?: number;
    readonly low?: number;
    readonly high?: number;
    readonly detail: string;
    /** Where the numbers come from and how far they can be trusted. */
    readonly note: string;
    readonly source?: string;
}
/** A named set of defaults and templates. */
export interface Preset {
    readonly id: string;
    readonly name: string;
    /** One line for lists. */
    readonly summary: string;
    /** Read-only. */
    readonly builtin: boolean;
    /** Built-in preset that unchanged items follow. */
    readonly base: string;
    readonly baseName: string;
    readonly series: SeriesId;
    readonly changed: readonly (Exclude<PresetItem, 'levels'> | 'knowledge')[];
    readonly rules: PresetRules;
    readonly parts: PresetParts;
    readonly cover: PresetCover;
    /** From the easiest. */
    readonly levels: readonly DifficultyLevel[];
}
/** Colors a group of knowledge points can have, with the hue the panel draws them in; gray has none. */
export declare const GROUP_COLORS: {
    readonly red: {
        readonly label: "红";
        readonly hue: 25;
    };
    readonly coral: {
        readonly label: "橙红";
        readonly hue: 40;
    };
    readonly orange: {
        readonly label: "橙";
        readonly hue: 58;
    };
    readonly amber: {
        readonly label: "琥珀";
        readonly hue: 78;
    };
    readonly yellow: {
        readonly label: "黄";
        readonly hue: 100;
    };
    readonly lime: {
        readonly label: "黄绿";
        readonly hue: 125;
    };
    readonly green: {
        readonly label: "绿";
        readonly hue: 150;
    };
    readonly teal: {
        readonly label: "蓝绿";
        readonly hue: 175;
    };
    readonly cyan: {
        readonly label: "青";
        readonly hue: 200;
    };
    readonly sky: {
        readonly label: "天蓝";
        readonly hue: 225;
    };
    readonly blue: {
        readonly label: "蓝";
        readonly hue: 255;
    };
    readonly indigo: {
        readonly label: "靛蓝";
        readonly hue: 280;
    };
    readonly violet: {
        readonly label: "紫";
        readonly hue: 300;
    };
    readonly magenta: {
        readonly label: "洋红";
        readonly hue: 325;
    };
    readonly rose: {
        readonly label: "玫红";
        readonly hue: 355;
    };
    readonly gray: {
        readonly label: "灰";
        readonly hue: null;
    };
};
export type GroupColor = keyof typeof GROUP_COLORS;
/** A group of knowledge points, shared by all presets. */
export interface TopicGroup {
    /** Stays the same when it is renamed. */
    readonly id: string;
    readonly name: string;
    readonly color: GroupColor;
    /** Added by the user. */
    readonly custom: boolean;
    /** Takes the topics of deleted groups, so it cannot be deleted itself. */
    readonly fallback: boolean;
}
/** A knowledge point as one preset sees it. */
export interface Topic {
    /** Stays the same when it is renamed. */
    readonly id: string;
    readonly name: string;
    readonly aliases: readonly string[];
    /** Name of its {@link TopicGroup}. */
    readonly group: string;
    readonly difficulty: number;
    /** Whether new problems of this preset may use it. */
    readonly included: boolean;
    /** Added by the user. */
    readonly custom: boolean;
}
/** A preset with everything in it. */
export interface PresetDetail extends Preset {
    readonly texts: Readonly<Record<TemplateKind, UserTemplate>>;
    readonly topics: readonly Topic[];
    readonly groups: readonly TopicGroup[];
}
/** `missing`: `secret-tool` is not installed. `unencrypted`: the default keyring is a plain-text file. */
export type RememberProblem = 'missing' | 'unencrypted';
/** Full snapshot the panel renders. */
export interface WorkbenchState {
    readonly root: string;
    /** Plugin package version. */
    readonly version: string;
    /** Skill id this plugin serves. */
    readonly skill: string;
    /** Whether the `algohone` skill catalog entry is live. */
    readonly skillRegistered: boolean;
    readonly problems: readonly ProblemEntry[];
    readonly oj: OjConfig;
    /** Credential availability by the id of the OJ profile. */
    readonly credentials: Readonly<Record<string, CredentialStatus>>;
    /** Why the operating system cannot keep passwords, as far as is known without asking it. `null` when nothing is in the way. */
    readonly rememberProblem: RememberProblem | null;
    /** How many remembered passwords sit in a keyring that is not encrypted. */
    readonly exposedPasswords: number;
    readonly contests: readonly ContestEntry[];
    /** Ids of the contests with saved scores of every contestant. */
    readonly scored: readonly string[];
    readonly presets: {
        /** Id of the preset in use. */
        readonly current: string;
        readonly list: readonly Preset[];
    };
    readonly host: PanelHost;
    readonly environments: readonly EnvironmentEntry[];
    readonly update: PanelUpdate;
    readonly retest: RetestSettings;
    /** Colors of code in the panel. */
    readonly codeTheme: CodeTheme;
    readonly judging: JudgingSettings;
    readonly guide: GuideState;
    /** Judge machines to compare this computer with, and the one that is chosen. */
    readonly machines: {
        readonly current: string;
        readonly list: readonly ReferenceMachine[];
    };
    readonly batchView: BatchView;
    readonly topicView: TopicView;
    /** Problems a batch check handles at once; `null` for one per processor core. */
    readonly batchJobs: number | null;
    /** Processor cores of this computer. */
    readonly cores: number;
    readonly inbox: InboxState;
    /** Suggested changes that wait for the user, newest first. */
    readonly proposals: readonly Proposal[];
}
/** One instruction sent from the panel to an agent. */
export interface InboxItem {
    readonly id: string;
    /** What it is about, in a few words. */
    readonly label: string;
    readonly text: string;
    /** {@link ProblemEntry.name} of the problem it belongs to. */
    readonly about?: string;
    /** The agent that took it, or the only one that may. */
    readonly agent?: string;
    /** `waiting`: no agent took it yet. An agent that stops without reporting leaves it at `running`. */
    readonly status: 'waiting' | 'running' | 'done' | 'failed';
    /** ISO timestamp. */
    readonly sentAt: string;
    readonly finishedAt?: string;
    /** Result in the words of the agent. */
    readonly summary?: string;
}
/** Changes an agent can suggest: `problem-facts` is the difficulty and the tags of a problem, `unlisted-tag` a {@link TagChange} with its `tag`. */
export type ProposalKind = 'problem-facts' | 'unlisted-tag';
/** One suggested change. The texts say all there is to confirm. */
export interface ProposalItem {
    /** What it changes, unique within the hand-in. */
    readonly key: string;
    readonly title: string;
    readonly before: string;
    readonly after: string;
    /** Everything else that changes with it, one line each, such as the problems that get other tags. */
    readonly details?: readonly string[];
    readonly reason?: string;
    /** The change as the agent wrote it, for `proposal-edit`. */
    readonly data: Readonly<Record<string, unknown>>;
}
/** Changes handed in by an agent; nothing is written until the user confirms them. */
export interface Proposal {
    readonly id: string;
    readonly kind: ProposalKind;
    readonly agent?: string;
    /** What the agent says about all of them. */
    readonly note?: string;
    /** ISO timestamp. */
    readonly at: string;
    readonly items: readonly ProposalItem[];
}
/** Instructions of this workbench and the agents that wait for one. */
export interface InboxState {
    /** Show an instruction in full and ask before sending it. */
    readonly confirm: boolean;
    readonly listeners: readonly string[];
    /** Newest first. */
    readonly items: readonly InboxItem[];
}
/** One changed file; `path` is relative to the problem directory in {@link GitProblem}. */
export interface GitChange {
    readonly path: string;
    readonly state: 'new' | 'modified' | 'deleted';
}
/** Version facts of one problem. */
export interface GitProblem {
    /** {@link ProblemEntry.name}. */
    readonly name: string;
    /** Some file of it has been saved before. */
    readonly saved: boolean;
    /** Number of files that differ from the last version. */
    readonly changed: number;
    /** The first of those files. */
    readonly files: readonly GitChange[];
    /** `saved`: all test data is part of the versions; `unsaved`: some of it is left out. */
    readonly data: 'saved' | 'unsaved' | 'none';
    /** Number of unsaved files in `data/` that `.gitignore` excludes; saving them needs a confirmation. */
    readonly ignored: number;
    /** The first of those files. */
    readonly ignoredFiles: readonly string[];
    /** The test data can be regenerated. */
    readonly generator: boolean;
}
/** The git repository around the workbench root. */
export interface GitState {
    /** `none`: the root is not in a repository yet; `unavailable`: see `reason`. */
    readonly status: 'ready' | 'none' | 'unavailable';
    readonly reason?: string;
    /** Top directory of the repository, which may lie above the workbench root. */
    readonly top?: string;
    /** Directory that holds the versions; absent when `.git` belongs to a worktree or a submodule and cannot be moved. */
    readonly records?: string;
    /** `records` is not `.git` in `top`. */
    readonly moved?: boolean;
    /** With `unavailable`: the versions were moved to this directory, which cannot be read now. */
    readonly lost?: string;
    /** A second copy updated after every save; `behind`: it lacks the latest version, `missing`: it cannot be read now. */
    readonly copy?: {
        readonly path: string;
        readonly status: 'current' | 'behind' | 'missing';
    };
    /** The whole workbench was copied to this directory; this is the old one. */
    readonly successor?: string;
    readonly branch?: string;
    /** Why nothing can be saved right now, for example an unfinished merge. */
    readonly blocked?: string;
    /** Where the branch is pushed; the address carries no credentials. */
    readonly remote?: {
        readonly name: string;
        readonly url: string;
    };
    /** Versions the remote did not have at the last contact. */
    readonly outgoing?: number;
    readonly problems: readonly GitProblem[];
}
/** One saved version of a problem. */
export interface GitVersion {
    readonly id: string;
    readonly short: string;
    readonly author: string;
    /** ISO timestamp. */
    readonly at: string;
    readonly message: string;
}
/** Text of the changes in one version. */
export interface GitDiff {
    readonly text: string;
    readonly truncated: boolean;
}
/** Who can read a remote repository; `local` is a directory on this machine. */
export type GitVisibility = 'public' | 'unknown' | 'private' | 'local';
/** What is known about a new remote address before it is used. */
export interface GitRemoteCheck {
    readonly url: string;
    readonly visibility: GitVisibility;
    /**
     * `new`: a local directory that will be created; `related`: it has versions of this repository;
     * `other`: it has content this repository does not know, so pushing will be refused.
     */
    readonly content: 'new' | 'empty' | 'related' | 'other' | 'unreachable';
    /** Why it could not be read, for `unreachable`. */
    readonly reason?: string;
}
/** What a push would do, shown before it is confirmed. */
export interface GitPushPlan {
    readonly remote: string;
    /** Addresses pushed to, without credentials. */
    readonly urls: readonly string[];
    readonly branch: string;
    /** Branch on the remote. */
    readonly target: string;
    /** The most exposed one of `urls`. */
    readonly visibility: GitVisibility;
    readonly versions: number;
    readonly files: number;
    /** Number of those files that `.gitignore` excludes, probably committed by mistake. */
    readonly ignored: number;
    /** The first of them, relative to the repository. */
    readonly ignoredFiles: readonly string[];
}
/** Result of one spawned Python tool run. */
export interface CommandResult {
    readonly ok: boolean;
    readonly exitCode: number;
    readonly stdout: string;
    readonly stderr: string;
    readonly durationMs: number;
    /** argv the host executed, for the panel log. */
    readonly argv: readonly string[];
}
/** Kinds of problems the panel can create. */
export declare const PROBLEM_TYPES: {
    readonly traditional: "传统题";
    readonly spj: "特殊评测";
    readonly interactive: "交互题";
};
export type ProblemType = keyof typeof PROBLEM_TYPES;
/** One action the panel may ask the host to perform. */
export type WorkbenchAction = 
/** Create the directory and the first files of a problem from the preset in use. */
{
    readonly kind: 'problem-create';
    /** New directory, relative to the root. */
    readonly dir: string;
    readonly title: string;
    readonly type: ProblemType;
    readonly difficulty?: number;
    readonly tags: readonly string[];
    readonly timeMs: number;
    readonly memoryMb: number;
} | {
    readonly kind: 'check';
    readonly dir: string;
} | {
    readonly kind: 'build';
    readonly dir: string;
    readonly target: BuildTarget;
} | {
    readonly kind: 'judge';
    readonly dir: string; /** Omitted: the reference solution. */
    readonly source?: string; /** Omitted: the limit in `spec.json`. */
    readonly timeLimitMs?: number;
}
/** Run every solution and compare the results with the expectations; progress is at `GET /verify`. */
 | {
    readonly kind: 'verify';
    readonly dir: string;
    /** Choose what the unexpected timeouts of one solution mean, and judge again only what that changes. */
    readonly onTimeout?: {
        readonly source: string;
        readonly rule: TimeoutRule | 'default'; /** Make it the setting as well. */
        readonly remember?: boolean;
    };
}
/** For this computer, not for one problem. */
 | {
    readonly kind: 'code-theme';
    readonly theme: CodeTheme;
} | {
    readonly kind: 'retest-save';
    readonly settings: Partial<RetestSettings>;
} | {
    readonly kind: 'judging-save';
    readonly settings: Partial<JudgingSettings>;
}
/** Compare this computer with the standard judge machine. */
 | {
    readonly kind: 'speed-check';
}
/** Choose the machine to compare with; `null` follows the series again. */
 | {
    readonly kind: 'machine-use';
    readonly id: string | null;
}
/** Keep a result that `algohone speed --share` or `speed_check.cpp` printed on another machine. */
 | {
    readonly kind: 'machine-add';
    readonly name: string;
    readonly result: string;
} | {
    readonly kind: 'machine-remove';
    readonly id: string;
}
/** Make the defaults follow a series; `preview` only tells what would change. */
 | {
    readonly kind: 'series-use';
    readonly series: SeriesId;
    readonly preview?: boolean;
}
/** The guide was finished or skipped. */
 | {
    readonly kind: 'guide-done';
}
/** Check every input with the validator of the problem. */
 | {
    readonly kind: 'validate';
    readonly dir: string;
} | {
    /** Compare two programs on random small inputs and keep a counterexample. */
    readonly kind: 'stress';
    readonly dir: string;
    /** Program under test; omitted: the reference solution. */
    readonly source?: string;
    readonly rounds?: number;
}
/** Regenerate every input with the generators and every answer with the reference solution. */
 | {
    readonly kind: 'generate';
    readonly dir: string;
    /** Keep the inputs and only recompute the answers. */
    readonly answersOnly?: boolean;
}
/** Check the text of a duplicate search, saving `text` to `similar.txt` first when given. Nothing is sent. */
/** Check, or with the step `data` regenerate, several problems. Follow every `batch-` action through `GET /batch`. */
 | {
    readonly kind: 'batch-check';
    readonly dirs: readonly string[];
    readonly steps: readonly BatchStep[]; /** Repeat what already passed. */
    readonly rerun?: boolean; /** Applied to every solution that timed out unexpectedly last time. */
    readonly onTimeout?: TimeoutRule;
} | {
    readonly kind: 'batch-build';
    readonly dirs: readonly string[];
    readonly target: BuildTarget;
}
/** Find out what publishing would do to each problem; changes nothing on the OJ. */
 | {
    readonly kind: 'batch-publish-plan';
    readonly dirs: readonly string[];
    readonly profileId: string;
    readonly team?: TeamRef;
}
/** Publish what the user confirmed. A problem with `expect` overwrites the published one. */
 | {
    readonly kind: 'batch-publish';
    readonly profileId: string;
    readonly team?: TeamRef;
    readonly items: readonly {
        readonly dir: string;
        readonly pid?: string;
        readonly expect?: string;
    }[];
} | {
    readonly kind: 'batch-contest-build';
    readonly ids: readonly string[];
}
/** Stop after the current problem; a check stops at once and keeps its finished results. */
 | {
    readonly kind: 'batch-stop';
} | {
    readonly kind: 'batch-view';
    readonly view: BatchView;
} | {
    readonly kind: 'knowledge-view';
    readonly view: TopicView;
}
/** Change how many problems a batch check handles at once; `null` for one per processor core. */
 | {
    readonly kind: 'batch-jobs';
    readonly jobs: number | null;
}
/** Change difficulty and tags of several problems. */
 | {
    readonly kind: 'problems-edit';
    readonly dirs: readonly string[];
    readonly difficulty?: number;
    readonly add?: readonly string[];
    readonly remove?: readonly string[];
    /** Only show the changes; anything but `false` counts as true. */
    readonly dryRun?: boolean;
}
/** Export the statements of several problems for a blind review. */
 | {
    readonly kind: 'blind-export';
    readonly dirs: readonly string[];
} | {
    readonly kind: 'similar';
    readonly dir: string;
    readonly text?: string;
}
/**
 * Optional review by an agent. With `report` the result is saved, with `items` the instructions are returned,
 * with neither the last result is read. The problem itself never changes.
 */
 | {
    readonly kind: 'review';
    readonly dir: string;
    readonly items?: readonly ReviewKey[];
    readonly report?: unknown;
}
/** Try every program the workflow needs and name the fix of each broken one. */
 | {
    readonly kind: 'doctor';
}
/** Choose what the statement of a problem shows. Written to `spec.json`; `problem.md` stays as it is. */
 | {
    readonly kind: 'statement-save';
    readonly dir: string;
    readonly hide: readonly string[];
    readonly misleading: boolean;
}
/** Make new problems and contests follow a preset. Existing ones never change. */
 | {
    readonly kind: 'preset-use';
    readonly id: string;
} | {
    readonly kind: 'preset-copy';
    readonly id: string;
    readonly name: string;
} | {
    readonly kind: 'preset-rename';
    readonly id: string;
    readonly name: string;
} | {
    readonly kind: 'preset-delete';
    readonly id: string;
}
/** Change one item of a preset; `null` or blank text makes it follow the built-in preset again. */
 | {
    readonly kind: 'preset-save';
    readonly id: string;
    readonly item: PresetItem;
    readonly value: string | PresetRules | PresetParts | PresetCover | readonly DifficultyLevel[] | null;
}
/** Add a topic, or change one. Names, aliases and groups apply to all presets, the rest to this one. */
 | {
    readonly kind: 'topic-save';
    readonly preset: string;
    /** Id of the topic to change; omitted to add one. */
    readonly topic?: string;
    readonly name: string;
    readonly aliases: readonly string[];
    readonly difficulty: number;
    readonly included?: boolean;
    /** Id of its group; omitted to keep it. */
    readonly group?: string;
    /** Problems whose tags are changed to the new name. */
    readonly retag?: readonly string[];
}
/** Settle a tag that problems use but the list does not have. The new topic or alias applies to all presets. */
 | {
    readonly kind: 'tag-settle';
    readonly tag: string;
    readonly change: TagChange;
}
/** Make topics aliases of another one. */
 | {
    readonly kind: 'topic-merge';
    readonly from: readonly string[];
    readonly into: string;
    readonly retag?: readonly string[];
}
/** Remove a topic the user added; the tags of problems stay. */
 | {
    readonly kind: 'topics-include';
    readonly preset: string;
    readonly topics: readonly string[];
    readonly included: boolean;
} | {
    readonly kind: 'topic-delete';
    readonly topic: string;
}
/** Add a group of topics, or change one; `group` is the id of the one to change. */
 | {
    readonly kind: 'topic-group-save';
    readonly group?: string;
    readonly name: string;
    readonly color: GroupColor;
}
/** Remove a group. Its topics return to the group they had before the user chose one, or go to the fallback group. */
 | {
    readonly kind: 'topic-group-delete';
    readonly group: string;
}
/** Restore the built-in groups, their colors and which topic is in which. */
 | {
    readonly kind: 'topic-group-reset';
} | {
    readonly kind: 'open';
    readonly dir: string;
}
/** Turn a Hydro, HOJ or Polygon package into problem directories. The panel uploads the file to `POST /import` instead. */
 | {
    readonly kind: 'import'; /** Zip on this machine, absolute or relative to the root. */
    readonly file: string;
} | {
    readonly kind: 'oj-save';
    readonly profile: OjProfile;
} | {
    readonly kind: 'oj-delete';
    readonly id: string;
} | {
    readonly kind: 'oj-set-active';
    readonly id: string;
} | {
    readonly kind: 'oj-test';
    readonly id: string;
}
/** Read the languages of an OJ into its connection; the first time, a map is suggested. Changes nothing on the OJ. Only where {@link mapsLanguages}. */
 | {
    readonly kind: 'oj-languages';
    readonly id: string;
}
/** Change which languages stand for the local ones; `null` removes the map. */
 | {
    readonly kind: 'oj-languages-save';
    readonly id: string;
    readonly choice: LanguageChoice | null;
}
/** Sign in with the stored credential, without changing anything on the OJ. */
 | {
    readonly kind: 'oj-login';
    readonly id: string;
}
/** Sign in as the profile's user. Only the cookie or token obtained is kept, unless `remember` asks the operating system to keep the password. DOMjudge sessions end after minutes, so its password stays in memory instead. */
 | {
    readonly kind: 'oj-sign-in';
    readonly id: string;
    readonly password: string;
    readonly remember?: boolean;
}
/** Store a credential. With `token`, it is text copied from the browser, in which the cookie or token is found. */
 | {
    readonly kind: 'oj-credential-set';
    readonly id: string;
    readonly value: string;
    readonly token?: boolean;
} | {
    readonly kind: 'oj-credential-clear';
    readonly id: string;
}
/** Delete the remembered passwords that sit in a keyring that is not encrypted. */
 | {
    readonly kind: 'oj-exposed-clear';
} | {
    readonly kind: 'publish';
    readonly dir: string;
    readonly profileId: string;
    /** Put the problem into this team; only where {@link hasTeams}. */
    readonly team?: TeamRef;
    /** Overrides the problem id of `spec.json`. */
    readonly pid?: string;
    /** Create the problem hidden/private; anything but `false` counts as true. */
    readonly hidden?: boolean;
    /** Only show the plan; anything but `false` counts as true. */
    readonly dryRun?: boolean;
}
/** Ids for problems that are new on an OJ. Reads the ids the OJ already has when the connection is signed in; changes nothing. */
 | {
    readonly kind: 'oj-next-ids';
    readonly profileId: string;
    readonly team?: TeamRef;
    readonly dirs: readonly string[];
}
/** Fetch a published problem (not on SyncOJ) and compare it with the local one; changes nothing. */
 | {
    readonly kind: 'oj-compare';
    readonly dir: string;
    readonly profileId: string;
    readonly team?: TeamRef;
    /** Overrides the problem id of `spec.json`; required for UOJ, which assigns its own. */
    readonly pid?: string;
}
/** Overwrite a published problem with the local one, after `oj-compare`. */
 | {
    readonly kind: 'oj-update';
    readonly dir: string;
    readonly profileId: string;
    readonly team?: TeamRef;
    readonly pid?: string;
    /** {@link OjComparison.fingerprint} of the differences the user confirmed. */
    readonly expect: string;
    /** Also delete test data files that only the OJ has. */
    readonly deleteExtra?: boolean;
}
/** List the teams that the account can publish to. */
 | {
    readonly kind: 'oj-teams';
    readonly id: string;
}
/** List the contests of a SyncOJ server. */
 | {
    readonly kind: 'syncoj-contests';
    readonly id: string;
} | {
    /** Import one problem, or every problem of a saved contest plan, into a SyncOJ contest. */
    readonly kind: 'syncoj-publish';
    readonly profileId: string;
    /** Target contest on SyncOJ. */
    readonly contestId: number;
    /** Problem directory; give either this or `plan`. */
    readonly dir?: string;
    /** Saved contest plan id. */
    readonly plan?: string;
    /** Overrides the problem ident; only with `dir`. */
    readonly ident?: string;
    /** Accept replacing problems the contest already has. */
    readonly overwrite?: boolean;
    /** Accept changing a running contest. */
    readonly running?: boolean;
    /** Only fetch the preview; anything but `false` counts as true. */
    readonly dryRun?: boolean;
} | {
    readonly kind: 'contest-save'; /** Omitted optional fields keep what is saved; empty ones are cleared. */
    readonly contest: Omit<ContestEntry, 'updatedAt'>;
}
/** Pick problems for a contest at random; saves nothing. */
 | {
    readonly kind: 'contest-pick';
    readonly groups: readonly PickGroup[];
    /** Allow problems that are in another contest plan. */
    readonly repeat?: boolean;
    /** Plan being edited, whose own problems do not count as used. */
    readonly id?: string;
    /** Preset the level names belong to; omitted: the one in use. */
    readonly preset?: string;
} | {
    readonly kind: 'contest-delete';
    readonly id: string;
} | {
    readonly kind: 'contest-build';
    readonly id: string;
}
/** Merge the editorials of a contest into one document, in contest order. */
 | {
    readonly kind: 'contest-solutions';
    readonly id: string;
} | {
    readonly kind: 'contest-publish';
    readonly id: string;
    readonly profileId: string;
    /** Create the contest in this team, from its own problems and the public ones. */
    readonly team?: TeamRef;
    /** Local start time, `YYYY-MM-DDTHH:mm`. */
    readonly start: string;
    readonly durationHours: number;
    readonly rule: ContestRule;
    /** Problem ids on the OJ in contest order; empty uses the ids they were published with, then the `pid` of each `spec.json`. */
    readonly pids?: readonly string[];
    /** Only `false` contacts the OJ. */
    readonly dryRun?: boolean;
} | {
    /** Analyze the scores of a finished contest; progress and result are at `GET /analysis`. */
    readonly kind: 'contest-analyze';
    /** Saved contest plan id. */
    readonly id: string;
    /** Score table; give either this or `profileId` with `contest`. */
    readonly table?: {
        readonly name: string; /** Base64. */
        readonly data: string;
    };
    readonly profileId?: string;
    /** Address or id of the contest on the OJ. */
    readonly contest?: string;
    /** Also save the scores of every contestant for the analysis of several contests; absent saves no personal data. */
    readonly keep?: {
        /** Whose user names a score table holds: id of an OJ connection, or `table`. */
        readonly source?: string;
        /** Column of the user name in a score table; found by its name when absent. */
        readonly account?: string;
    };
}
/** Delete the saved scores of one contest, or without `id` all of them and every student. */
 | {
    readonly kind: 'scores-delete';
    readonly id?: string;
} | {
    readonly kind: 'scores-date';
    readonly id: string; /** `YYYY-MM-DD`. */
    readonly date: string;
} | {
    readonly kind: 'people-rename';
    readonly id: string;
    readonly name: string;
}
/** Two entries are one student. */
 | {
    readonly kind: 'people-merge';
    readonly ids: readonly [string, string];
}
/** Stop suggesting that two entries are one student. */
 | {
    readonly kind: 'people-distinct';
    readonly ids: readonly [string, string];
}
/** Every account of a student becomes an entry of its own again. */
 | {
    readonly kind: 'people-split';
    readonly id: string;
}
/** CSV with a name column and one column of user names for each source. */
 | {
    readonly kind: 'people-import';
    readonly text: string;
} | {
    readonly kind: 'env-install';
    readonly agent: EnvironmentEntry['agent'];
    readonly scope: EnvironmentScope;
} | {
    readonly kind: 'env-uninstall';
    readonly agent: EnvironmentEntry['agent'];
    readonly scope: EnvironmentScope;
}
/** Turn the workbench root into a git repository. */
 | {
    readonly kind: 'git-init';
}
/** Save a version of one problem, or of every changed problem without `dir`. */
 | {
    readonly kind: 'git-save';
    readonly dir?: string;
    /** Several problems in one version; not together with `dir`. */
    readonly dirs?: readonly string[];
    readonly message?: string;
    /** Also save the test data; only with `dir`. */
    readonly data?: boolean;
    /** {@link GitProblem.ignored} the user confirmed; refused when there are more. */
    readonly ignored?: number;
}
/** Bring back an older version of one problem, saving the current content first. */
 | {
    readonly kind: 'git-restore';
    readonly dir: string;
    readonly version: string;
} | {
    readonly kind: 'git-push';
    /** The visibility the user confirmed; without it nothing is pushed and the plan is returned. */
    readonly accept?: GitVisibility;
    /** {@link GitPushPlan.ignored} the user confirmed; refused when there are more. */
    readonly ignored?: number;
}
/** Use another remote address, or none when `url` is empty. Without `confirm` nothing changes and the check is returned. */
 | {
    readonly kind: 'git-remote';
    readonly url: string;
    readonly confirm?: boolean;
}
/** Keep the versions in another directory, or in `.git` again when `path` is empty; problems stay where they are. */
 | {
    readonly kind: 'git-move';
    readonly path: string;
}
/** Keep a second copy of the versions in this directory and bring it up to date; an empty `path` stops doing so. */
 | {
    readonly kind: 'git-copy';
    readonly path: string;
}
/** Copy problems and versions to a new workbench root. The old directory is kept. */
 | {
    readonly kind: 'git-relocate';
    readonly path: string;
}
/** Send an instruction to an agent that is already open. */
 | {
    readonly kind: 'inbox-send';
    readonly label: string;
    readonly text: string;
    /** {@link ProblemEntry.name}. */
    readonly about?: string;
    /** Only this agent may take it; omitted: the first one that asks. */
    readonly to?: string;
    /** The panel puts it into a conversation of this host itself. */
    readonly direct?: boolean;
}
/** Withdraw an instruction nobody took yet, or drop the record of another one. */
 | {
    readonly kind: 'inbox-remove';
    readonly id: string;
} | {
    readonly kind: 'inbox-confirm';
    readonly confirm: boolean;
}
/** Write suggested changes. Each comes with the texts the user saw, so that nothing else is written. */
 | {
    readonly kind: 'proposal-apply';
    readonly id: string;
    readonly items: readonly Pick<ProposalItem, 'key' | 'before' | 'after' | 'details'>[];
}
/** Correct one suggestion before confirming it; `data` has the form of {@link ProposalItem.data}. */
 | {
    readonly kind: 'proposal-edit';
    readonly id: string;
    readonly key: string;
    readonly data: Readonly<Record<string, unknown>>;
}
/** Drop suggested changes; without `keys` the whole hand-in. */
 | {
    readonly kind: 'proposal-dismiss';
    readonly id: string;
    readonly keys?: readonly string[];
} | {
    readonly kind: 'update-check';
} | {
    readonly kind: 'update-install';
} | {
    readonly kind: 'update-restart';
} | {
    readonly kind: 'update-later';
} | {
    readonly kind: 'update-settings';
    readonly settings: Partial<UpdateSettings>;
};
/** Payload of a successful `/action` response. */
export interface ActionOutcome {
    readonly ok: boolean;
    /** Human-facing one-line summary. */
    readonly message: string;
    /** Command output when the action ran a Python tool. */
    readonly command?: CommandResult;
    /** Refreshed state after a mutating action; omitted for read-only actions. */
    readonly state?: WorkbenchState;
    /** The publication this action started; follow it through `GET /publish`. */
    readonly job?: PublishJob;
    /** The batch this action started or stopped; follow it through `GET /batch`. */
    readonly batch?: BatchJob;
    /** Answer of `problems-edit`: the problems that change. */
    readonly edits?: readonly ProblemEdit[];
    /** Problems created by `import`, as paths relative to the root. */
    readonly imported?: readonly string[];
    /** Answer of `contest-pick`, one entry per group. */
    readonly picked?: readonly PickedGroup[];
    /** Answer of `oj-teams`. */
    readonly teams?: readonly OjTeam[];
    /** Answer of `syncoj-contests`. */
    readonly contests?: readonly SyncojContest[];
    /** Answer of a `syncoj-publish` dry run. */
    readonly preview?: SyncojPreview;
    /** The preset or topic an action created, changed or selected; the name of the problem that `problem-create` made. */
    readonly id?: string;
    /** Answer of `speed-check`. */
    readonly speed?: SpeedReport;
    /** Answer of `series-use`. */
    readonly seriesPlan?: SeriesPlan;
    /** Answer of `doctor`. */
    readonly checks?: readonly DoctorCheck[];
    /** Answer of `similar`. */
    readonly similar?: SimilarReport;
    /** Answer of `review`. */
    readonly review?: ReviewState;
    /** Answer of `oj-next-ids`. */
    readonly nextIds?: NextIds;
    /** Answer of `oj-compare`. */
    readonly comparison?: OjComparison;
    /** Answer of the `scores-` and `people-` actions. */
    readonly scores?: ScoreBook;
    /** Answer of `git-push` without `accept`. */
    readonly push?: GitPushPlan;
    /** Answer of `git-remote` without `confirm`. */
    readonly remote?: GitRemoteCheck;
    /** Answer of the `inbox-` actions. */
    readonly inbox?: InboxState;
    /** Answer of `inbox-send` with `direct`: the text for the conversation. */
    readonly delivery?: string;
}
/** Envelope of every JSON response; `ok: false` carries a readable `error`. */
export type ApiEnvelope<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: string;
};
