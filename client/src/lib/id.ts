let counter = 0;

export function createRuntimeId(prefix: string): string {
  counter += 1;
  return `${prefix}_${counter}`;
}
