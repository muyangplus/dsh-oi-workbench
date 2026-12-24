import type { ContestEntry, DifficultyLevel, ProblemEntry, ScoreBook, Topic } from './contract.js';
/** What the user got wrong; the message is shown as it is. */
export declare class ScoreError extends Error {
}
/** Source of score tables that belong to no OJ connection. */
export declare const TABLE_SOURCE = "table";
/** Scores of one contest as saved. */
export interface SavedScores {
    readonly contest: string;
    readonly source: string;
    /** Name of the source at that time, for when its connection is gone. */
    readonly label: string;
    readonly date: string;
    readonly problems: readonly string[];
    readonly contestants: readonly {
        readonly account: string;
        readonly name: string;
        readonly rates: readonly (number | null)[];
    }[];
}
/** What the book is put together with. */
export interface BookContext {
    readonly contests: readonly ContestEntry[];
    readonly problems: readonly ProblemEntry[];
    readonly sources: readonly {
        readonly id: string;
        readonly label: string;
    }[];
    readonly topics: readonly Topic[];
    readonly levels: readonly DifficultyLevel[];
}
/** Local date of an ISO time, or of a Chinese date such as `2026 年 8 月 22 日`; `undefined` when there is none. */
export declare function localDate(text: string | undefined): string | undefined;
/** Rows of a CSV file; quotes may hold commas, quotes and line breaks. */
export declare function parseCsv(text: string): string[][];
export declare class ScoreStore {
    private readonly dir;
    constructor(homeDir: string);
    /** File name of one contest: plan ids may hold any character. */
    private file;
    has(contest: string): boolean;
    private write;
    save(scores: SavedScores): Promise<void>;
    /** Delete the scores of one contest, or everything including the students. */
    remove(contest?: string): Promise<void>;
    setDate(contest: string, date: string): Promise<void>;
    private get peopleFile();
    private readPeople;
    private readScores;
    /** Saved students, then one for every account that belongs to none of them. */
    private allPeople;
    book({ contests, problems, sources, topics, levels }: BookContext): Promise<ScoreBook>;
    /** Pairs with the same user name or the same real name on different sources. */
    private suggest;
    /** Read, change and check the students, then save them. */
    private change;
    rename(contests: readonly ContestEntry[], id: string, name: string): Promise<void>;
    merge(contests: readonly ContestEntry[], ids: readonly string[]): Promise<void>;
    keepApart(contests: readonly ContestEntry[], ids: readonly string[]): Promise<void>;
    split(contests: readonly ContestEntry[], id: string): Promise<void>;
    /** Each row replaces what was known about its accounts; students not in the file stay. */
    import(contests: readonly ContestEntry[], text: string, sources: BookContext['sources']): Promise<number>;
}
