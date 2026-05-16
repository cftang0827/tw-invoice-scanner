<script setup lang="ts">
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { createInvoice } from '../storage/invoices';
import type { QrSide } from '../types';
import { parseInvoiceNo } from '../utils/invoiceParser';

const readerId = 'invoice-qr-reader';
const maxDebugLogs = 80;
const invoiceNoRegex = /^[A-Z]{2}[0-9]{8}$/;

interface ScanEntry {
  rawText: string;
  invoiceNo: string | null;
  qrSide: QrSide;
  seenCount: number;
  lastSeenAt: string;
}

const rawText = ref('');
const invoiceNo = ref<string | null>(null);
const qrSide = ref<QrSide>('unknown');
const notes = ref('');
const statusMessage = ref('');
const errorMessage = ref('');
const isScanning = ref(false);
const isSaving = ref(false);
const scanner = ref<Html5Qrcode | null>(null);
const debugLogs = ref<string[]>([]);
const showDebugLogs = ref(false);
const lastScanErrorAt = ref(0);
const detectedCodes = ref<ScanEntry[]>([]);
const showCompleteNotice = ref(false);
const hasShownCompleteNotice = ref(false);
const completeNoticeTimer = ref<number | null>(null);

const canSave = computed(
  () => (detectedCodes.value.length > 0 || rawText.value.trim().length > 0) && !isSaving.value
);
const detectedLeftCode = computed(() => detectedCodes.value.find((code) => code.qrSide === 'left'));
const detectedRightCode = computed(() => detectedCodes.value.find((code) => code.qrSide === 'right'));

