/* Our own routines file (lib/import-apps.js parseOpenGymRoutines): routines written by hand or by
 * an AI, exercises named the way people name them, read through the same matcher, review screen
 * and merge as the other apps' plans. A malformed file is refused whole, with where it broke. */
import { describe, it, expect, afterEach } from 'vitest'
import { _setLangState } from './i18n-core.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseImportFile, mergeImportedRoutines, ROUTINES_MAX, OPENGYM_ROUTINES } from './import-apps.js'

const read = o => parseImportFile(typeof o === 'string' ? o : JSON.stringify(o))
const file = (exercises, extra = {}) => ({ opengym_routines: 1, routines: [{ name: 'Torso A', exercises, ...extra }] })
const one = (ex, extra) => read(file([ex], extra))
const firstEx = p => p.routines.routines[0].ex[0]

describe('openGym routines JSON', () => {
  it('reads two routines by name', () => {
    const p = read({ opengym_routines: 1, routines: [
      { name: 'Torso', exercises: [{ name: 'Barbell Bench Press', sets: 4, reps: 6 }] },
      { name: 'Pierna', exercises: [{ name: 'Barbell Squat', sets: 4, reps: 5 }] },
    ] })
    expect(p.kind).toBe('workouts')
    expect(p.routines.source).toBe(OPENGYM_ROUTINES)
    expect(p.routines.routines.map(r => r.ex[0].id)).toEqual(['0025', '0043'])
    expect(p.routines.unmatchedNames).toEqual([])
    expect(firstEx(p)).toMatchObject({ id: '0025', sets: 4, reps: 6, mode: 'reps' })
  })

  it('a typo becomes a custom exercise listed as unmatched', () => {
    const p = one({ name: 'Benhc presss zzz', reps: 8 })
    expect(p.routines.customEx).toHaveLength(1)
    expect(p.routines.unmatchedNames).toContain('Benhc presss zzz')
    expect(firstEx(p).id).toBe(p.routines.customEx[0].id)
  })

  it('reads ids', () => {
    expect(firstEx(one({ id: '0025', reps: 5 })).id).toBe('0025')
  })

  it('refuses an unknown id and says where', () => {
    const p = one({ id: '99999', reps: 5 })
    expect(p.error).toBe('routines')
    expect(p.detail).toMatch(/Torso A/)
    expect(p.detail).toMatch(/exercise 1/)
  })

  it('refuses an exercise with neither name nor id', () => {
    expect(one({ reps: 5 }).error).toBe('routines')
  })

  it('a rep range becomes repsMin and double progression', () => {
    expect(firstEx(one({ name: 'Barbell Bench Press', reps: '8-10' }))).toMatchObject({ repsMin: 8, reps: 10, prog: 'double' })
  })

  it('a rep range keeps a policy it was given', () => {
    expect(firstEx(one({ name: 'Barbell Bench Press', reps: '8-10', prog: 'triple' })).prog).toBe('triple')
  })

  it('refuses an inverted rep range', () => {
    expect(one({ name: 'Barbell Bench Press', reps: '10-8' }).error).toBe('routines')
  })

  it('refuses reps that are not a number or a range', () => {
    expect(one({ name: 'Barbell Bench Press', reps: 'many' }).error).toBe('routines')
  })

  it('sec makes a timed exercise', () => {
    expect(firstEx(one({ name: 'Plank', sec: 40 }))).toMatchObject({ id: '0463', mode: 'time', sec: 40 })
  })

  it('refuses an exercise with neither reps nor sec', () => {
    expect(one({ name: 'Plank' }).error).toBe('routines')
  })

  it('refuses a policy that does not fit the mode', () => {
    expect(one({ name: 'Plank', sec: 40, prog: 'linear' }).error).toBe('routines')
  })

  it('keeps sets, rest and note within bounds, and defaults sets to 3', () => {
    expect(firstEx(one({ name: 'Barbell Bench Press', reps: 5 })).sets).toBe(3)
    expect(firstEx(one({ name: 'Barbell Bench Press', reps: 5, sets: 4, rest: 150, note: 'Pausa abajo' }))).toMatchObject({ sets: 4, restSec: 150, note: 'Pausa abajo' })
    expect(one({ name: 'Barbell Bench Press', reps: 5, sets: 40 }).error).toBe('routines')
  })

  it('reads a day in Spanish, English or as a number', () => {
    for (const day of ['Miércoles', 'wednesday', 3]) {
      expect(read(file([{ name: 'Barbell Squat', reps: 5 }], { day })).routines.routines[0].day).toBe(3)
    }
    expect(read(file([{ name: 'Barbell Squat', reps: 5 }], { day: 'domingo' })).routines.routines[0].day).toBe(0)
  })

  it('refuses a day it does not know', () => {
    expect(read(file([{ name: 'Barbell Squat', reps: 5 }], { day: 'funday' })).error).toBe('routines')
  })

  it('refuses more than ROUTINES_MAX routines', () => {
    const routines = Array.from({ length: ROUTINES_MAX + 1 }, (_, i) => ({ name: 'R' + i, exercises: [{ name: 'Barbell Squat', reps: 5 }] }))
    expect(read({ opengym_routines: 1, routines }).error).toBe('routines')
  })

  it('refuses an empty routines list', () => {
    expect(read({ opengym_routines: 1, routines: [] }).error).toBe('routines')
  })

  it('refuses a routine with no name or no exercises', () => {
    expect(read({ opengym_routines: 1, routines: [{ exercises: [{ name: 'Barbell Squat', reps: 5 }] }] }).error).toBe('routines')
    expect(read({ opengym_routines: 1, routines: [{ name: 'Vacía', exercises: [] }] }).error).toBe('routines')
  })

  it('ignores weight', () => {
    expect(firstEx(one({ name: 'Barbell Bench Press', reps: 5, weight: 100 })).weight).toBeUndefined()
  })

  it('accepts a BOM', () => {
    expect(read('﻿' + JSON.stringify(file([{ name: 'Barbell Squat', reps: 5 }]))).routines.routines).toHaveLength(1)
  })

  it('the same file reads to the same importKeys', () => {
    const f = file([{ name: 'Barbell Squat', reps: 5 }])
    expect(read(f).routines.routines.map(r => r.importKey)).toEqual(read(f).routines.routines.map(r => r.importKey))
  })

  it('reads a routine library file', () => {
    const path = fileURLToPath(new URL('../../../routines/opengym/bar-and-floor.json', import.meta.url))
    const lib = JSON.parse(readFileSync(path, 'utf8'))
    const p = read(lib)
    expect(p.routines.routines).toHaveLength(lib.sessions.length)
    expect(p.routines.routines[0].ex.map(e => e.id)).toEqual(lib.sessions[0].exercises.map(e => e.id))
  })
})

