<template>
      <div class="lt-overlay" @click.self="settingsOpen = false">
        <div class="lt-modal" role="dialog" aria-modal="true" aria-label="设置">
          <div class="lt-modal__head">
            <div class="lt-modal__title">设置</div>
            <button
              class="lt-close"
              aria-label="关闭"
              @click="settingsOpen = false"
            >
              <i class="lt-icon fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lt-modal__body">
            <div class="lt-field">
              <span class="lt-field__label">外观</span>
              <div class="lt-tabs">
                <button
                  class="lt-tab"
                  :class="{ 'is-active': theme === 'auto' }"
                  @click="setTheme('auto')"
                >
                  跟随系统
                </button>
                <button
                  class="lt-tab"
                  :class="{ 'is-active': theme === 'dark' }"
                  @click="setTheme('dark')"
                >
                  深色
                </button>
                <button
                  class="lt-tab"
                  :class="{ 'is-active': theme === 'light' }"
                  @click="setTheme('light')"
                >
                  浅色
                </button>
              </div>
            </div>

            <div class="lt-field">
              <span class="lt-field__label">默认音质</span>
              <select
                class="lt-select"
                v-model="audioLevel"
                @change="onLevelChange"
              >
                <option v-for="l in audioLevels" :key="l.key" :value="l.key">
                  {{ l.label }}
                </option>
              </select>
              <span class="lt-field__hint"
                >不可用时自动降级，并显示实际音质</span
              >
            </div>

            <div class="lt-field">
              <span class="lt-field__label">诊断</span>
              <div class="lt-roominfo__actions">
                <button
                  class="lt-btn lt-btn--sm"
                  @click="settingsOpen = false; debugOpen = true"
                >
                  打开调试面板
                </button>
                <button class="lt-btn lt-btn--sm" @click="exportDiagnostics">
                  <i
                    class="lt-icon lt-icon--sm fa-solid fa-download"
                    aria-hidden="true"
                  ></i
                  >导出诊断 JSON
                </button>
              </div>
            </div>

            <div class="lt-divider"></div>
            <p class="lt-hint">
              数据来自 api-enhanced
              的多人一起听接口。界面为纯静态页面，不需要构建。
            </p>
          </div>
        </div>
      </div>
</template>
