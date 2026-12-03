// Names a chord from the notes held on a keyboard: the lowest note is the bass, and the simplest name that
// fits wins (C E G A with C in the bass is C6, with A in the bass it is Am7).

const sharpNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const flatNames = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const flatKeys = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])

/** Note names follow the song's key: Bb in F, A# in B. */
export const usesFlats = (key: string) => flatKeys.has(key)
export const noteName = (note: number, flats: boolean) => (flats ? flatNames : sharpNames)[((note % 12) + 12) % 12]

/** Each name and its notes in semitones above the root, simplest first. */
const shapes: Array<[string, number[]]> = [
  ['', [0, 4, 7]], ['m', [0, 3, 7]], ['5', [0, 7]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]],
  ['dim', [0, 3, 6]], ['aug', [0, 4, 8]],
  ['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]],
  ['add9', [0, 2, 4, 7]], ['madd9', [0, 2, 3, 7]], ['7sus4', [0, 5, 7, 10]], ['m7b5', [0, 3, 6, 10]],
  ['dim7', [0, 3, 6, 9]], ['m(maj7)', [0, 3, 7, 11]],
  ['9', [0, 2, 4, 7, 10]], ['maj9', [0, 2, 4, 7, 11]], ['m9', [0, 2, 3, 7, 10]], ['7b9', [0, 1, 4, 7, 10]],
  ['7#9', [0, 3, 4, 7, 10]], ['11', [0, 2, 5, 7, 10]], ['m11', [0, 2, 3, 5, 7, 10]], ['13', [0, 2, 4, 7, 9, 10]],
]

const same = (a: number[], b: number[]) => a.length === b.length && a.every((value, index) => value === b[index])

/** The chord these MIDI notes make, or null when they don't make one (a single note, or a cluster). */
export function nameChord(notes: number[], flats = false): string | null {
  if (!notes.length) return null
  const bass = ((Math.min(...notes) % 12) + 12) % 12
  const classes = [...new Set(notes.map((note) => ((note % 12) + 12) % 12))]
  let best: { root: number; name: string; score: number } | null = null

  for (const root of classes) {
    const intervals = classes.map((pc) => (pc - root + 12) % 12).sort((a, b) => a - b)
    shapes.forEach(([name, shape], index) => {
      // Four-note and bigger chords are often played without their fifth.
      const withoutFifth = shape.length >= 4 && shape.includes(7) ? shape.filter((interval) => interval !== 7) : null
      const fit = same(intervals, shape) ? 0 : withoutFifth && same(intervals, withoutFifth) ? 1 : -1
      if (fit < 0) return
      const score = (root === bass ? 0 : 1000) + fit * 100 + index
      if (!best || score < best.score) best = { root, name, score }
    })
  }
  if (!best) return null
  const { root, name } = best as { root: number; name: string }
  return `${noteName(root, flats)}${name}${root === bass ? '' : `/${noteName(bass, flats)}`}`
}
