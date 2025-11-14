<template>
  <div class="container">
    <div ref="stageRef" class="stage" />
    <div class="panel">
      <div class="stats">
        <div>分数：{{ score }}</div>
        <div>等级：{{ level }}</div>
        <div>行数：{{ lines }}</div>
        <div>状态：{{ stateLabel }}</div>
      </div>
      <div class="stats">
        <div>保留：{{ holdText }}</div>
        <div>下一个：{{ nextText }}</div>
      </div>
      <div class="help">
        <div>← → 移动，↓ 软降，空格 速降</div>
        <div>Z/X 旋转，C 保留，P 暂停/开始</div>
      </div>
      <button class="btn" @click="start">开始/重新开始</button>
      <button class="btn" @click="togglePause">暂停/继续</button>
      <div class="preview">
        <div class="label">下一个方块</div>
        <div ref="nextStageRef" class="nextStage" />
      </div>
    </div>
  </div>
  
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, computed } from 'vue'
import { Application, Graphics, Text } from 'pixi.js'
import { TetrisEngine, shapeCellsOf } from '../game/tetris'
import { COLS, ROWS } from '../game/types'

const stageRef = ref<HTMLDivElement | null>(null)
let app: Application | null = null
let engine: TetrisEngine | null = null
let boardG: Graphics | null = null
let pieceG: Graphics | null = null
let ghostG: Graphics | null = null
let overG: Graphics | null = null
let nextApp: Application | null = null
let nextG: Graphics | null = null
const nextStageRef = ref<HTMLDivElement | null>(null)
let confettiG: Graphics | null = null
type Confetti = { x:number; y:number; vx:number; vy:number; size:number; color:number; life:number; maxLife:number }
let confetti: Confetti[] = []
let scoreText: Text | null = null
let prevState: 'ready'|'running'|'paused'|'over' = 'ready'

const cell = 28
const pad = 10
const colors: Record<number, number> = {
  0: 0x111111,
  1: 0x00c7ff,
  2: 0xf7d23e,
  3: 0xb15cff,
  4: 0x37d96b,
  5: 0xff3e58,
  6: 0x2a7fff,
  7: 0xff9f1c,
}

const score = ref(0)
const level = ref(1)
const lines = ref(0)
const state = ref<'ready'|'running'|'paused'|'over'>('ready')
const stateLabel = computed(() => state.value === 'ready' ? '准备' : state.value === 'running' ? '进行中' : state.value === 'paused' ? '暂停' : '结束')
const holdText = ref('-')
const nextText = ref('-')
let softDown = false
let softAcc = 0
const softDropMs = 16

function drawBoard() {
  if (!boardG || !engine) return
  boardG.clear()
  boardG.beginFill(0x222222)
  boardG.drawRoundedRect(0,0, COLS*cell + pad*2, ROWS*cell + pad*2, 8)
  boardG.endFill()
  for (let y=0;y<ROWS;y++){
    for (let x=0;x<COLS;x++){
      const v = engine.board[y][x]
      const px = pad + x*cell
      const py = pad + y*cell
      boardG.beginFill(v===0?0x202020:colors[v])
      boardG.drawRoundedRect(px,py, cell-2, cell-2, 6)
      boardG.endFill()
    }
  }
}

function drawPiece() {
  if (!pieceG || !engine || !engine.current) return
  pieceG.clear()
  const p = engine.current
  const cells = engine['shapeCells'](p)
  const v = colors[(['I','O','T','S','Z','J','L'].indexOf(p.type)+1)]
  pieceG.beginFill(v)
  for (const c of cells) {
    if (c.y < 0) continue
    const px = pad + c.x*cell
    const py = pad + c.y*cell
    pieceG.drawRoundedRect(px,py, cell-2, cell-2, 6)
  }
  pieceG.endFill()
}

function drawGhost() {
  if (!ghostG || !engine || !engine.current) return
  ghostG.clear()
  const y = engine.ghostY()
  const p = { ...engine.current, y }
  const cells = engine['shapeCells'](p)
  ghostG.lineStyle({ width: 2, color: 0xffffff, alpha: 0.25 })
  for (const c of cells) {
    if (c.y < 0) continue
    const px = pad + c.x*cell
    const py = pad + c.y*cell
    ghostG.drawRoundedRect(px,py, cell-2, cell-2, 6)
  }
}

