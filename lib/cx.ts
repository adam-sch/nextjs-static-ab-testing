type ClassValue = string | false | null | undefined;

/**
 * Joins class names, skipping falsy values, so conditional Tailwind classes
 * read as `cx("base", isActive && "active")`.
 */
export function cx(...values: ClassValue[]): string {
  return values.filter(Boolean).join(" ");
}
