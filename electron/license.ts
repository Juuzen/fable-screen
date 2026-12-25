/** The license this app is published under: its text must stay one click away (its section 6). */
export const FABULA_LICENSE_URL =
  'https://need.games/wp-content/uploads/2024/06/Fabula-Ultima-Third-Party-Tabletop-License-1.0.pdf'

/** The only address the desktop app hands to the system's browser. */
export function isLicenseUrl(url: string): boolean {
  return url === FABULA_LICENSE_URL
}
