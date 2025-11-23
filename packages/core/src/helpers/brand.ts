declare const __brand: unique symbol
export type Brand<B extends Record<symbol, unknown>> = { [__brand]: B }
export type Branded<T, B extends Record<symbol, unknown>> = T & Brand<B>
export function asBranded<T, B extends Record<symbol, unknown>>(
  x: T
): Branded<T, B> {
  return x as Branded<T, B>
}
