<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';

let touchStartX = 0;
let touchStartY = 0;

function handleTouchStart(event: TouchEvent) {
  const touch = event.touches[0];

  if (!touch) {
    return;
  }

  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
}

function handleTouchMove(event: TouchEvent) {
  const touch = event.touches[0];

  if (!touch) {
    return;
  }

  const deltaX = touch.clientX - touchStartX;
  const deltaY = touch.clientY - touchStartY;

  if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 8) {
    event.preventDefault();
  }
}

onMounted(() => {
  document.addEventListener('touchstart', handleTouchStart, { passive: true });
  document.addEventListener('touchmove', handleTouchMove, { passive: false });
});

onBeforeUnmount(() => {
  document.removeEventListener('touchstart', handleTouchStart);
  document.removeEventListener('touchmove', handleTouchMove);
});
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <RouterLink class="brand" to="/scan">Taiwan Invoice Scanner</RouterLink>
      <nav class="nav-tabs" aria-label="主要導覽">
        <RouterLink to="/scan">Scan</RouterLink>
        <RouterLink to="/dashboard">Dashboard</RouterLink>
      </nav>
    </header>

    <main class="page">
      <RouterView />
    </main>
  </div>
</template>
