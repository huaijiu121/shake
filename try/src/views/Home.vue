<template>
  <div class="home-container">
    <h1>欢迎使用</h1>
    <n-space vertical>
      <n-button type="primary" @click="$router.push('/')">
        玄学午餐生成器
      </n-button>
      <n-button type="info" @click="$router.push('/image-gen')">
        AI 文生图
      </n-button>
    </n-space>
  </div>
</template>

<script setup>
</script>

<style scoped>
.home-container {
  padding: 24px;
  text-align: center;
}
</style>
