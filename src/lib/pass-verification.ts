/** Admission is based on the current row, not a signed-in user's browser state. */
export function verifiedPassState(status: string, method: string) {
  if (status === "paid") return "active" as const;
  if (status === "test_paid" && method === "not_required") return "demo" as const;
  return "invalid" as const;
}

/** Preserve purchased snapshot names, including events later removed from the catalogue. */
export function scanEventSelections(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): Array<{ name: string; category: string }> => {
    if (typeof item === "string" && item.trim())
      return [{ name: item, category: "Recorded selection" }];
    if (!item || typeof item !== "object" || typeof item.name !== "string" || !item.name.trim())
      return [];
    return [{ name: item.name, category: typeof item.category === "string" ? item.category : "" }];
  });
}
