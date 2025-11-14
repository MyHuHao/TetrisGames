import type { PieceType, Rotation, Point } from './types'

type KickTable = Record<`${Rotation}${Rotation}`, Point[]>

const JLSTZ_KICKS: KickTable = {
  '01': [ {x:0,y:0}, {x:-1,y:0}, {x:-1,y:-1}, {x:0,y:2}, {x:-1,y:2} ],
  '10': [ {x:0,y:0}, {x:1,y:0}, {x:1,y:1}, {x:0,y:-2}, {x:1,y:-2} ],
  '12': [ {x:0,y:0}, {x:1,y:0}, {x:1,y:-1}, {x:0,y:2}, {x:1,y:2} ],
  '21': [ {x:0,y:0}, {x:-1,y:0}, {x:-1,y:1}, {x:0,y:-2}, {x:-1,y:-2} ],
  '23': [ {x:0,y:0}, {x:-1,y:0}, {x:-1,y:-1}, {x:0,y:2}, {x:-1,y:2} ],
  '32': [ {x:0,y:0}, {x:1,y:0}, {x:1,y:1}, {x:0,y:-2}, {x:1,y:-2} ],
  '30': [ {x:0,y:0}, {x:1,y:0}, {x:1,y:-1}, {x:0,y:2}, {x:1,y:2} ],
  '03': [ {x:0,y:0}, {x:-1,y:0}, {x:-1,y:1}, {x:0,y:-2}, {x:-1,y:-2} ],
}

const I_KICKS: KickTable = {
  '01': [ {x:0,y:0}, {x:-2,y:0}, {x:1,y:0}, {x:-2,y:-1}, {x:1,y:2} ],
  '10': [ {x:0,y:0}, {x:2,y:0}, {x:-1,y:0}, {x:2,y:1}, {x:-1,y:-2} ],
  '12': [ {x:0,y:0}, {x:-1,y:0}, {x:2,y:0}, {x:-1,y:2}, {x:2,y:-1} ],
  '21': [ {x:0,y:0}, {x:1,y:0}, {x:-2,y:0}, {x:1,y:-2}, {x:-2,y:1} ],
  '23': [ {x:0,y:0}, {x:2,y:0}, {x:-1,y:0}, {x:2,y:1}, {x:-1,y:-2} ],
  '32': [ {x:0,y:0}, {x:-2,y:0}, {x:1,y:0}, {x:-2,y:-1}, {x:1,y:2} ],
  '30': [ {x:0,y:0}, {x:1,y:0}, {x:-2,y:0}, {x:1,y:-2}, {x:-2,y:1} ],
  '03': [ {x:0,y:0}, {x:-1,y:0}, {x:2,y:0}, {x:-1,y:2}, {x:2,y:-1} ],
}

export function getKicks(type: PieceType, from: Rotation, to: Rotation): Point[] {
  const key = `${from}${to}` as const
  if (type === 'I') return I_KICKS[key]
  if (type === 'O') return [{x:0,y:0}]
  return JLSTZ_KICKS[key]
}