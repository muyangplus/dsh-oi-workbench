/**
 * Shared wire contract between the OI Workbench host API and the Web panel.
 *
 * This module is imported by BOTH halves, so it must stay dependency-free:
 * no Node built-ins, no Cordis, no React. The client bundle inlines the
 * constants and erases the types; the host imports the types only.
 *
 * @module @muyangplus/oi-workbench/api/contract
 */
/** Prefix of every host HTTP route this plugin owns. */
export declare const API_PREFIX = "/oi-workbench/api";
/** Plugin package name, echoed by `/state`. */
export declare const PLUGIN_NAME = "@muyangplus/oi-workbench";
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
    /** `std/std.cpp` exists. */
    readonly hasStd: boolean;
    /** `spec.json` exists (every discovered problem has it). */
    readonly hasSpec: boolean;
    /** Number of declared test cases (`spec.cases` length, or 0). */
    readonly caseCount: number;
    /** `data/` holds at least one `.in` file. */
    readonly hasData: boolean;
}
/** One rendered `problem.md`. */
export interface ProblemStatement {
    /** Safe to insert as is: raw HTML of the source is escaped. */
    readonly html: string;
    /** Formulas or images that could not be shown. */
    readonly warnings: readonly string[];
}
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
}
/** Online-judge kind the profile addresses. */
export type OjKind = 'hydro' | 'hoj' | 'syncoj';
/** Display name of each OJ kind. */
export declare const OJ_LABELS: Readonly<Record<OjKind, string>>;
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
    /** Login user name, always empty for SyncOJ; empty means the credential is a Hydro cookie, or a HOJ token instead of a password. */
    readonly user: string;
    /** Credential name (an environment variable name) holding the password, cookie or token. */
    readonly credentialEnv: string;
}
/** Persisted OJ configuration. */
export interface OjConfig {
    readonly profiles: readonly OjProfile[];
    /** `id` of the profile the panel treats as default, or empty. */
    readonly activeProfileId: string;
}
/** Whether a named credential is available; never carries the value. */
export interface CredentialStatus {
    readonly configured: boolean;
    /** Layer supplying the value: `env`, `memory`, or one named by the DSH credential service. */
    readonly source?: string;
}
/** One publication to an OJ: a problem, or a contest made of published problems. */
export interface PublishJob {
    /** Problem path relative to the root, or the title of the contest. */
    readonly problem: string;
    /** Id of the contest plan; absent when a problem is published. */
    readonly contest?: string;
    /** Display name of the OJ connection. */
    readonly target: string;
    readonly status: 'running' | 'ok' | 'failed';
    readonly step: number;
    readonly steps: number;
    /** Current step while running, final result afterwards. */
    readonly message: string;
    readonly command?: CommandResult;
}
/** Result of one program on one test case. */
export type Verdict = 'AC' | 'WA' | 'TLE' | 'MLE' | 'RE';
/** What a solution is for: the model solution, a brute force, or a deliberate mistake. */
export type SolutionRole = 'std' | 'brute' | 'wrong';
/** One solution in a {@link VerifyReport}. */
export interface VerifiedSolution {
    /** Path relative to the problem directory. */
    readonly source: string;
    readonly role: SolutionRole;
    readonly expect: readonly Verdict[];
    /** Whether `expect` was written in `spec.json` rather than derived from the role. */
    readonly declared: boolean;
    /** `null` when it did not compile. */
    readonly score: number | null;
    /** Longest measured time; `null` when a case was stopped at the limit. */
    readonly maxMs: number | null;
    readonly cases: Readonly<Record<string, {
        readonly verdict: Verdict;
        readonly ms: number | null;
        readonly detail: string;
    }>>;
    /** Where the result differs from the expectation; empty when it matches. */
    readonly problems: readonly string[];
    readonly warnings: readonly string[];
}
/** Output of `verify_solutions.py --json`. */
export interface VerifyReport {
    readonly ok: boolean;
    /** Time limit of the problem, in milliseconds. */
    readonly timeMs: number;
    readonly warnings: readonly string[];
    /** Input file names in display order. */
    readonly cases: readonly string[];
    readonly solutions: readonly VerifiedSolution[];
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
}
/** One saved contest plan (a manifest draft the panel can rebuild). */
export interface ContestEntry {
    readonly id: string;
    readonly title: string;
    /** Problem directory paths, relative to the root. */
    readonly problems: readonly string[];
    /** ISO timestamp of the last save. */
    readonly updatedAt: string;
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
export interface EnvironmentEntry {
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
/** Release notes of one version, in Markdown; `text` is empty when that release carries none. */
export interface ReleaseNote {
    readonly version: string;
    readonly text: string;
}
/** User settings of the self-update. */
export interface UpdateSettings {
    /** Look for new versions once a day. */
    readonly check: boolean;
    /** Install a new version once it is found; has no effect without `check`. */
    readonly auto: boolean;
    /** `beta` also offers test releases; `stable` offers releases only. */
    readonly channel: 'stable' | 'beta';
    /** `auto`, `npm-config`, `npm`, `npmmirror`, `github`, or the URL of an npm registry. */
    readonly source: string;
    /** How to reach GitHub when `source` is `github`: `auto`, `direct`, a named mirror, or a mirror URL. */
    readonly mirror: string;
    /** Proxy URL; empty follows the npm configuration and the environment. */
    readonly proxy: string;
}
/** Self-update facts shown by the panel and the command line. */
export interface UpdateState {
    readonly settings: UpdateSettings;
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
/** What serves the panel: the DSH Web GUI, or the system's own local server. */
export type PanelHost = 'dsh' | 'standalone';
/** Full snapshot the panel renders. */
export interface WorkbenchState {
    readonly root: string;
    /** Plugin package version. */
    readonly version: string;
    /** Skill id this plugin serves. */
    readonly skill: string;
    /** Whether the `oi-workbench` skill catalog entry is live. */
    readonly skillRegistered: boolean;
    readonly problems: readonly ProblemEntry[];
    readonly oj: OjConfig;
    /** Credential availability by the names the OJ profiles refer to. */
    readonly credentials: Readonly<Record<string, CredentialStatus>>;
    readonly contests: readonly ContestEntry[];
    readonly host: PanelHost;
    readonly environments: readonly EnvironmentEntry[];
    readonly update: UpdateState;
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
/** One action the panel may ask the host to perform. */
export type WorkbenchAction = {
    readonly kind: 'check';
    readonly dir: string;
} | {
    readonly kind: 'build';
    readonly dir: string;
    readonly target: BuildTarget;
} | {
    readonly kind: 'judge';
    readonly dir: string;
    readonly source: string; /** Omitted: the limit in `spec.json`. */
    readonly timeLimitMs?: number;
}
/** Run every solution and compare the results with the expectations; progress is at `GET /verify`. */
 | {
    readonly kind: 'verify';
    readonly dir: string;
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
} | {
    readonly kind: 'open';
    readonly dir: string;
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
/** Sign in with the stored credential, without changing anything on the OJ. */
 | {
    readonly kind: 'oj-login';
    readonly id: string;
} | {
    readonly kind: 'oj-credential-set';
    readonly id: string;
    readonly value: string;
} | {
    readonly kind: 'oj-credential-clear';
    readonly id: string;
} | {
    readonly kind: 'publish';
    readonly dir: string;
    readonly profileId: string;
    /** Overrides the problem id of `spec.json`. */
    readonly pid?: string;
    /** Create the problem hidden/private; anything but `false` counts as true. */
    readonly hidden?: boolean;
    /** Only show the plan; anything but `false` counts as true. */
    readonly dryRun?: boolean;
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
    readonly kind: 'contest-save';
    readonly contest: {
        readonly id: string;
        readonly title: string;
        readonly problems: readonly string[];
    };
} | {
    readonly kind: 'contest-delete';
    readonly id: string;
} | {
    readonly kind: 'contest-build';
    readonly id: string;
} | {
    readonly kind: 'contest-publish';
    readonly id: string;
    readonly profileId: string;
    /** Local start time, `YYYY-MM-DDTHH:mm`. */
    readonly start: string;
    readonly durationHours: number;
    readonly rule: ContestRule;
    /** Problem ids on the OJ in contest order; empty uses the `pid` of each `spec.json`. */
    readonly pids?: readonly string[];
    /** Only `false` contacts the OJ. */
    readonly dryRun?: boolean;
} | {
    readonly kind: 'env-install';
    readonly agent: AgentId;
    readonly scope: EnvironmentScope;
} | {
    readonly kind: 'env-uninstall';
    readonly agent: AgentId;
    readonly scope: EnvironmentScope;
} | {
    readonly kind: 'update-check';
} | {
    readonly kind: 'update-install';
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
    /** Answer of `syncoj-contests`. */
    readonly contests?: readonly SyncojContest[];
    /** Answer of a `syncoj-publish` dry run. */
    readonly preview?: SyncojPreview;
}
/** Envelope of every JSON response; `ok: false` carries a readable `error`. */
export type ApiEnvelope<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: string;
};
