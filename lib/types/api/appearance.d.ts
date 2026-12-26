import { type CodeTheme } from './contract.js';
export declare function isCodeTheme(value: unknown): value is CodeTheme;
/** The chosen colors of code; blue when never chosen or damaged. */
export declare function readCodeTheme(homeDir: string): CodeTheme;
export declare function saveCodeTheme(homeDir: string, codeTheme: CodeTheme): void;
