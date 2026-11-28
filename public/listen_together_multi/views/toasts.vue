<template>
      <div class="lt-toast-host" aria-live="polite">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="lt-toast"
          :class="'is-' + toast.type"
        >
          <span class="lt-toast__dot"></span>
          <span class="lt-toast__text">{{ toast.text }}</span>
        </div>
      </div>
</template>
