/** The few things the tests take from Node, without Node's globals leaking into the app. */
declare module 'node:crypto' {
  export const webcrypto: Crypto
}
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string
}
