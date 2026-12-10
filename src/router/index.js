import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import SetView from '../views/SetView.vue'
import VaultView from '../views/VaultView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/set/:id', name: 'set-details', component: SetView },
    { path: '/vault', name: 'vault', component: VaultView },
  ],
})

export default router
