export type KbRow = { id: string; topic: number; official: boolean; title: string; section: string; source_url: string; part: number; body: string };
export const KB_PART_CHARS: number;
export const KB_SCHEMA: string;
export function splitParts(text: string, limit?: number): string[];
export function parseTopic(file: string, text: string): { articles: number; rows: KbRow[] };
export function loadKb(dir?: string): { articles: number; rows: KbRow[] };
export function insertSql(rows: KbRow[]): string;
