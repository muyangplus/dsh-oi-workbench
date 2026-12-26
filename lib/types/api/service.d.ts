import type { ActionOutcome, AnalysisJob, GitDiff, GitState, GitVersion, PanelHost, ProblemEntry, ProblemFiles, ProblemFileText, ProblemStatement, PublishJob, SavedCheck, ScoreBook, SimilarReport, PanelUpdate, VerifyJob, WorkbenchAction, WorkbenchState, PresetDetail, Topic } from './contract.js';
import { type CredentialStore } from './credentials.js';
import { BatchRunner } from './batch.js';
import { Inbox } from './inbox.js';
import { ProposalStore } from './proposals.js';
import { Updater } from './update.js';
/** Raised for a request the panel got wrong; the route layer maps it to HTTP 400. */
export declare class BadRequestError extends Error {
    constructor(message: string);
}
/** Construction options for {@link WorkbenchService}. */
export interface WorkbenchServiceOptions {
    /** Workbench root the plugin scans for problem packages. */
    readonly rootDir: string;
    /** Directory holding `oj.json` / `contests.json`; defaults to {@link defaultHomeDir} (env `AHO_HOME` wins). */
    readonly homeDir?: string;
    /** Bundled skill resource directory; defaults to `<package>/skills/algohone`. */
    readonly skillsDir?: string;
    /** Python executable used to run the bundled tool scripts. */
    readonly python?: string;
    /** Override the command that reveals a directory; the platform's file manager by default. */
    readonly openDir?: string;
    /** What serves the panel; defaults to `dsh`. */
    readonly host?: PanelHost;
    /** Where OJ credentials come from; defaults to the process environment. */
    readonly credentials?: CredentialStore;
    /** Replaces this process with the installed version; absent when the host cannot do that. */
    readonly restart?: () => void;
}
/** Runtime JSON shapes tolerated from disk; anything else falls back to empty. */
type JsonRecord = Record<string, unknown>;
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
    private readonly presets;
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
    /** Open panels and running tasks of every process that uses this data directory. */
    private readonly running;
    private readonly restart;
    private leavePanel;
    /** Instructions from the panel to an agent. */
    readonly inbox: Inbox;
    /** Changes that agents suggest and the user confirms. */
    readonly proposals: ProposalStore;
    private readonly environments;
    private readonly history;
    private readonly scoreStore;
    private readonly credentials;
    /** DOMjudge passwords by {@link tokenName}, in memory only: its sessions end too soon to keep one instead. */
    private readonly passwords;
    /** Passwords the user asked to remember, by {@link tokenName}. */
    private readonly vault;
    /** When a login was last seen working, by {@link tokenName}. */
    private readonly checkedAt;
    /** Why a remembered password no longer signs in, by {@link tokenName}; it is not tried again until the next sign-in. */
    private readonly refused;
    /** Automatic sign-ins under way, by {@link tokenName}. */
    private readonly renewals;
    private job;
    /** Settles when the publication in {@link job} has ended. */
    private jobDone;
    /** Problem ids read from each connection, by {@link tokenName}. */
    private readonly onlineIds;
    /** Operations on many problems. */
    readonly batch: BatchRunner;
    /** Latest verification of each problem, by path relative to the root. */
    private readonly verifications;
    /** Analyses started by this process, by contest plan id. */
    private readonly analyses;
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
    /**
     * Files of one problem, for the panel.
     * @param dir - problem directory, absolute or relative to the root.
     */
    files(dir: unknown): Promise<ProblemFiles>;
    /**
     * Content of one file of a problem; long files are cut.
     * @param dir - problem directory, absolute or relative to the root.
     * @param name - path relative to the problem directory.
     * @throws {BadRequestError} when it is not a file inside the problem directory.
     */
    fileText(dir: unknown, name: unknown): Promise<ProblemFileText>;
    /** Source of a program that is submitted to an OJ to measure its speed. */
    program(name: unknown): Promise<string>;
    /** Choose what the statement of a problem shows. */
    private saveStatement;
    /** Create the directory and the first files of a problem. */
    private createProblem;
    /**
     * Saved results of the checks of one problem, and what changed since.
     * @param dir - problem directory, absolute or relative to the root.
     */
    savedChecks(dir: unknown): Promise<readonly SavedCheck[]>;
    /** The git repository of the workbench and what changed in each problem. */
    git(): Promise<GitState>;
    /**
     * Saved versions of one problem, newest first.
     * @param dir - problem directory, absolute or relative to the root.
     */
    gitVersions(dir: unknown): Promise<readonly GitVersion[]>;
    /**
     * What one version changed, or what is not saved yet.
     * @param dir - problem directory, absolute or relative to the root.
     * @param version - commit id; omitted for the unsaved changes.
     */
    gitDiff(dir: unknown, version?: string): Promise<GitDiff>;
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
    private perform;
    /** Save, restore, push or move versions; a refusal of git is an answer, not a crash. */
    private gitAct;
    private gitAnswer;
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
    /** Run `generator/make_data.py`. The script leaves `data/` alone unless every step succeeds. */
    private generate;
    /** Several problem directories, each once. */
    private requireProblemDirs;
    /** Canonical directory of each problem by {@link ProblemEntry.name}; the order is kept. */
    private namedDirs;
    /** Start a batch, refusing a second one. */
    private startBatch;
    /** Run `generator/batch_check.py`, which verifies one problem at a time and keeps finished results when it is stopped. */
    private batchCheck;
    private batchBuild;
    private batchContestBuild;
    /** What publishing would do to each problem: a dry run for new ones, a comparison for those that were published from here. */
    private batchPublishPlan;
    /** Publish and update what the user confirmed, one problem at a time. New problems are hidden. */
    private batchPublish;
    /** Change the difficulty and tags of several problems; tags are matched and written by the names of the preset in use. */
    private editProblems;
    /** Run `generator/blind_batch.py export` for some problems. */
    private exportBlind;
    /**
     * Change difficulty and tags in the `spec.json` of one problem, leaving the rest as the user formatted it.
     * @param change - the new values; an omitted difficulty stays.
     * @param write - false only works out the change.
     * @returns undefined when nothing changes.
     */
    private rewriteFacts;
    /** Difficulty and tags of one problem, suggested by an agent. */
    private factProposals;
    /** Write a change of a tag that is not in the list: first the topic, then the problems. @returns what was done. */
    private settleTag;
    /** What to do with tags that are not in the list of topics, suggested by an agent. */
    private tagProposals;
    /** Write or drop what an agent suggested. */
    private decide;
    /** Run `generator/find_similar.py`. It only checks the text; the user submits it to a search site. */
    private similar;
    /** Run `generator/review_problem.py`. An agent does the review; the script gives the instructions and keeps the result. */
    private review;
    /** Run `tools/doctor.py`. It cannot report a missing Python itself, so that is handled here. */
    private doctor;
    /** Compare this computer with the standard judge machine and keep the result for the panel. */
    private checkSpeed;
    /** Every judge machine to compare with, and the one in use: the user's choice, or that of the series. */
    private machines;
    private changeMachines;
    /** Let the defaults follow a series of contests, or tell what that would change. */
    private useSeries;
    /** A template preset with its texts and topics. @param id - omitted: the one in use. */
    preset(id?: string): Promise<PresetDetail>;
    /** Change the template presets or the topics. */
    private changePresets;
    private retagDirs;
    /** Write the name of a topic over its aliases in the tags of some problems. @returns the end of a message. */
    private retag;
    /** Change the tags of some problems and nothing else in their files. @returns the end of a message. */
    private rewriteTags;
    /** Run one heavy task, refusing a second one. No await before the assignment, so two requests cannot both start. */
    private runAlone;
    /** Run `generator/verify_solutions.py`, keeping its progress and report in {@link verifyJobs}. */
    private verify;
    private timeoutChoice;
    private runVerification;
    /**
     * Run `generator/import_package.py`: every problem of the package becomes a new directory under the root.
     * Existing directories are never replaced, and nothing in the package is executed.
     * @param file - absolute path of the zip.
     */
    importPackage(file: string): Promise<ActionOutcome>;
    /** Reveal one directory in the platform file manager. */
    private open;
    /** Upsert one OJ connection profile (secrets are never persisted). */
    private ojSave;
    /** Delete one OJ profile by id. */
    private ojDelete;
    /** Mark one OJ profile as the default; an empty id clears the selection. */
    private ojSetActive;
    /** Read the languages of an OJ. A map that exists keeps its choices, without languages that are gone. */
    private ojLanguages;
    private ojLanguagesSave;
    private requireMappedProfile;
    /** Change the languages of a connection, unless it was changed to another server or deleted meanwhile. */
    private changeLanguages;
    /** Probe one OJ profile with an unauthenticated GET; only the HTTP status is reported. */
    private ojTest;
    /** Sign in with the stored credential and report the account; nothing on the OJ changes. */
    private ojLogin;
    /** Sign in with a password and keep what the OJ hands out for it, so that the password itself is not stored. */
    private ojSignIn;
    /** Sign in with a password. `login` is what to keep: the password for DOMjudge, a cookie or token for the others. */
    private exchange;
    private keepLogin;
    /** Delete the passwords in an unencrypted keyring, including those of connections that are gone. */
    private clearExposed;
    /** Store or forget the credential of one OJ profile. */
    private changeCredential;
    /**
     * Publish one problem. A dry run answers with the plan; a real run starts a
     * background job, because uploads can outlast one HTTP request.
     */
    private publish;
    /** Keep where a problem was published, so that the panel can tell what is left to do. */
    private remember;
    /** Problem, connection and script arguments shared by publishing, comparing and updating one problem. */
    private publishTarget;
    private ojNextIds;
    /**
     * Ids for problems that are new on an OJ. With a rule on the connection, all of them follow it.
     * Otherwise a problem keeps the `pid` of its `spec.json`, and the rest continue the ids found on the OJ.
     */
    private numberProblems;
    /** The problem ids an OJ has, or one team there, without what the OJ puts in front of them. A connection that is not signed in, or a failure, gives none: numbering still works without them. */
    private readOnlineIds;
    /** Fetch a published problem and compare it with the local one. Nothing on the OJ changes. */
    private ojCompare;
    /**
     * Overwrite a published problem. The script compares again first and stops
     * when either side is no longer what the confirmed differences were based on.
     */
    private ojUpdate;
    /** List the teams the account can publish to, so that the panel can offer them. */
    private ojTeams;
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
    /** The running or most recent analysis of one contest plan; finished ones survive a restart. */
    analysis(id: string): Promise<AnalysisJob | null>;
    /** File name of a saved analysis: plan ids may hold any character. */
    private analysisFile;
    /** Analyze a score table, or the results read from an OJ, with `generator/analyze_contest.py`. */
    private contestAnalyze;
    /** What the scores of several contests are read with. */
    private bookContext;
    /** Saved scores of all contests, with the students they belong to. */
    scores(): Promise<ScoreBook>;
    /** Change the saved scores or who the students are. Messages name nobody, because they end up in the log. */
    private changeScores;
    private failAnalysis;
    /** Problem ids of a contest on the OJ, in contest order. */
    private contestPids;
    /** Id of the template preset a contest uses. */
    private presetOf;
    /** The description shown on the OJ, from the template of the contest's preset. */
    private contestDescription;
    /** Find one saved contest plan by id. */
    private requireContest;
    /** Run a publish script, updating {@link publishJob} from its `[step i/n]` lines. */
    private runPublishJob;
    /** Run the publish script of one OJ, passing the secret through its environment only. */
    private runPublisher;
    /** Upsert one saved contest plan. */
    private contestSave;
    /** Pick problems that meet the conditions of each group; the caller saves the plan. */
    private contestPick;
    /** Delete one saved contest plan by id. */
    private contestDelete;
    /** Build every deliverable of one saved contest with `generator/build_contest.py`. */
    private contestBuild;
    /** Merge the editorials of one saved contest with `generator/merge_solutions.py`. */
    private contestSolutions;
    /** Connect or disconnect one agent environment. */
    private changeEnvironment;
    /** Install or remove the DeepSeek Harness plugin; it only exists for the current user. */
    private changeHarness;
    /** Change whether test cases that time out are judged again. */
    private saveRetest;
    /** Change how local judging decides that a solution is too slow. */
    private saveJudging;
    /** Send an instruction to an agent, take it back, or change whether the panel asks first. */
    private instruct;
    /** Check for, install, or configure updates of this system. */
    private update;
    /** Self-update facts for the panel; reads local files only. */
    updateState(): PanelUpdate;
    /** Count this process as an open panel, so that updates ask first. Calling it again changes nothing. */
    openPanel(): () => void;
    closePanel(): void;
    private restartPanel;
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
    /** Resolve the credential of one OJ profile. What was entered in the panel goes before the environment. */
    private requireSecret;
    /** Whether a login still works. When the OJ cannot be reached the login is not to blame, and the operation itself will report that. */
    private stillSignedIn;
    /** Sign in again with the remembered password. One that is refused is not sent again, since OJs lock accounts after repeated failures. */
    private renewLogin;
    /** Environment that makes the scripts take the route chosen for one OJ. */
    private routeEnv;
    /** Drop what signing in from the panel left behind. */
    private forgetLogin;
    /** Whether each OJ profile has a credential. */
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
/** What an agent needs to know before it writes something new, as the status tools report it. */
export declare function presetSummary({ id, name, series, rules, parts, levels, texts }: PresetDetail): JsonRecord;
/** Topics that new problems may use, one line per group with the difficulty after each name. */
export declare function topicLines(topics: readonly Topic[]): string[];
/** The text that would become public, what is wrong with it, and where to paste it once nothing is. */
export declare function similarText({ ok, text, errors, warnings, sites }: SimilarReport): string;
export {};
