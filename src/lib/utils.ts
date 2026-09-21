/**
 * Funções utilitárias compartilhadas e puras.
 */

/**
 * Concatena condicionalmente classes CSS filtrando valores falsy.
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}
