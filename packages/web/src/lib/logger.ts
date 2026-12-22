export function logInfo(event: string, fields?: Record<string, unknown>) {
  console.log(
    JSON.stringify({
      level: "info",
      ts: new Date().toISOString(),
      event,
      ...fields,
    }),
  );
}

export function logError(event: string, err: unknown, fields?: Record<string, unknown>) {
  const errorMessage = err instanceof Error ? err.message : String(err);
  const errorName = err instanceof Error ? err.name : "Error";
  console.error(
    JSON.stringify({
      level: "error",
      ts: new Date().toISOString(),
      event,
      errorName,
      errorMessage,
      ...fields,
    }),
  );
}
