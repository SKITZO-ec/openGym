// @vitest-environment happy-dom
// Our own routines file (lib/import-apps.js parseOpenGymRoutines) through the import sheet: a file
// whose routines name their weekday offers to put them there, and only touches those days; one
// that names none shows no such switch; a broken file says where it broke and imports nothing.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { importFromApp, importPlanFile } from './sheets.jsx'

const clone = v => JSON.parse(JSON.stringify(v))
const mounted = []
const SWITCH = 'Put them on their days'

function renderTop() {
  const sheet = useUI.getState().sheets.at(-1)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
  return host
}
const buttonFor = (host, label) => [...host.querySelectorAll('button')].find(b => b.textContent === label)
const fileOf = o => new File([JSON.stringify(o)], 'rutinas.json', { type: 'application/json' })
const routinesFile = day => ({ opengym_routines: 1, routines: [{ name: 'Torso', ...(day != null ? { day } : {}), exercises: [{ name: 'Barbell Bench Press', sets: 4, reps: 6 }] }] })
const settle = () => act(() => new Promise(r => setTimeout(r, 30)))

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
  const S = clone(useStore.getState().S)
  S.routines = [{ id: 'keep', name: 'Keep', ex: [] }]
  S.week = { 5: ['keep'] }
  useStore.setState({ S, user: null })
})
afterEach(() => { act(() => { mounted.splice(0).forEach(r => r.unmount()) }) })

describe('importing our own routines file', () => {
  it('offers the days switch when a routine names its day, and scheduling touches only that day', async () => {
    importFromApp(fileOf(routinesFile('lunes')))
    await settle()
    const host = renderTop()
    expect(host.textContent).toContain(SWITCH)
    act(() => { host.querySelector('[role="switch"], input[type="checkbox"]').click() })
    act(() => { buttonFor(host, 'Import').click() })
    const S = useStore.getState().S
    const torso = S.routines.find(r => r.name === 'Torso')
    expect(S.week[1]).toEqual([torso.id])
    expect(S.week[5]).toEqual(['keep'])
  })

  it('shows no days switch when no routine names a day', async () => {
    importFromApp(fileOf(routinesFile()))
    await settle()
    expect(renderTop().textContent).not.toContain(SWITCH)
  })

  it('a broken file says where and imports nothing', async () => {
    importFromApp(fileOf({ opengym_routines: 1, routines: [{ name: 'Torso', exercises: [{ name: 'Plank' }] }] }))
    await settle()
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toMatch(/Torso/)
    expect(useStore.getState().S.routines).toHaveLength(1)
  })

  it('the Plan screen import takes a routines file too', async () => {
    importPlanFile(fileOf(routinesFile()))
    await settle()
    expect(renderTop().textContent).toContain('Import from openGym routines (JSON)')
  })
})
