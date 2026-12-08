import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { VueQueryPlugin } from '@tanstack/vue-query';
import VIntersection from '@/directives/VIntersection';
import VTitle from '@/directives/VTitle';
import App from '@/App.vue';
import router from '@/router';
import mitt from 'mitt';
import '@/plugins/index';
import { registerPwa } from '@/pwa';
import type { EventsEmitter } from './types';

interface GlobalEvents extends Record<EventsEmitter, any> {}

const emitter = mitt<GlobalEvents>();
const app = createApp(App);
app.directive('intersection', VIntersection);
app.directive('title', VTitle);
app.use(createPinia());
app.use(VueQueryPlugin);
app.use(router);

app.provide('emitter', emitter);
app.mount('#app');
registerPwa();