describe('merging routines with their days', () => {
  const twoDays = () => read({ opengym_routines: 1, routines: [
    { name: 'Torso', day: 1, exercises: [{ name: 'Barbell Bench Press', reps: 6 }] },
    { name: 'Libre', exercises: [{ name: 'Barbell Squat', reps: 5 }] },
  ] }).routines
  const state = () => ({ routines: [{ id: 'old', name: 'Old', ex: [] }, { id: 'keep', name: 'Keep', ex: [] }], customEx: [], week: { 1: ['old'], 5: ['keep'] } })

  it('schedule puts each new routine on its day and leaves other days alone', () => {
    const S = state()
    const res = mergeImportedRoutines(S, twoDays(), { schedule: true })
    const torso = S.routines.find(r => r.name === 'Torso')
    expect(res).toMatchObject({ added: 2, scheduled: 1 })
    expect(S.week[1]).toEqual([torso.id])
    expect(S.week[5]).toEqual(['keep'])
  })

  it('without schedule the week is untouched', () => {
    const S = state()
    const res = mergeImportedRoutines(S, twoDays())
    expect(res.scheduled).toBe(0)
    expect(S.week).toEqual({ 1: ['old'], 5: ['keep'] })
  })

  it('a second import adds nothing and schedules nothing', () => {
    const S = state()
    mergeImportedRoutines(S, twoDays(), { schedule: true })
    const week = JSON.parse(JSON.stringify(S.week))
    S.week[1] = ['old']
    const res = mergeImportedRoutines(S, twoDays(), { schedule: true })
    expect(res).toMatchObject({ added: 0, scheduled: 0 })
    expect(S.week[1]).toEqual(['old'])
    expect(week[1]).not.toEqual(['old'])
  })
})

describe('the documented example', () => {
  it('docs/examples/rutinas-ejemplo.json reads with every name found', () => {
    const path = fileURLToPath(new URL('../../../docs/examples/rutinas-ejemplo.json', import.meta.url))
    const p = read(readFileSync(path, 'utf8'))
    expect(p.error).toBeUndefined()
    expect(p.routines.routines).toHaveLength(4)
    expect(p.routines.unmatchedNames).toEqual([])
    expect(p.routines.routines.map(r => r.day)).toEqual([1, 2, 4, 5])
  })
})

describe('names in the app language and broken JSON', () => {
  afterEach(() => _setLangState('en', null, null, null))

  it('a name in the app language matches its catalogue exercise', () => {
    _setLangState('es', {}, null, { '0025': 'press de banca con barra', '0043': 'sentadilla completa con barra' })
    const p = read(file([{ name: 'Press de banca con barra', reps: 6 }, { name: 'Sentadilla completa con barra', reps: 5 }]))
    expect(p.routines.routines[0].ex.map(e => e.id)).toEqual(['0025', '0043'])
    expect(p.routines.unmatchedNames).toEqual([])
  })

  it('accents and case do not matter', () => {
    _setLangState('es', {}, null, { '0025': 'press de banca con barra' })
    expect(firstEx(one({ name: 'PRESS DE BANCA CON BARRA', reps: 6 })).id).toBe('0025')
  })

  it('JSON that does not parse says so instead of blaming the columns', () => {
    const p = read('{ "opengym_routines": 1, "routines": [ { "name": "A", "exercises": [] }, ] ')
    expect(p.error).toBe('json')
  })
})
