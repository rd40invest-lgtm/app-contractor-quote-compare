const CONTROL = /[\u0000-\u001F\u007F]/g;

export function stripControls(value: string): string {
  return value.replace(CONTROL, "");
}

export function clampText(value: string, max: number): string {
  return stripControls(value).slice(0, max);
}
