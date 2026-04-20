<template>
  <div class="image-gen-container">
    <n-card title="🎨 AI 文生图" class="image-gen-card">
      <n-form ref="formRef" :model="formData" :rules="formRules">
        <n-form-item label="提示词" path="prompt">
          <n-input
            v-model:value="formData.prompt"
            type="textarea"
            placeholder="请输入图片描述，如：一只可爱的橘猫坐在窗台上，阳光透过窗帘照在它身上"
            :rows="4"
            :disabled="loading"
          />
        </n-form-item>

        <n-form-item label="参考图片（可选）" path="referenceImage">
          <n-upload
            ref="uploadRef"
            accept=".jpg,.jpeg,.png,.webp"
            :max="1"
            :disabled="loading"
            :custom-request="customUpload"
            @change="handleUploadChange"
            @remove="handleRemove"
          >
            <n-button v-if="!previewUrl">点击上传图片</n-button>
          </n-upload>
          <div v-if="previewUrl" class="preview-container">
            <img :src="previewUrl" alt="预览" class="preview-image" />
          </div>
        </n-form-item>

        <n-form-item>
          <n-button
            type="primary"
            :loading="loading"
            :disabled="!formData.prompt || loading"
            @click="handleGenerate"
            block
          >
            {{ loading ? '生成中...' : '🎨 生成图片' }}
          </n-button>
        </n-form-item>
      </n-form>

      <n-spin :show="loading">
        <div v-if="resultImage" class="result-container">
          <n-image
            :src="resultImage"
            :preview-src="resultImage"
            object-fit="contain"
            class="result-image"
            @click="handleImageClick"
          />
          <div class="result-actions">
            <n-button @click="handleSaveToLocal" type="default">
              💾 保存到本地
            </n-button>
          </div>
        </div>
      </n-spin>
    </n-card>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useMessage } from 'naive-ui'
import { useAppStore } from '../stores/app'

const message = useMessage()
const appStore = useAppStore()

const formRef = ref(null)
const uploadRef = ref(null)
const loading = ref(false)
const previewUrl = ref('')
const resultImage = ref('')

const formData = reactive({
  prompt: '',
  referenceImage: null
})

const formRules = {
  prompt: {
    required: true,
    message: '请输入提示词',
    trigger: 'blur'
  }
}

function customUpload({ file, onFinish }) {
  const reader = new FileReader()
  reader.onload = (e) => {
    formData.referenceImage = e.target.result
    previewUrl.value = e.target.result
    onFinish()
  }
  reader.readAsDataURL(file.file)
}

function handleUploadChange(options) {
  if (options.file.status === 'error') {
    message.error('图片上传失败，请检查格式和大小')
  }
}

function handleRemove() {
  formData.referenceImage = null
  previewUrl.value = ''
}

function handleImageClick() {
  message.info('点击预览大图')
}

async function handleGenerate() {
  if (!formData.prompt) {
    message.warning('请输入提示词')
    return
  }

  try {
    await formRef.value?.validate()
  } catch (err) {
    return
  }

  loading.value = true
  resultImage.value = ''

  try {
    const formDataToSend = new FormData()
    formDataToSend.append('prompt', formData.prompt)
    if (formData.referenceImage) {
      const blob = await fetch(formData.referenceImage).then(r => r.blob())
      formDataToSend.append('image', blob, 'reference.jpg')
    }

    const response = await fetch('/api/generate/image', {
      method: 'POST',
      body: formDataToSend
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error?.message || `生成失败 (${response.status})`)
    }

    const data = await response.json()
    
    if (data.image) {
      resultImage.value = data.image
      message.success('图片生成成功！')
      appStore.addGenerationRecord({
        type: 'image',
        prompt: formData.prompt,
        result: data.image
      })
    } else {
      throw new Error('未返回图片数据')
    }
  } catch (err) {
    message.error(err.message || '生成失败，请稍后重试')
    console.error('Image generation error:', err)
  } finally {
    loading.value = false
  }
}

function handleSaveToLocal() {
  if (!resultImage.value) {
    message.warning('没有可保存的图片')
    return
  }
  
  console.log('保存图片到本地:', resultImage.value)
  message.info('保存功能待实现')
}
</script>

<style scoped>
.image-gen-container {
  padding: 16px;
  max-width: 800px;
  margin: 0 auto;
}

.image-gen-card {
  margin-bottom: 16px;
}

.preview-container {
  margin-top: 12px;
}

.preview-image {
  max-width: 200px;
  max-height: 200px;
  border-radius: 8px;
  border: 2px solid #eee;
}

.result-container {
  margin-top: 24px;
  text-align: center;
}

.result-image {
  max-width: 100%;
  max-height: 500px;
  border-radius: 12px;
  cursor: pointer;
  transition: transform 0.2s;
}

.result-image:hover {
  transform: scale(1.02);
}

.result-actions {
  margin-top: 16px;
}
</style>
