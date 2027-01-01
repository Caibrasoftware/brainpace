import { useApp } from '../app-state'
import { saveSettings } from '../data/store'
import { Choice } from './ui'

export function Capacity() {
  const { level, day } = useApp()
  return <Choice label="How much have you got in you today?" value={level} onChange={(v) => void saveSettings({ capacity: { day, level: v } })}
    options={[{ value: 'low', label: 'Not much' }, { value: 'steady', label: 'Some' }, { value: 'plenty', label: 'Plenty' }]} />
}