function safeStringify(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function addDebugLog(message: string, detail?: unknown) {
  const timestamp = new Intl.DateTimeFormat('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(new Date());
  const detailText =
    detail instanceof Error
      ? detail.message
      : typeof detail === 'string'
        ? detail
        : detail
          ? safeStringify(detail)
          : '';
  const line = `[${timestamp}] ${message}${detailText ? ` - ${detailText}` : ''}`;

  debugLogs.value = [line, ...debugLogs.value].slice(0, maxDebugLogs);

  if (showDebugLogs.value) {
    console.log('[InvoiceScanner]', message, detail ?? '');
  }
}

function inferQrSide(text: string): QrSide {
  if (text.startsWith('**')) {
    return 'right';
  }

  if (invoiceNoRegex.test(text.trim().slice(0, 10).toUpperCase())) {
    return 'left';
  }

  return 'unknown';
}

function formatLogTime() {
  return new Intl.DateTimeFormat('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(new Date());
}

function sortScanEntries(entries: ScanEntry[]) {
  const sideOrder: Record<QrSide, number> = {
    left: 0,
    right: 1,
    both: 2,
    unknown: 2
  };

  return [...entries].sort((a, b) => sideOrder[a.qrSide] - sideOrder[b.qrSide]);
}

function selectEntry(entry: ScanEntry) {
  rawText.value = entry.rawText;
  invoiceNo.value = entry.invoiceNo;
  qrSide.value = entry.qrSide;
}

function triggerCompleteNotice() {
  if (hasShownCompleteNotice.value) {
    return;
  }

  hasShownCompleteNotice.value = true;
  showCompleteNotice.value = true;
  addDebugLog('Complete notice shown');

  if (completeNoticeTimer.value !== null) {
    window.clearTimeout(completeNoticeTimer.value);
  }

  completeNoticeTimer.value = window.setTimeout(() => {
    showCompleteNotice.value = false;
    completeNoticeTimer.value = null;
  }, 2200);
}

function registerScannedText(decodedText: string) {
  const normalizedText = decodedText.trim();

  if (!normalizedText) {
    return;
  }

  const parsedInvoiceNo = parseInvoiceNo(normalizedText);
  const inferredSide = inferQrSide(normalizedText);
  const existingCode = detectedCodes.value.find((code) => code.rawText === normalizedText);

  if (existingCode) {
    existingCode.seenCount += 1;
    existingCode.lastSeenAt = formatLogTime();
    return;
  }

  const entry: ScanEntry = {
    rawText: normalizedText,
    invoiceNo: parsedInvoiceNo,
    qrSide: inferredSide,
    seenCount: 1,
    lastSeenAt: formatLogTime()
  };

  detectedCodes.value = sortScanEntries([...detectedCodes.value, entry]);
  addDebugLog('New QRCode decoded', {
    source: 'html5-qrcode',
    side: inferredSide,
    invoiceNo: parsedInvoiceNo,
    length: normalizedText.length,
    preview: normalizedText.slice(0, 80)
  });

  if (inferredSide === 'left' || !rawText.value || detectedCodes.value.length === 1) {
    selectEntry(entry);
  }

  if (detectedLeftCode.value && detectedRightCode.value) {
    statusMessage.value = '已讀到左方與右方 QRCode';
    triggerCompleteNotice();
  } else if (parsedInvoiceNo) {
    statusMessage.value = `解析到發票號碼 ${parsedInvoiceNo}`;
  } else {
    statusMessage.value = `已讀到 ${inferredSide} QRCode`;
  }
}

async function startScanner() {
  errorMessage.value = '';
  statusMessage.value = '正在啟動相機...';
  addDebugLog('Start scanner clicked');

  try {
    await nextTick();
    addDebugLog('Reader element ready', { readerId });

    if (!window.isSecureContext) {
      addDebugLog('Page is not secure context; camera may be blocked');
    }

    const cameras = await Html5Qrcode.getCameras();
    addDebugLog('Camera devices found', cameras.map((camera) => camera.label || camera.id));

    const html5Qrcode = new Html5Qrcode(readerId, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: showDebugLogs.value
    });
    scanner.value = html5Qrcode;
    addDebugLog('Html5Qrcode instance created');

    await html5Qrcode.start(
      { facingMode: 'environment' },
      {
        fps: 15,
        disableFlip: true,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const width = Math.floor(viewfinderWidth * 0.88);
          const height = Math.floor(Math.min(viewfinderHeight * 0.52, width * 0.58));
          return { width, height };
        }
      },
      (decodedText) => {
        registerScannedText(decodedText);
      },
      (scanError) => {
        const now = Date.now();
        if (now - lastScanErrorAt.value > 2500) {
          lastScanErrorAt.value = now;
          addDebugLog('QR decode attempt failed', scanError);
        }
      }
    );

    isScanning.value = true;
    statusMessage.value = '相機已啟動，請對準電子發票左 QRCode 或右 QRCode';
    addDebugLog('Scanner started');
  } catch (error) {
    scanner.value = null;
    isScanning.value = false;
    statusMessage.value = '';
    errorMessage.value = error instanceof Error ? error.message : '無法啟動相機';
    addDebugLog('Scanner start failed', error);
  }
}

async function stopScanner() {
  if (!scanner.value) {
    addDebugLog('Stop scanner skipped; scanner is not initialized');
    return;
  }

  try {
    addDebugLog('Stopping scanner');
    if (scanner.value.isScanning) {
      await scanner.value.stop();
      addDebugLog('Scanner stopped');
    }
    await scanner.value.clear();
    addDebugLog('Scanner cleared');
  } catch (error) {
    console.warn(error);
    addDebugLog('Stop scanner failed', error);
  } finally {
    scanner.value = null;
    isScanning.value = false;
    statusMessage.value = statusMessage.value || '相機已停止';
  }
}

function reparseRawText() {
  invoiceNo.value = parseInvoiceNo(rawText.value);
  qrSide.value = inferQrSide(rawText.value);
  addDebugLog('Raw text changed; parsed invoice number', invoiceNo.value || 'null');
}

function clearResult() {
  if (completeNoticeTimer.value !== null) {
    window.clearTimeout(completeNoticeTimer.value);
    completeNoticeTimer.value = null;
  }

  rawText.value = '';
  invoiceNo.value = null;
  qrSide.value = 'unknown';
  notes.value = '';
  statusMessage.value = '';
  errorMessage.value = '';
  detectedCodes.value = [];
  showCompleteNotice.value = false;
  hasShownCompleteNotice.value = false;
  addDebugLog('Result cleared');
}

function buildCombinedRawText(entries: ScanEntry[]) {
  if (entries.length === 0) {
    return rawText.value.trim();
  }

  return entries
    .map((entry) => `${entry.qrSide.toUpperCase()}_QRCODE\n${entry.rawText}`)
    .join('\n\n');
}

function buildInvoicePayload() {
  const leftEntry = detectedCodes.value.find((entry) => entry.qrSide === 'left');
  const rightEntry = detectedCodes.value.find((entry) => entry.qrSide === 'right');
  const fallbackEntry = detectedCodes.value[0];
  const entriesToSave = detectedCodes.value.length > 0 ? detectedCodes.value : [];
  const payloadInvoiceNo = leftEntry?.invoiceNo || invoiceNo.value;
  const payloadQrSide: QrSide =
    leftEntry && rightEntry ? 'both' : leftEntry?.qrSide || rightEntry?.qrSide || qrSide.value;

  return {
    rawText: buildCombinedRawText(entriesToSave),
    leftRawText: leftEntry?.rawText || '',
    rightRawText: rightEntry?.rawText || '',
    invoiceNo: payloadInvoiceNo,
    qrSide: entriesToSave.length > 0 ? payloadQrSide : inferQrSide(rawText.value),
    notes: notes.value.trim(),
    scannedCount: entriesToSave.length || (fallbackEntry ? 1 : 0)
  };
}

async function saveInvoice() {
  if (!canSave.value) {
    addDebugLog('Save skipped; rawText is empty or saving is in progress');
    return;
  }

  isSaving.value = true;
  errorMessage.value = '';
  statusMessage.value = '儲存中...';
  const payload = buildInvoicePayload();

  addDebugLog('Saving invoice', {
    invoiceNo: payload.invoiceNo,
    qrSide: payload.qrSide,
    scannedCount: payload.scannedCount,
    hasLeft: Boolean(payload.leftRawText),
    hasRight: Boolean(payload.rightRawText)
  });

  try {
    const saved = await createInvoice({
      rawText: payload.rawText,
      leftRawText: payload.leftRawText,
      rightRawText: payload.rightRawText,
      invoiceNo: payload.invoiceNo,
      qrSide: payload.qrSide,
      notes: payload.notes
    });

    statusMessage.value = `已儲存 1 張發票${saved.invoiceNo ? `：${saved.invoiceNo}` : ''}`;
    addDebugLog('Invoice saved', { id: saved.id });
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '儲存失敗';
    statusMessage.value = '';
    addDebugLog('Save invoice failed', error);
  } finally {
    isSaving.value = false;
  }
}

onBeforeUnmount(() => {
  if (completeNoticeTimer.value !== null) {
    window.clearTimeout(completeNoticeTimer.value);
  }

  void stopScanner();
});
</script>

<template>
  <section class="stack">
    <Transition name="complete-pop">
      <div v-if="showCompleteNotice" class="complete-overlay" role="status" aria-live="polite">
        <div class="complete-card">
          <div class="complete-check" aria-hidden="true">
            <svg viewBox="0 0 52 52">
              <circle cx="26" cy="26" r="24" />
              <path d="M15 27.5 22.5 35 38 18" />
            </svg>
          </div>
          <div>
            <h2>讀取完成</h2>
            <p>左方與右方 QRCode 都已成功掃描</p>
          </div>
        </div>
      </div>
    </Transition>

    <div class="section-heading">
      <h1>掃描電子發票 QRCode</h1>
      <RouterLink class="text-link" to="/dashboard">查看 Dashboard</RouterLink>
    </div>

    <div class="panel scanner-panel">
      <div :id="readerId" class="scanner-box"></div>

      <div class="actions">
        <button v-if="!isScanning" type="button" class="primary-button" @click="startScanner">
          開啟相機
        </button>
        <button v-else type="button" class="secondary-button" @click="stopScanner">
          停止掃描
        </button>
        <button type="button" class="ghost-button" @click="clearResult">清除</button>
        <button type="button" class="ghost-button" @click="showDebugLogs = !showDebugLogs">
          {{ showDebugLogs ? '隱藏 Log' : '顯示 Log' }}
        </button>
      </div>
    </div>

    <div class="dual-status">
      <div class="side-pill" :class="{ active: detectedLeftCode }">
        <strong>Left</strong>
        <span>{{ detectedLeftCode?.invoiceNo || (detectedLeftCode ? '已讀取' : '等待中') }}</span>
      </div>
      <div class="side-pill" :class="{ active: detectedRightCode }">
        <strong>Right</strong>
        <span>{{ detectedRightCode ? '已讀取' : '等待中' }}</span>
      </div>
    </div>

    <section v-if="detectedCodes.length" class="detected-list">
      <article v-for="entry in detectedCodes" :key="entry.rawText" class="detected-card">
        <div>
          <h2>{{ entry.qrSide }} QRCode</h2>
          <p>{{ entry.invoiceNo || '無發票號碼' }} · seen {{ entry.seenCount }}</p>
        </div>
        <p class="raw-preview">{{ entry.rawText.slice(0, 120) }}</p>
        <button type="button" class="secondary-button" @click="selectEntry(entry)">套用</button>
      </article>
    </section>

    <section v-if="showDebugLogs" class="panel debug-panel">
      <div class="debug-heading">
        <h2>Debug Logs</h2>
        <button type="button" class="ghost-button" @click="debugLogs = []">清空 Log</button>
      </div>
      <pre v-if="debugLogs.length" class="debug-log">{{ debugLogs.join('\n') }}</pre>
      <p v-else class="debug-empty">尚無 log，按「開啟相機」後會開始記錄。</p>
    </section>

    <p v-if="statusMessage" class="status success">{{ statusMessage }}</p>
    <p v-if="errorMessage" class="status error">{{ errorMessage }}</p>

    <form class="panel form-grid" @submit.prevent="saveInvoice">
      <label>
        <span>發票號碼</span>
        <input :value="invoiceNo || ''" readonly placeholder="無法解析時會留空" />
      </label>

      <label class="wide">
        <span>Raw QRCode text</span>
        <textarea
          v-model="rawText"
          rows="7"
          placeholder="掃描後會顯示 QRCode 原始文字，也可以手動貼上"
          @input="reparseRawText"
        ></textarea>
      </label>

      <label class="wide">
        <span>Notes</span>
        <input v-model="notes" placeholder="選填" />
      </label>

      <div class="actions wide">
        <button type="submit" class="primary-button" :disabled="!canSave">
          {{ isSaving ? '儲存中...' : 'Save' }}
        </button>
      </div>
    </form>
  </section>
</template>
