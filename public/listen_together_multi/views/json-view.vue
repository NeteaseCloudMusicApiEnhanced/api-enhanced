<template>
      <div class="lt-json-view">
        <div ref="host" class="lt-json-view__host"></div>
        <pre v-if="failed" class="lt-json-view__fallback">{{
          pretty
        }}</pre>
      </div>
</template>
