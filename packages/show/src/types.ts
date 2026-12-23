export interface Tokens {
  total: number;
  /** The part that was the same context being read again */
  reread: number;
  from: number;
  to: number;
  /** Message time: tokens it set off, and how long that took in milliseconds */
  spent: Record<number, [tokens: number, took: number]>;
}

export interface YearRecord {
  year: number;
  /** [time, message, folder] */
  rows: Array<[t: number, text: string, folder: string]>;
  tokens: Tokens | null;
}
