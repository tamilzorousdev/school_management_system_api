export function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

export function pickByCode<T extends { code: string }>(items: T[], code: string): T | undefined {
  const wanted = normaliseCode(code);
  return items.find((item) => normaliseCode(item.code) === wanted);
}
