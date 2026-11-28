/**
 * Small logger. Messages stay on the phone (nothing is sent anywhere) and are kept in a short
 * in-memory list that Settings can show. Never pass amounts, names or notes: log what happened, not the data.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export interface LogLine { time: string; level: LogLevel; scope: string; message: string }

const MAX_LINES = 200;
const lines: LogLine[] = [];
const rank: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };
let minLevel: LogLevel = import.meta.env?.DEV ? 'debug' : 'info';

export function setLogLevel(level: LogLevel): void { minLevel = level; }

function write(level: LogLevel, scope: string, message: string): void {
  if (rank[level] < rank[minLevel]) return;
  lines.push({ time: new Date().toISOString(), level, scope, message });
  if (lines.length > MAX_LINES) lines.shift();
  const text = `[${scope}] ${message}`;
  if (level === 'error') console.error(text);
  else if (level === 'warn') console.warn(text);
  else if (import.meta.env?.DEV) console.log(text);
}

export const log = {
  debug: (scope: string, message: string): void => write('debug', scope, message),
  info: (scope: string, message: string): void => write('info', scope, message),
  warn: (scope: string, message: string): void => write('warn', scope, message),
  error: (scope: string, error: unknown): void =>
    write('error', scope, error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error'),
};

export const getLogs = (): LogLine[] => [...lines];
export const clearLogs = (): void => { lines.length = 0; };