function drawOverOverlay(time: number) {
  if (!overG || !engine) return
  overG.clear()
  if (engine.state !== 'over') return
  const pulse = (Math.sin(time/200) * 0.5 + 0.5) * 0.6
  overG.beginFill(0xff3e58, 0.25 + pulse * 0.4)
  overG.drawRoundedRect(0,0, COLS*cell + pad*2, ROWS*cell + pad*2, 8)
  overG.endFill()
}

function spawnConfetti() {
  if (!confettiG) return
  confetti = []
  const w = COLS*cell + pad*2
  const count = 160
  for (let i=0;i<count;i++){
    const x = Math.random()*w
    const size = 3 + Math.random()*4
    const color = colors[1 + Math.floor(Math.random()*7)]
    const vx = (Math.random()*2 - 1) * 0.15
    const vy = Math.random()*0.1 + 0.05
    const maxLife = 2500 + Math.random()*1500
    confetti.push({ x, y: pad, vx, vy, size, color, life: 0, maxLife })
  }
}

function clearConfetti() { confetti = []; confettiG?.clear() }

function updateConfetti(dt: number) {
  if (!confettiG || confetti.length===0) return
  const w = COLS*cell + pad*2
  const h = ROWS*cell + pad*2
  confettiG.clear()
  for (const p of confetti) {
    p.life += dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 0.00025 * dt
    if (p.x < 0) p.x += w
    if (p.x > w) p.x -= w
    const alpha = Math.max(0, 1 - p.life / p.maxLife)
    confettiG.beginFill(p.color, alpha)
    confettiG.drawRoundedRect(p.x, p.y, p.size, p.size, 2)
    confettiG.endFill()
  }
  confetti = confetti.filter(p => p.life < p.maxLife && p.y < h + 30)
}

function showScore() {
  if (!scoreText || !engine) return
  scoreText.text = `游戏结束\n分数：${engine.score}`
  scoreText.visible = true
}

function hideScore() { if (scoreText) scoreText.visible = false }

function updateScorePosition() {
  if (!scoreText) return
  if (!scoreText.visible) return
  const w = COLS*cell + pad*2
  const h = ROWS*cell + pad*2
  const hasAnchor = (scoreText as any).anchor && (scoreText as any).anchor.set
  if (hasAnchor) {
    ;(scoreText as any).anchor.set(0.5)
    scoreText.position.set(w/2, h/2)
  } else {
    const b = scoreText.getBounds()
    scoreText.position.set(w/2 - b.width/2, h/2 - b.height/2)
  }
  const s = 1 + 0.05 * Math.sin(Date.now()/200)
  scoreText.scale.set(s, s)
}
function drawNext() {
  if (!nextG || !engine) return
  nextG.clear()
  const type = engine.queue[0]
  if (!type) return
  const cells = shapeCellsOf(type, 0)
  const size = 22
  const w = 160, h = 120
  const minX = Math.min(...cells.map(c=>c.x))
  const maxX = Math.max(...cells.map(c=>c.x))
  const minY = Math.min(...cells.map(c=>c.y))
  const maxY = Math.max(...cells.map(c=>c.y))
  const pieceW = (maxX - minX + 1) * size
  const pieceH = (maxY - minY + 1) * size
  const offsetX = (w - pieceW)/2
  const offsetY = (h - pieceH)/2
  const color = colors[(['I','O','T','S','Z','J','L'].indexOf(type)+1)]
  nextG.beginFill(0x1a1a1a)
  nextG.drawRoundedRect(0,0,w,h,8)
  nextG.endFill()
  nextG.beginFill(color)
  for (const c of cells) {
    const px = offsetX + (c.x - minX) * size
    const py = offsetY + (c.y - minY) * size
    nextG.drawRoundedRect(px,py, size-2, size-2, 6)
  }
  nextG.endFill()
}

function updateStats() {
  if (!engine) return
  score.value = engine.score
  level.value = engine.level
  lines.value = engine.lines
  state.value = engine.state
  holdText.value = engine.holdPiece ?? '-'
  nextText.value = engine.queue.slice(0,5).join(' ')
}

function start() { engine?.reset(); engine?.start() }
function togglePause() { if (!engine) return; if (engine.state==='running') engine.state='paused'; else if (engine.state==='paused') engine.state='running'; else if (engine.state==='ready' || engine.state==='over') { start() } }

