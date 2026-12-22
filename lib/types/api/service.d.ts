import type { ActionOutcome, PanelHost, ProblemEntry, ProblemStatement, PublishJob, VerifyJob, WorkbenchAction, WorkbenchState } from './contract.js';
import { type CredentialStore } from './credentials.js';
import { Updater } from './update.js';
/** Raised for a request the panel got wrong; the route layer maps it to HTTP 400. */
export declare class BadRequestError extends Error {
    constructor(message: string);
}
/** Construction options for {@link WorkbenchService}. */
export interface WorkbenchServiceOptions {
    /** Workbench root the plugin scans for problem packages. */
    readonly rootDir: string;
    /** Directory holding `oj.json` / `contests.json`; defaults to {@link defaultHomeDir} (env `OIWB_HOME` wins). */
    readonly homeDir?: string;
    /** Bundled skill resource directory; defaults to `<package>/skills/oi-workbench`. */
    readonly skillsDir?: string;
    /** Python executable used to run the bundled tool scripts. */
    readonly python?: string;
    /** Override the command that reveals a directory; the platform's file manager by default. */
    readonly openDir?: string;
    /** What serves the panel; defaults to `dsh`. */
    readonly host?: PanelHost;
    /** Where OJ credentials come from; defaults to the process environment. */
    readonly credentials?: CredentialStore;
}
/**
 * Find a Python 3 command. Most Linux and macOS systems only have `python3`; on
 * Windows `python3` is often the Store placeholder.
 * @returns the first candidate that runs, or the preferred name when none does.
 */
export declare function findPython(): string;
/** Outcome of skill frontmatter parsing. */
interface ParsedSkillFile {
    /** Frontmatter `name`, when it matches the public kebab-case grammar. */
    readonly name?: string;
    /** Frontmatter `description`, flattened to one line. */
    readonly description?: string;
    /** Markdown body after the frontmatter block. */
    readonly body: string;
    /** Every frontmatter key/value pair. */
    readonly metadata: Readonly<Record<string, string>>;
}
/**
 * Split a Markdown `---` frontmatter block from its body.
 * @param text - complete `SKILL.md` text.
 * @returns parsed frontmatter plus body.
 */
export declare function parseSkillMarkdown(text: string): ParsedSkillFile;
/**
 * Host-side workbench operations shared by every route and tool.
 */
