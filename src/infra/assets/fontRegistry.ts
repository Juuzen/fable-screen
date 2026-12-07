/**
 * Fonts uploaded to the library become usable in CSS once registered with the FontFace API,
 * under a family named after the file. Each window (Master, Display) registers the fonts it
 * shows, once per file.
 */
type FontFaceLike = { load: () => Promise<unknown> }
type FontEnv = {
  FontFace?: new (family: string, source: string) => FontFaceLike
  fonts?: { add: (face: never) => unknown }
}

export type FontRegistry = {
  /** Loads the file at `url` as `family`; resolves false when the file is not a usable font. */
  register: (family: string, url: string) => Promise<boolean>
}

export function createFontRegistry(env: FontEnv): FontRegistry {
  const registered = new Map<string, Promise<boolean>>()
  return {
    register(family, url) {
      let done = registered.get(family)
      if (!done) {
        const { FontFace: Face, fonts } = env
        if (!Face || !fonts) {
          done = Promise.resolve(false)
        } else {
          const face = new Face(family, `url(${JSON.stringify(url)})`)
          done = face
            .load()
            .then(() => {
              fonts.add(face as never)
              return true
            })
            .catch((error: unknown) => {
              console.error('Could not load font', family, error)
              return false
            })
        }
        registered.set(family, done)
      }
      return done
    },
  }
}

/** The window's registry (jsdom has no FontFace: nothing is registered there). */
export const fontRegistry = createFontRegistry({
  FontFace: typeof FontFace === 'undefined' ? undefined : FontFace,
  fonts: typeof document === 'undefined' ? undefined : document.fonts,
})
