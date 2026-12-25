import type { DifficultyLevel, Preset, PresetCover, PresetDetail, PresetItem, PresetParts, PresetRules, SeriesId, SeriesPlan, TemplateKind, Topic, TopicGroup } from './contract.js';
export declare const TEMPLATE_FILES: Readonly<Record<TemplateKind, string>>;
export declare const TEMPLATE_KINDS: readonly TemplateKind[];
/** What the contest description can be filled with. */
export declare const CONTEST_FIELDS: readonly ["比赛名称", "题数", "赛制", "开始时间", "结束时间", "时长"];
/** The request asks for something a preset cannot hold; the message is shown to the user. */
export declare class PresetError extends Error {
}
/** `preset.json` of a user preset; absent fields follow the base. */
interface PresetFile {
    readonly name?: string;
    readonly base?: string;
    /** The user decides the defaults, so it belongs to no series. */
    readonly custom?: boolean;
    /** Machine contestants are judged on, only in built-in presets. */
    readonly machine?: string;
    /** Fields that differ from the base. Files saved before 0.8.0 hold all of them. */
    readonly rules?: Partial<PresetRules>;
    readonly parts?: Partial<PresetParts>;
    readonly cover?: Partial<PresetCover>;
    readonly levels?: readonly DifficultyLevel[];
    readonly topics?: {
        readonly difficulty?: Readonly<Record<string, number>>;
        readonly excluded?: readonly string[]; /** Left out by the base, but wanted. */
        readonly included?: readonly string[];
    };
}
/** Replace the tags in the text of a `spec.json`, leaving the rest as the user formatted it. */
export declare function replaceTags(text: string, tags: readonly string[]): string;
/** Replace the difficulty in the text of a `spec.json`, leaving the rest as the user formatted it. */
export declare function replaceDifficulty(text: string, difficulty: number): string;
/** Choose what the statement shows in the text of a `spec.json`; fields that are not given here are kept. */
export declare function replaceStatement(text: string, hide: readonly string[], misleading: boolean): string;
/** Fill in a contest description. */
export declare function fillContest(text: string, values: Readonly<Record<typeof CONTEST_FIELDS[number], string>>): string;
export declare class PresetStore {
    private readonly homeDir;
    private readonly skillsDir;
    constructor(homeDir: string, skillsDir: string);
    /** Id of the preset in use. */
    current(): string;
    exists(id: string): boolean;
    /** The user's presets first, then the built-in ones. */
    list(): Preset[];
    /** @param id - omitted: the preset in use. */
    detail(id?: string): PresetDetail;
    /**
     * @param file - what `preset.json` holds, or would hold.
     * @param ignored - own texts that do not count.
     */
    private detailOf;
    /** Every topic, with the difficulty and the selection of one preset. */
    topics(id?: string, file?: PresetFile): Topic[];
    /** Topics new problems leave out: those of the base, with the user's changes. */
    private excludedTopics;
    private baseOf;
    /** Id of the machine that belongs to a preset, one of `knowledge-base/machines.json`. */
    machine(id?: string): string;
    /** Id of the machine that belongs to a series. */
    seriesMachine(series: SeriesId): string;
    /**
     * Make the preset in use follow a series. What the user changed stays; everything else comes from the series.
     * @param preview - only tell what would change.
     */
    useSeries(series: unknown, preview: boolean): Omit<SeriesPlan, 'contests'>;
    /** The file of a preset based on another built-in one, with only the fields the user changed. */
    private rebased;
    /** What differs for new work between two presets, in words. */
    private compare;
    use(id: string): Preset;
    copy(id: string, name: unknown): Preset;
    rename(id: string, name: unknown): Preset;
    delete(id: string): Preset;
    /** Change one item; `null` and blank text make it follow the built-in preset again. */
    save(id: string, item: PresetItem, value: unknown): void;
    /**
     * Add a topic, or change one. The name and the aliases are shared by all presets; difficulty and selection belong to one.
     * A renamed topic keeps its old name as an alias, so that problems with the old tag are still found.
     */
    saveTopic(presetId: string, change: {
        readonly topic?: string;
        readonly name: unknown;
        readonly aliases: unknown;
        readonly difficulty: unknown;
        readonly included?: unknown;
        readonly group?: unknown;
    }): Topic;
    /** Make topics aliases of another one. */
    /** Let new problems use some topics of a preset, or stop that. @returns the topics that changed. */
    includeTopics(presetId: string, ids: unknown, included: unknown): Topic[];
    mergeTopics(from: unknown, into: unknown): Topic;
    /** Remove a topic the user added. */
    deleteTopic(id: unknown): Topic;
    /** Every group of topics: the built-in ones with the user's changes, then the user's own. */
    groups(): TopicGroup[];
    /** Add a group, or change one. @param change.group - id of the group to change. */
    saveGroup(change: {
        readonly group?: unknown;
        readonly name: unknown;
        readonly color: unknown;
    }): TopicGroup;
    deleteGroup(id: unknown): TopicGroup;
    /** Forget every change of the groups and of which topic is in which. */
    resetGroups(): void;
    private dropChoices;
    private requireGroup;
    private builtinGroups;
    private groupEdits;
    private saveGroupEdit;
    private writeGroups;
    private require;
    private requireOwn;
    private freeName;
    private folder;
    private file;
    private saveFile;
    private summary;
    private builtinTemplate;
    private builtinTopics;
    private edits;
    /** Replace the changes of some topics and drop those of others. */
    private saveEdits;
    /** Built-in topics with the user's changes, then the user's own; `difficulty` is the one before any preset. */
    private allTopics;
    private saveTopicChoice;
}
export {};
