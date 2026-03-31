export const STORE_COLORS = ["#3b82f6", "#f97316", "#22c55e", "#a855f7"];

export function getStoreColor(index: number): string {
  return STORE_COLORS[index % STORE_COLORS.length];
}