function handleKey(e: KeyboardEvent) {
  if (!engine) return
  if (engine.state === 'paused') {
    if (e.code === 'KeyP') engine.state = 'running'
    return
  }
  if (engine.state === 'ready' || engine.state === 'over') {
    if (e.code === 'Space' || e.code === 'KeyP') { start() }
    return
  }
  if (e.code === 'ArrowLeft') engine.move(-1,0)
  else if (e.code === 'ArrowRight') engine.move(1,0)
  else if (e.code === 'ArrowDown') { softDown = true }
  else if (e.code === 'KeyZ') engine.rotate(-1)
  else if (e.code === 'KeyX' || e.code === 'ArrowUp') engine.rotate(1)
  else if (e.code === 'Space') engine.hardDrop()
  else if (e.code === 'KeyC') engine.hold()
  else if (e.code === 'KeyP') togglePause()
}

function handleKeyUp(e: KeyboardEvent) {
  if (e.code === 'ArrowDown') softDown = false
}

onMounted(async () => {
  if (!stageRef.value) return
  app = new Application()
  await app.init({ width: COLS*cell + pad*2, height: ROWS*cell + pad*2, background: 0x111111, antialias: true })
  stageRef.value.appendChild(app.canvas as HTMLCanvasElement)
  boardG = new Graphics()
  pieceG = new Graphics()
  ghostG = new Graphics()
  overG = new Graphics()
  confettiG = new Graphics()
  app.stage.addChild(boardG)
  app.stage.addChild(ghostG)
  app.stage.addChild(pieceG)
  app.stage.addChild(overG)
  app.stage.addChild(confettiG)
  scoreText = new Text({ text: '', style: { fill: 0xffffff, fontSize: 32, align: 'center' } })
  app.stage.addChild(scoreText)
  scoreText.visible = false
  ;(scoreText as any).anchor?.set?.(0.5)
  engine = new TetrisEngine()
  updateStats()
  let acc = 0
  app.ticker.add((delta) => {
    if (!engine) return
    if (engine.state !== prevState) {
      if (engine.state === 'over') { spawnConfetti(); showScore() }
      else { clearConfetti(); hideScore() }
      prevState = engine.state
    }
    acc += app!.ticker.deltaMS
    if (engine.state==='running' && acc >= engine.gravityMs) { engine.tick(); acc = 0 }
    if (engine.state==='running' && softDown) {
      softAcc += app!.ticker.deltaMS
      while (softAcc >= softDropMs) { engine.softDrop(); softAcc -= softDropMs }
    } else {
      softAcc = 0
    }
    drawBoard()
    drawGhost()
    drawPiece()
    drawOverOverlay(app!.ticker.lastTime)
    updateConfetti(app!.ticker.deltaMS)
    updateScorePosition()
    updateStats()
    drawNext()
  })
  window.addEventListener('keydown', handleKey)
  window.addEventListener('keyup', handleKeyUp)
  nextApp = new Application()
  await nextApp.init({ width: 160, height: 120, background: 0x111111, antialias: true })
  nextG = new Graphics()
  nextApp.stage.addChild(nextG)
  if (nextStageRef.value) nextStageRef.value.appendChild(nextApp.canvas as HTMLCanvasElement)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKey)
  window.removeEventListener('keyup', handleKeyUp)
  app?.destroy(true)
  app = null
  engine = null
  nextApp?.destroy(true)
  nextApp = null
  nextG = null
})
</script>

<style scoped>
.container { display: flex; gap: 16px; align-items: flex-start; }
.stage { border: 1px solid #333; border-radius: 8px; overflow: hidden; }
.panel { display: flex; flex-direction: column; gap: 8px; font-size: 14px; min-width: 220px; }
.stats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.help { color: #9aa0a6; }
.btn { padding: 8px 12px; border: 1px solid #444; background: #1c1c1c; color: #fff; border-radius: 6px; cursor: pointer; }
.btn:hover { background: #2a2a2a; }
.preview { display: flex; flex-direction: column; gap: 6px; }
.nextStage { border: 1px solid #333; border-radius: 8px; width: 160px; height: 120px; overflow: hidden; }
.label { color: #9aa0a6; }
</style>