export declare class WorkbenchService {
    /** Absolute workbench root. */
    readonly rootDir: string;
    /** Directory holding persisted OJ/contest configuration. */
    readonly homeDir: string;
    /** Bundled skill resource directory. */
    readonly skillsDir: string;
    /** Python executable used for the bundled tools. */
    readonly python: string;
    /** Command override used to reveal a directory. */
    readonly openDir: string | undefined;
    /** What serves the panel. */
    readonly host: PanelHost;
    /** Self-update of this system; the host decides whether it runs in the background. */
    readonly updater: Updater;
    private readonly environments;
    private readonly credentials;
    private job;
    /** Latest verification of each problem, by path relative to the root. */
    private readonly verifications;
    constructor(options: WorkbenchServiceOptions);
    /**
     * Full panel snapshot: problems, OJ profiles, contests, and version facts.
     * @returns the current workbench state.
     */
    state(): Promise<WorkbenchState>;
    /**
     * Discover problem packages under the root.
     * @returns one entry per directory holding `spec.json`, ordered by name.
     */
    problems(): Promise<ProblemEntry[]>;
    /**
     * Read the plugin version from the package manifest.
     * @returns the version string, or `''` when unreadable.
     */
    version(): Promise<string>;
    /**
     * Render the statement of one problem for the panel.
     * @param dir - problem directory, absolute or relative to the root.
     * @throws {BadRequestError} when the directory is not a problem or has no readable `problem.md`.
     */
    statement(dir: unknown): Promise<ProblemStatement>;
    /** The running or most recent publication. */
    get publishJob(): PublishJob | null;
    /** The running or most recent verification of each problem. */
    get verifyJobs(): readonly VerifyJob[];
    /**
     * Execute one panel action.
     * @param action - the action payload from the panel.
     * @returns the action outcome; failures are reported as `ok: false` unless the request itself is invalid.
     * @throws {BadRequestError} for an unknown action or a malformed field.
     */
    act(action: WorkbenchAction): Promise<ActionOutcome>;
    /** Run `tools/check_problem.py` against one problem directory. */
    private check;
    /** Build the requested package zips next to the problem directory. */
    private build;
    /** Run `generator/local_judge.py` against one source file. */
    private judge;
    /** Run `generator/validate_data.py`; a problem without a validator only gets a note. */
    private validate;
    /** Run `generator/stress_test.py`. A counterexample is a failure only for the reference solution. */
    private stress;
    /** Run one heavy task, refusing a second one. No await before the assignment, so two requests cannot both start. */
    private runAlone;
    /** Run `generator/verify_solutions.py`, keeping its progress and report in {@link verifyJobs}. */
    private verify;
    private runVerification;
    /** Reveal one directory in the platform file manager. */
    private open;
    /** Upsert one OJ connection profile (secrets are never persisted). */
    private ojSave;
    /** Delete one OJ profile by id. */
    private ojDelete;
    /** Mark one OJ profile as the default; an empty id clears the selection. */
    private ojSetActive;
    /** Probe one OJ profile with an unauthenticated GET; only the HTTP status is reported. */
    private ojTest;
    /** Sign in with the stored credential and report the account; nothing on the OJ changes. */
    private ojLogin;
    /** Store or forget the credential of one OJ profile. */
    private changeCredential;
    /**
     * Publish one problem. A dry run answers with the plan; a real run starts a
     * background job, because uploads can outlast one HTTP request.
     */
    private publish;
    /** List the contests of a SyncOJ server, so that the panel can offer them. */
    private syncojContests;
    /**
     * Import problems into a SyncOJ contest. The dry run uploads the
     * package for SyncOJ to review, which leaves the contest unchanged. The script
     * reviews again before writing, and stops at an overwrite or a running contest
     * that the request does not accept.
     */
    private syncojPublish;
    /** Find one SyncOJ connection by id. */
    private requireSyncoj;
    /** Start the one background job allowed at a time. */
    private startJob;
    /** Create a contest on an OJ from published problems. A dry run contacts nothing. */
    private contestPublish;
    /** Problem ids of a contest on the OJ, in contest order. */
    private contestPids;
    /** Find one saved contest plan by id. */
    private requireContest;
    /** Run a publish script, updating {@link publishJob} from its `[step i/n]` lines. */
    private runPublishJob;
    /** Run the publish script of one OJ, passing the secret through its environment only. */
    private runPublisher;
    /** Upsert one saved contest plan. */
    private contestSave;
    /** Delete one saved contest plan by id. */
    private contestDelete;
    /** Build every deliverable of one saved contest with `generator/build_contest.py`. */
    private contestBuild;
    /** Connect or disconnect one agent environment. */
    private changeEnvironment;
    /** Check for, install, or configure updates of this system. */
    private update;
    /**
     * Walk the root for directories holding `spec.json`.
     * @returns absolute paths, ordered by relative name.
     */
    private scanProblemDirs;
    /**
     * Read the four file-presence and two counting badges of one problem.
     * @param dir - absolute problem directory.
     * @param dataFiles - names inside its `data/` directory.
     * @returns the badge set.
     */
    private badgesOf;
    /**
     * Resolve a panel-supplied path and require it to be an existing directory inside the root.
     * @param input - absolute path or path relative to the root.
     * @returns the canonical absolute path.
     * @throws {BadRequestError} when the path escapes the root or does not exist.
     */
    private requireInsideDir;
    /**
     * Resolve a directory that must also be a problem package.
     * @param input - absolute path or path relative to the root.
     * @returns the canonical absolute path.
     * @throws {BadRequestError} when it is outside the root or holds no `spec.json`.
     */
    private requireProblemDir;
    /**
     * Canonicalize a path and prove it stays inside the workbench root.
     * @param input - absolute path or path relative to the root.
     * @returns the real absolute path.
     * @throws {BadRequestError} when outside the root, missing, or not a directory.
     */
    private canonicalInside;
    /**
     * Lexically convert a path to root-relative form without requiring it to exist.
     * @param input - absolute path or path relative to the root.
     * @returns slash-separated path relative to the root.
     * @throws {BadRequestError} when it escapes the root.
     */
    private toRootRelative;
    /**
     * Whether an absolute path is lexically inside the root (no existence check).
     * @param candidate - absolute candidate path.
     * @returns whether it is the root or below it.
     */
    private lexicallyInsideRoot;
    /**
     * Whether a canonical path is inside the canonical root.
     * @param candidate - real absolute path.
     * @returns whether it is the root or below it.
     */
    private isInsideRoot;
    /**
     * Locate a bundled Python script and require it to exist.
     * @param script - absolute script path.
     * @returns the same path.
     * @throws {Error} when the packaged skill resources are incomplete.
     */
    private requireScript;
    /**
     * Run one bundled Python script from the workbench root.
     *
     * The child environment forces UTF-8 stdio: the bundled tools print Chinese
     * progress text, and a redirected Windows console would otherwise emit the
     * ANSI code page and garble the panel log.
     * @param script - absolute script path.
     * @param args - argv after the script path.
     * @param options - timeout, output listener, and environment overrides.
     * @returns the captured command result.
     */
    private runPython;
    /**
     * Reveal one directory in the platform file manager, detached from the host.
     * @param target - canonical absolute directory path.
     */
    private reveal;
    /** Find one OJ profile by id. */
    private requireOjProfile;
    /** Resolve the credential of one OJ profile. */
    private requireSecret;
    /** Availability of every credential the profiles refer to. */
    private describeCredentials;
    /** Absolute path of the OJ configuration file. */
    private get ojFile();
    /** Absolute path of the contest configuration file. */
    private get contestsFile();
    /**
     * Read the persisted OJ configuration, tolerating a missing or corrupt file.
     * @returns the normalized configuration.
     */
    private readOjConfig;
    /**
     * Persist the OJ configuration atomically.
     * @param config - the complete configuration to store.
     */
    private writeOjConfig;
    /**
     * Read the persisted contest list, tolerating a missing or corrupt file.
     * @returns the normalized contest list.
     */
    private readContests;
    /**
     * Persist the contest list atomically.
     * @param contests - the complete list to store.
     */
    private writeContests;
    /**
     * Write JSON through a sibling temporary file plus rename, so a crash cannot
     * leave a half-written configuration behind.
     * @param file - destination path.
     * @param value - JSON-serializable value.
     */
    private writeJsonAtomic;
}
export {};
