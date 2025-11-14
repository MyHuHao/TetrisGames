import { COLS, ROWS, TYPES } from './types'
import type { Board, Cell, GameState, Piece, PieceType, Rotation } from './types'
import { getKicks } from './srs'

const SHAPES: Record<PieceType, number[][][]> = {
  I: [
    [[0,1],[1,1],[2,1],[3,1]],
    [[2,0],[2,1],[2,2],[2,3]],
    [[0,2],[1,2],[2,2],[3,2]],
    [[1,0],[1,1],[1,2],[1,3]],
  ],
  O: [
    [[1,1],[2,1],[1,2],[2,2]],
    [[1,1],[2,1],[1,2],[2,2]],
    [[1,1],[2,1],[1,2],[2,2]],
    [[1,1],[2,1],[1,2],[2,2]],
  ],
  T: [
    [[1,0],[0,1],[1,1],[2,1]],
    [[1,0],[1,1],[2,1],[1,2]],
    [[0,1],[1,1],[2,1],[1,2]],
    [[1,0],[0,1],[1,1],[1,2]],
  ],
  S: [
    [[1,0],[2,0],[0,1],[1,1]],
    [[1,0],[1,1],[2,1],[2,2]],
    [[1,1],[2,1],[0,2],[1,2]],
    [[0,0],[0,1],[1,1],[1,2]],
  ],
  Z: [
    [[0,0],[1,0],[1,1],[2,1]],
    [[2,0],[1,1],[2,1],[1,2]],
    [[0,1],[1,1],[1,2],[2,2]],
    [[1,0],[0,1],[1,1],[0,2]],
  ],
  J: [
    [[0,0],[0,1],[1,1],[2,1]],
    [[1,0],[2,0],[1,1],[1,2]],
    [[0,1],[1,1],[2,1],[2,2]],
    [[1,0],[1,1],[0,2],[1,2]],
  ],
  L: [
    [[2,0],[0,1],[1,1],[2,1]],
    [[1,0],[1,1],[1,2],[2,2]],
    [[0,1],[1,1],[2,1],[0,2]],
    [[0,0],[1,0],[1,1],[1,2]],
  ],
}

function emptyBoard(): Board { return Array.from({length: ROWS}, () => Array.from({length: COLS}, () => 0 as Cell)) }

function bag(): PieceType[] { const a = [...TYPES]; for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a }

function pieceId(t: PieceType): Cell { return (['I','O','T','S','Z','J','L'].indexOf(t)+1) as Cell }

export class TetrisEngine {
  board: Board
  state: GameState
  score: number
  level: number
  lines: number
  current: Piece | null
  holdPiece: PieceType | null
  canHold: boolean
  queue: PieceType[]
  gravityMs: number

  constructor() {
    this.board = emptyBoard()
    this.state = 'ready'
    this.score = 0
    this.level = 1
    this.lines = 0
    this.current = null
    this.holdPiece = null
    this.canHold = true
    this.queue = bag().concat(bag())
    this.gravityMs = this.gravityForLevel(this.level)
  }

  start() {
    if (this.state === 'over') this.reset()
    this.state = 'running'
    if (!this.current) this.spawn()
  }

  reset() {
    this.board = emptyBoard()
    this.state = 'ready'
    this.score = 0
    this.level = 1
    this.lines = 0
    this.current = null
    this.holdPiece = null
    this.canHold = true
    this.queue = bag().concat(bag())
    this.gravityMs = this.gravityForLevel(this.level)
  }

  gravityForLevel(l: number) { const map = [1000, 800, 650, 500, 400, 300, 220, 160, 120, 90, 70, 55, 45, 35, 28]; return map[Math.min(l-1, map.length-1)] }

  spawn() {
    if (this.queue.length < 7) this.queue = this.queue.concat(bag())
    const type = this.queue.shift() as PieceType
    const rotation: Rotation = 0
    const x = type === 'I' ? 3 : 3
    const y = -2
    this.current = { type, rotation, x, y }
    if (!this.valid(this.current)) { this.state = 'over'; this.current = null }
    this.canHold = true
  }

