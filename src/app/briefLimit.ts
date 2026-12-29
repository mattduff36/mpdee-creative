export const BRIEF_LIMIT = 500;
export const briefLength = (s: string) => Array.from(s).length;
export const validBrief = (s: string) => !!s.trim() && briefLength(s) <= BRIEF_LIMIT;
