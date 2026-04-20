<template>
  <div class="frame-extract-container">
    <n-card title="🎬 视频抽帧" class="frame-extract-card">
      <n-alert v-if="!ffmpegLoaded" type="info" style="margin-bottom: 16px">
        正在加载 FFmpeg，请稍候...
      </n-alert>

      <n-form ref="formRef" :model="formData">
        <n-form-item label="上传视频">
          <n-upload
            ref="uploadRef"
            accept=".mp4,.mov,.avi"
            :max="1"
            :disabled="processing || !ffmpegLoaded"
            :custom-request="customUpload"
            @change="handleUploadChange"
            @remove="handleRemove"
          >
            <n-button v-if="!videoUrl">点击上传视频</n-button>
          </n-upload>
          <div v-if="videoUrl" class="video-preview">
            <video :src="videoUrl" controls class="preview-video" />
          </div>
        </n-form-item>

        <n-form-item label="抽帧数量">
          <div class="slider-container">
            <n-slider
              v-model:value="formData.frameCount"
              :min="3"
              :max="30"
              :step="1"
              :disabled="processing || !videoUrl"
            />
            <span class="slider-value">{{ formData.frameCount }} 张</span>
          </div>
        </n-form-item>

        <n-form-item>
          <n-button
            type="primary"
            :loading="processing"
            :disabled="!videoUrl || !ffmpegLoaded"
            @click="startExtraction"
            block
          >
            {{ processing ? '处理中...' : '🎬 开始抽帧' }}
          </n-button>
        </n-form-item>
      </n-form>

      <n-progress
        v-if="processing"
        type="line"
        :percentage="progress"
        :indicator-placement="'inside'"
      >
        {{ progressText }}
      </n-progress>

      <div v-if="extractedFrames.length > 0" class="result-section">
        <div class="result-header">
          <n-space>
            <n-button size="small" @click="toggleSelectAll">
              {{ allSelected ? '取消全选' : '全选' }}
            </n-button>
            <n-button
              type="primary"
              size="small"
              :disabled="selectedFrames.length === 0"
              @click="saveSelected"
            >
              保存选中图片 ({{ selectedFrames.length }})
            </n-button>
          </n-space>
        </div>

        <div class="frames-grid">
          <div
            v-for="(frame, index) in extractedFrames"
            :key="index"
            class="frame-item"
            :class="{ selected: selectedFrames.includes(index) }"
            @click="toggleSelect(index)"
          >
            <n-image
              :src="frame"
              object-fit="contain"
              class="frame-thumbnail"
              preview-disabled
            />
            <div class="frame-checkbox">
              <n-checkbox :checked="selectedFrames.includes(index)" />
            </div>
            <div class="frame-number">#{{ index + 1 }}</div>
          </div>
        </div>
      </div>

      <n-modal
        v-model:show="previewModalVisible"
        preset="card"
        title="图片预览"
        style="width: 90%; max-width: 800px"
      >
        <img :src="previewImage" style="width: 100%" />
      </n-modal>
    </n-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useMessage } from 'naive-ui'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile, toBlobURL } from '@ffmpeg/util'

const message = useMessage()

const ffmpegLoaded = ref(false)
const processing = ref(false)
const progress = ref(0)
const progressText = ref('')

const videoUrl = ref('')
const videoFile = ref(null)
const extractedFrames = ref([])
const selectedFrames = ref([])
const previewModalVisible = ref(false)
const previewImage = ref('')

const formData = reactive({
  frameCount: 9
})

let ffmpeg = null
let videoDuration = 0

const allSelected = computed(() => {
  return selectedFrames.value.length === extractedFrames.value.length
})

onMounted(async () => {
  await loadFFmpeg()
})

async function loadFFmpeg() {
  try {
    progressText.value = '加载 FFmpeg 核心...'
    ffmpeg = new FFmpeg()
    
    ffmpeg.on('progress', ({ progress: p }) => {
      progress.value = Math.round(p * 100)
    })

    ffmpeg.on('log', ({ message: msg }) => {
      console.log('[FFmpeg]', msg)
    })

    const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm'
    
    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm')
    })

    ffmpegLoaded.value = true
    progressText.value = ''
    message.success('FFmpeg 加载完成')
  } catch (err) {
    console.error('FFmpeg load error:', err)
    message.error('FFmpeg 加载失败: ' + err.message)
  }
}

