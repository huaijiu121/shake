import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAppStore = defineStore('app', () => {
  const userSettings = ref({
    apiKey: '',
    platform: 'deepseek',
    model: 'deepseek-chat',
    baseUrl: '',
    soundEnabled: true,
    musicEnabled: false
  })

  const generationHistory = ref([])

  function updateSettings(newSettings) {
    userSettings.value = { ...userSettings.value, ...newSettings }
  }

  function addGenerationRecord(record) {
    generationHistory.value.unshift({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      ...record
    })
  }

  function clearHistory() {
    generationHistory.value = []
  }

  return {
    userSettings,
    generationHistory,
    updateSettings,
    addGenerationRecord,
    clearHistory
  }
})
