<template>
  <div class="app">
    <h1 class="title">俄罗斯方块</h1>
    <TetrisGame />
  </div>
  
</template>

<script setup lang="ts">
import TetrisGame from './components/TetrisGame.vue'
</script>

<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
html, body, #app { height: 100%; margin: 0; }
.app { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 16px; }
.title { font-family: system-ui, -apple-system, Segoe UI, Roboto, 'Helvetica Neue', Arial; font-weight: 600; margin: 8px 0; }
</style>