function customUpload({ file, onFinish }) {
  const reader = new FileReader()
  reader.onload = async (e) => {
    videoUrl.value = e.target.result
    videoFile.value = file.file
    
    const video = document.createElement('video')
    video.src = e.target.result
    video.onloadedmetadata = () => {
      videoDuration = video.duration
      video.remove()
      onFinish()
    }
    video.onerror = () => {
      message.error('视频加载失败')
      onFinish()
    }
  }
  reader.readAsDataURL(file.file)
}

function handleUploadChange(options) {
  if (options.file.status === 'error') {
    message.error('视频上传失败')
  }
}

function handleRemove() {
  videoUrl.value = ''
  videoFile.value = null
  extractedFrames.value = []
  selectedFrames.value = []
}

function toggleSelect(index) {
  const idx = selectedFrames.value.indexOf(index)
  if (idx === -1) {
    selectedFrames.value.push(index)
  } else {
    selectedFrames.value.splice(idx, 1)
  }
}

function toggleSelectAll() {
  if (allSelected.value) {
    selectedFrames.value = []
  } else {
    selectedFrames.value = extractedFrames.value.map((_, i) => i)
  }
}

async function startExtraction() {
  if (!videoFile.value || !ffmpegLoaded.value) {
    message.warning('请先上传视频并等待 FFmpeg 加载完成')
    return
  }

  processing.value = true
  progress.value = 0
  extractedFrames.value = []
  selectedFrames.value = []

  try {
    const inputName = 'input.mp4'
    await ffmpeg.writeFile(inputName, await fetchFile(videoFile.value))

    progressText.value = '开始抽帧...'

    const frameCount = formData.frameCount
    const interval = videoDuration / (frameCount + 1)
    const outputFrames = []

    for (let i = 1; i <= frameCount; i++) {
      const timestamp = interval * i
      const outputName = `frame_${i}.jpg`

      const timestampStr = formatTime(timestamp)
      
      await ffmpeg.exec([
        '-ss', timestampStr,
        '-i', inputName,
        '-vframes', '1',
        '-q:v', '2',
        '-vf', 'scale=1280:-1',
        outputName
      ])

      const data = await ffmpeg.readFile(outputName)
      const blob = new Blob([data.buffer], { type: 'image/jpeg' })
      const url = URL.createObjectURL(blob)
      outputFrames.push(url)

      progress.value = Math.round((i / frameCount) * 100)
      progressText.value = `已提取 ${i}/${frameCount} 帧`
    }

    extractedFrames.value = outputFrames
    
    await ffmpeg.deleteFile(inputName)
    for (let i = 1; i <= frameCount; i++) {
      await ffmpeg.deleteFile(`frame_${i}.jpg`)
    }

    message.success(`成功提取 ${frameCount} 帧`)
  } catch (err) {
    console.error('Extraction error:', err)
    message.error('抽帧失败: ' + err.message)
  } finally {
    processing.value = false
    progress.value = 0
    progressText.value = ''
  }
}

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`
}

function saveSelected() {
  if (selectedFrames.value.length === 0) {
    message.warning('请先选择要保存的图片')
    return
  }

  console.log('保存选中的图片:', selectedFrames.value)
  message.info(`保存 ${selectedFrames.value.length} 张图片（待实现）`)
}
</script>

<style scoped>
.frame-extract-container {
  padding: 16px;
  max-width: 900px;
  margin: 0 auto;
}

.frame-extract-card {
  margin-bottom: 16px;
}

.video-preview {
  margin-top: 12px;
}

.preview-video {
  max-width: 100%;
  max-height: 300px;
  border-radius: 8px;
}

.slider-container {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.slider-container .n-slider {
  flex: 1;
}

.slider-value {
  min-width: 60px;
  text-align: right;
  font-weight: bold;
}

.result-section {
  margin-top: 24px;
}

.result-header {
  margin-bottom: 16px;
}

.frames-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.frame-item {
  position: relative;
  cursor: pointer;
  border: 3px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.2s;
  background: #f5f5f5;
}

.frame-item:hover {
  border-color: #2080f0;
}

.frame-item.selected {
  border-color: #18a058;
}

.frame-thumbnail {
  width: 100%;
  height: 120px;
  object-fit: cover;
}

.frame-checkbox {
  position: absolute;
  top: 8px;
  left: 8px;
}

.frame-number {
  position: absolute;
  bottom: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: white;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}
</style>
