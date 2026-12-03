<template>
  <section id="top" class="hero">
    <h1 class="hero__title">织影落花</h1>
  </section>
</template>

<style scoped>
.hero {
  max-width: 1320px;
  margin: 0 auto;
  padding: 46px 20px 8px;
  text-align: center;
}

.hero__title {
  margin: 0;
  font-size: clamp(36px, 5vw, 54px);
  line-height: 1.2;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: var(--theme-heading, #4a2c34);
  text-shadow: 0 2px 0 rgba(255, 255, 255, 0.72);
}

@media (max-width: 600px) {
  .hero {
    padding: 34px 14px 4px;
  }
}
</style>