  shapeCells(p: Piece): Point[] { return SHAPES[p.type][p.rotation].map(([dx,dy]) => ({ x: p.x + dx, y: p.y + dy })) }

  valid(p: Piece): boolean {
    const cells = this.shapeCells(p)
    for (const c of cells) {
      if (c.y < 0) continue
      if (c.x < 0 || c.x >= COLS || c.y >= ROWS) return false
      if (this.board[c.y][c.x] !== 0) return false
    }
    return true
  }

  move(dx: number, dy: number): boolean {
    if (!this.current || this.state !== 'running') return false
    const next = { ...this.current, x: this.current.x + dx, y: this.current.y + dy }
    if (this.valid(next)) { this.current = next; return true }
    return false
  }

  rotate(dir: 1 | -1): boolean {
    if (!this.current || this.state !== 'running') return false
    const from = this.current.rotation
    const to = (((from + (dir===1?1:3)) % 4) as Rotation)
    const kicks = getKicks(this.current.type, from, to)
    for (const k of kicks) {
      const next = { ...this.current, rotation: to, x: this.current.x + k.x, y: this.current.y + k.y }
      if (this.valid(next)) { this.current = next; return true }
    }
    return false
  }

  tick(): boolean {
    if (!this.current || this.state !== 'running') return false
    if (this.move(0,1)) return true
    this.lock()
    this.clearLines()
    this.updateLevel()
    this.spawn()
    return true
  }

  hardDrop(): number {
    if (!this.current || this.state !== 'running') return 0
    let dist = 0
    while (this.move(0,1)) dist++
    this.score += dist * 2
    this.lock()
    this.clearLines()
    this.updateLevel()
    this.spawn()
    return dist
  }

  softDrop(): boolean { if (this.move(0,1)) { this.score += 1; return true } return false }

  hold(): boolean {
    if (!this.current || !this.canHold) return false
    const curType = this.current.type
    if (this.holdPiece) {
      const swapType = this.holdPiece
      this.holdPiece = curType
      this.current = { type: swapType, rotation: 0 as Rotation, x: 3, y: -2 }
      if (!this.valid(this.current)) { this.state = 'over'; this.current = null }
    } else {
      this.holdPiece = curType
      this.spawn()
    }
    this.canHold = false
    return true
  }

  lock() {
    if (!this.current) return
    const cells = this.shapeCells(this.current)
    for (const c of cells) {
      if (c.y < 0) { this.state = 'over'; continue }
      this.board[c.y][c.x] = pieceId(this.current.type)
    }
    this.current = null
  }

  clearLines() {
    let cleared = 0
    for (let y=ROWS-1; y>=0; y--) {
      if (this.board[y].every(v => v !== 0)) {
        this.board.splice(y,1)
        this.board.unshift(Array.from({length: COLS}, () => 0 as Cell))
        cleared++
        y++
      }
    }
    const base = cleared === 1 ? 100 : cleared === 2 ? 300 : cleared === 3 ? 500 : cleared >= 4 ? 800 : 0
    this.score += base * this.level
    this.lines += cleared
  }

  updateLevel() {
    const newLevel = 1 + Math.floor(this.lines / 10)
    if (newLevel !== this.level) {
      this.level = newLevel
      this.gravityMs = this.gravityForLevel(this.level)
    }
  }

  ghostY(): number {
    if (!this.current) return 0
    let y = this.current.y
    while (true) {
      const next = { ...this.current, y: y + 1 }
      if (this.valid(next)) y++
      else break
    }
    return y
  }
}

type Point = { x:number; y:number }
export function shapeCellsOf(type: PieceType, rotation: Rotation): Point[] { return SHAPES[type][rotation].map(([dx,dy]) => ({ x: dx, y: dy })) }