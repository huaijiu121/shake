import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('../views/Home.vue')
  },
  {
    path: '/image-gen',
    name: 'ImageGen',
    component: () => import('../views/ImageGen.vue')
  },
  {
    path: '/frame-extract',
    name: 'FrameExtract',
    component: () => import('../views/FrameExtract.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
