import { createRouter, createWebHistory } from 'vue-router';
import DashboardView from './views/DashboardView.vue';
import ScanView from './views/ScanView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/scan'
    },
    {
      path: '/scan',
      component: ScanView
    },
    {
      path: '/dashboard',
      component: DashboardView
    }
  ]
});

export default router;
