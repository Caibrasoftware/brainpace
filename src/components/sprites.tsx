import type { ReactNode } from 'react'
import type { Settings } from '../data/types'
import type { Landmark, Scenery } from '../lib/quest'

/** Original map art. Every sprite stands on y = 0 with its middle at x = 0, so it can be placed by its foot. */
const K = '#2c1d12'
const line = { stroke: K, strokeWidth: 2.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

const house = (wall: string, roof: string, extra?: ReactNode) => <>
  <path d="M-17 0V-20H17V0Z" fill={wall} /><path d="M-22-18 0-38 22-18Z" fill={roof} /><path d="M-5 0V-11Q0-16 5-11V0Z" fill={K} />{extra}</>

export const LANDMARKS: Record<Landmark | 'camp' | 'inn', ReactNode> = {
  tavern: house('#f1d9a7', '#b4472f', <><path d="M10-34V-44H16V-28" fill="#9a8f86" /><path d="M13-48q-5-4 0-8t0-8" fill="none" /><path d="M20-14h10v9H20Z" fill="#f5bd35" /></>),
  market: <><path d="M-20 0V-24M20 0V-24" fill="none" /><path d="M-18 0V-11H18V0Z" fill="#a8703d" /><path d="M-24-22-18-36H18L24-22Q18-16 12-22 6-16 0-22-6-16-12-22-18-16-24-22Z" fill="#fff3d6" /><path d="M-12-22-9-36H0V-22Q-6-16-12-22ZM12-22 9-36H18L24-22Q18-16 12-22Z" fill="#cf4a3c" /><circle cx="-9" cy="-14" r="4" fill="#e2733c" /><circle cx="0" cy="-14" r="4" fill="#7fae45" /><circle cx="9" cy="-14" r="4" fill="#cf4a3c" /></>,
  post: <><path d="M-10 0-8-34H8L10 0Z" fill="#d9cdb4" /><path d="M-13-33 0-50 13-33Z" fill="#3d6fa5" /><path d="M-4-20H4V-28H-4Z" fill={K} /><path d="M13-17H31V-5H13Z" fill="#fff9e6" /><path d="M13-17 22-10 31-17" fill="none" /></>,
  bell: <><path d="M-12 0V-28H12V0Z" fill="#cbb9a0" /><path d="M-12-28V-40H12V-28" fill="#fff3d6" /><path d="M-16-39 0-54 16-39Z" fill="#7b4b8f" /><path d="M-6-29Q-5-38 0-38T6-29Z" fill="#f5bd35" /><path d="M-4 0V-10H4V0Z" fill={K} /></>,
  library: <><path d="M-22 0V-5H22V0Z" fill="#cbb9a0" /><path d="M-18-5V-25H18V-5Z" fill="#efe4c8" /><path d="M-10-5V-25M0-5V-25M10-5V-25" fill="none" strokeWidth="4" /><path d="M-23-25 0-41 23-25Z" fill="#4c8273" /><path d="M0-30Q-5-34-9-31V-36Q-4-38 0-35 4-38 9-36V-31Q5-34 0-30Z" fill="#fff9e6" strokeWidth="1.4" /></>,
  vault: <><path d="M-21 0V-18H21V0Z" fill="#a8703d" /><path d="M-21-18Q-21-34 0-34T21-18Z" fill="#c68a4d" /><path d="M-13 0V-31M13 0V-31" fill="none" stroke="#f5bd35" strokeWidth="4" /><path d="M-21 0V-18Q-21-34 0-34T21-18V0ZM-21-18H21" fill="none" /><path d="M-5-22H5V-11H-5Z" fill="#f5bd35" /></>,
  healer: <><path d="M-7-32H7V-24Q19-19 19-9 19 0 9 0H-9Q-19 0-19-9-19-19-7-24Z" fill="#d6eef0" /><path d="M-18-12H18Q19 0 9 0H-9Q-19 0-18-12Z" fill="#d45a76" /><path d="M-9-39H9V-32H-9Z" fill="#a8703d" /><circle cx="-5" cy="-7" r="1.6" fill="#fff" stroke="none" /><circle cx="5" cy="-5" r="2.2" fill="#fff" stroke="none" /></>,
  dungeon: <><path d="M-27 0Q-26-20-14-25-10-39 3-37 18-36 20-22 28-16 27 0Z" fill="#8b8993" /><path d="M-12 0V-13Q0-27 12-13V0Z" fill={K} /><path d="M-5 0V-17M1 0V-19M7 0V-17" stroke="#c9c6cf" fill="none" /><path d="M19 0V-9" fill="none" /><path d="M19-9q-5-5 0-11 5 6 0 11Z" fill="#f5bd35" /></>,
  mill: <><path d="M-13 0-9-30H9L13 0Z" fill="#fff3d6" /><path d="M-12-29Q0-46 12-29Z" fill="#b4472f" /><path d="M-4 0V-10H4V0Z" fill={K} /><g fill="#f1d9a7"><path d="M0-28-18-38-15-44 2-31Z" /><path d="M0-28 18-38 15-44-2-31Z" /><path d="M0-28-18-16-14-11 2-25Z" /><path d="M0-28 18-16 14-11-2-25Z" /></g><circle cy="-28" r="3" fill={K} /></>,
  wagon: <><path d="M-21-10V-20Q-21-38 0-38T21-20V-10Z" fill="#fff3d6" /><path d="M-8-37Q-12-24-9-18M8-37Q12-24 9-18" fill="none" /><path d="M-25-18H25L21-7H-21Z" fill="#a8703d" /><circle cx="-13" cy="-6" r="7" fill="#c68a4d" /><circle cx="13" cy="-6" r="7" fill="#c68a4d" /><path d="M-13-13V1M-20-6H-6M13-13V1M6-6H20" fill="none" strokeWidth="1.5" /></>,
  tent: <><path d="M-25 0 0-36 25 0Z" fill="#3d6fa5" /><path d="M-12 0 0-36 12 0Z" fill="#fff3d6" /><path d="M-7 0 0-23 7 0Z" fill={K} /><path d="M0-36V-47" fill="none" /><path d="M0-47 11-43 0-39Z" fill="#cf4a3c" /></>,
  camp: <><path d="M-15-1 15-8M15-1-15-8" stroke="#8a5a31" strokeWidth="6" fill="none" /><path d="M0-7Q-13-9-9-20-5-17-5-21-5-29 2-34 1-26 7-22T8-9Q4-6 0-7Z" fill="#e2733c" /><path d="M0-8Q-6-11-2-18 1-15 3-18 6-10 0-8Z" fill="#f5bd35" strokeWidth="1.2" /></>,
  inn: <><path d="M-25 0V-24H25V0Z" fill="#f1d9a7" /><path d="M-30-22-20-42H20L30-22Z" fill="#7b4b8f" /><path d="M-6 0V-13Q0-18 6-13V0Z" fill={K} /><path d="M-19-8V-17H-11V-8ZM11-8V-17H19V-8Z" fill="#f5bd35" /><path d="M12-42V-51H18V-40" fill="#9a8f86" /></>,
}
export const Landmarks = ({ kind }: { kind: Landmark | 'camp' | 'inn' }) => <g {...line}>{LANDMARKS[kind]}</g>

export const SCENERY: Record<Scenery, ReactNode> = {
  pine: <><path d="M0 0V-7" /><path d="M-10-6 0-19 10-6Z" fill="#3f7d53" /><path d="M-8-14 0-28 8-14Z" fill="#4d9162" /></>,
  snowpine: <><path d="M0 0V-7" /><path d="M-10-6 0-19 10-6Z" fill="#5b8f8b" /><path d="M-8-14 0-28 8-14Z" fill="#f6fbfc" /></>,
  oak: <><path d="M0 0V-10" strokeWidth="4" /><path d="M-11-9Q-16-18-8-22-4-30 4-26 14-25 12-16 13-8 4-8-4-5-11-9Z" fill="#5f9e52" /></>,
  hill: <><path d="M-24 0Q-10-22 4-3 12-14 24 0Z" fill="#ffffff55" /></>,
  mountain: <><path d="M-26 0-4-36 8-15 14-23 28 0Z" fill="#9aa9b8" /><path d="M-4-36-12-22-6-25-2-20 2-24Z" fill="#fff" /></>,
  reeds: <path d="M-6 0Q-7-8-10-12M0 0V-16M6 0Q7-8 11-11" fill="none" />,
  rock: <path d="M-10 0-7-9 2-12 10-4 11 0Z" fill="#b3aca3" />,
  flowers: <><path d="M-6 0V-7M5 0V-9" /><circle cx="-6" cy="-8" r="3.2" fill="#e97f9c" /><circle cx="5" cy="-10" r="3.2" fill="#fff3d6" /></>,
  pond: <><ellipse rx="20" ry="8" cy="-5" fill="#6fb3cb" /><path d="M-9-5H-2M3-7H9" stroke="#fff" /></>,
}

const HEROES: Record<Settings['hero'], ReactNode> = {
  ranger: <><path d="M-11 0Q-12-18 0-21 12-18 11 0Z" fill="#3f7d53" /><circle cy="-25" r="7" fill="#d99f72" /><path d="M-9-24Q-10-36 0-38 10-36 9-24 5-31 0-31T-9-24Z" fill="#4d9162" /><path d="M13-28Q22-16 13-3M13-28V-3" fill="none" /></>,
  mage: <><path d="M-11 0Q-11-16 0-20 11-16 11 0Z" fill="#7b4b8f" /><circle cy="-24" r="7" fill="#a86f4b" /><path d="M-13-28H13L4-31 2-47-5-31Z" fill="#8f5ba6" /><path d="M15 0V-28" strokeWidth="3" /><circle cx="15" cy="-31" r="4.5" fill="#f5bd35" /></>,
  knight: <><path d="M-10 0V-16Q0-22 10-16V0Z" fill="#c3cad4" /><path d="M-8-17V-28Q0-38 8-28V-17Z" fill="#dfe4ea" /><path d="M-8-25H8" strokeWidth="4" /><path d="M0-34Q4-45 12-41 8-37 3-33Z" fill="#cf4a3c" /><path d="M-19-17H-7V-9Q-8-3-13 0-18-3-19-9Z" fill="#3d6fa5" /></>,
}
export const Hero = ({ kind }: { kind: Settings['hero'] }) => <svg className="hero-sprite" viewBox="-24 -50 48 52" aria-hidden><g {...line}>{HEROES[kind]}</g></svg>
