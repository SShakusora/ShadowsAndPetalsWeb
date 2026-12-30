<script setup lang="ts">
import McButton from '../../minecraft/components/McButton.vue'
import McPanel from '../../minecraft/components/McPanel.vue'
import {CORE_MOD_GITHUB_URL, PAGE_HASH} from '../routes'
import {MOD_ASSETS} from '../theme'

withDefaults(defineProps<{
  scale?: number
}>(), {
  scale: 3,
})
</script>

<template>
  <section class="home-landing" aria-labelledby="home-core-title">
    <McPanel variant="inventory" :scale="scale" class="home-card">
      <div class="home-card__header">
        <div class="home-card__icon-well">
          <img
              class="home-card__logo"
              :src="MOD_ASSETS.logo"
              alt="织影落花 徽标"
              width="56"
              height="56"
              fetchpriority="high"
              decoding="async"
          >
        </div>
        <div class="home-card__heading">
          <h2 id="home-core-title" class="home-card__title">织影落花 · 本体</h2>
          <p class="home-card__subtitle" lang="en">Shadows and Petals</p>
        </div>
      </div>

      <div class="home-card__divider" aria-hidden="true"/>

      <p class="home-card__desc">
        东方庭院与四季风物主题 Minecraft 模组。
      </p>

      <div class="home-card__actions">
        <McButton variant="primary" :href="PAGE_HASH.wiki" class="home-card__btn">
          <svg class="home-card__btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 2.5h5a1 1 0 0 1 1 1v10H3a1 1 0 0 1-1-1v-10ZM14 2.5H9a1 1 0 0 0-1 1v10h5a1 1 0 0 0 1-1v-10Z"
                  stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
            <path d="M4.2 6h2M4.2 8.5h2M9.8 6h2M9.8 8.5h2" stroke="currentColor" stroke-width="1.3"
                  stroke-linecap="square"/>
          </svg>
          <span>Wiki</span>
        </McButton>

        <McButton
            variant="stone"
            :href="CORE_MOD_GITHUB_URL"
            target="_blank"
            class="home-card__btn"
        >
          <svg class="home-card__btn-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.65 7.65 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
          </svg>
          <span>GitHub 仓库</span>
        </McButton>
      </div>
    </McPanel>
  </section>
</template>

<style scoped>
.home-landing {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding: 44px 20px 44px;
}

.home-card {
  width: min(600px, 100%);
  padding: 24px 28px;
  filter: drop-shadow(0 12px 24px var(--theme-shadow, rgba(74, 44, 52, 0.18)));
}

.home-card__header {
  display: flex;
  align-items: center;
  gap: 18px;
}

.home-card__icon-well {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  background: var(--mc-inset-bg, #8b8b8b);
  box-shadow: inset 2px 2px 0 var(--mc-inset-shadow, #373737),
  inset -2px -2px 0 var(--mc-inset-hi, #fff);
}

.home-card__logo {
  display: block;
  width: 56px;
  height: 56px;
  image-rendering: pixelated;
}

.home-card__heading {
  min-width: 0;
}

.home-card__title {
  margin: 0;
  font-size: clamp(22px, 3.2vw, 28px);
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.06em;
  color: var(--mc-panel-title, #2b2b2b);
  text-shadow: 1px 1px 0 var(--mc-panel-title-shadow, rgba(255, 255, 255, 0.72));
}

.home-card__subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--mc-panel-sub, #5a5a5a);
}

.home-card__divider {
  margin: 18px 0;
  border-top: 2px solid var(--mc-panel-divider-top, #8b8b8b);
  border-bottom: 2px solid var(--mc-panel-divider-bottom, #fff);
}

.home-card__desc {
  margin: 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--mc-panel-ink, #3f3f3f);
}

.home-card__actions {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.home-card__btn {
  min-height: 40px;
  padding: 8px 20px;
  font-size: 14px;
}

.home-card__btn-icon {
  width: 16px;
  height: 16px;
  flex: none;
}

@media (max-width: 600px) {
  .home-landing {
    padding: 32px 14px 32px;
  }

  .home-card {
    padding: 20px 18px;
  }

  .home-card__header {
    gap: 14px;
  }

  .home-card__logo {
    width: 48px;
    height: 48px;
  }

  .home-card__desc {
    font-size: 14px;
  }
}

@media (max-width: 460px) {
  .home-card__actions {
    flex-direction: column;
  }

  .home-card__btn {
    width: 100%;
  }
}
</style>
