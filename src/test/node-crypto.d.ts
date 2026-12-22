/** The one thing the test setup takes from Node, without Node's globals leaking into the app. */
declare module 'node:crypto' {
  export const webcrypto: Crypto
}
