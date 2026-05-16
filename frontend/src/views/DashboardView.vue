<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { deleteInvoice, getInvoices } from '../storage/invoices';
import type { Invoice } from '../types';

const invoices = ref<Invoice[]>([]);
const isLoading = ref(false);
const errorMessage = ref('');

const countLabel = computed(() => `${invoices.value.length} 筆資料`);

function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-TW', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function previewRawText(value: string) {
  return value.length > 80 ? `${value.slice(0, 80)}...` : value;
}

function formatQrCoverage(invoice: Invoice) {
  if (invoice.leftRawText && invoice.rightRawText) {
    return 'Left + Right';
  }

  if (invoice.leftRawText || invoice.qrSide === 'left') {
    return 'Left only';
  }

  if (invoice.rightRawText || invoice.qrSide === 'right') {
    return 'Right only';
  }

  return 'Unknown QR';
}

async function loadInvoices() {
  isLoading.value = true;
  errorMessage.value = '';

  try {
    invoices.value = await getInvoices();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '載入失敗';
  } finally {
    isLoading.value = false;
  }
}

async function removeInvoice(invoice: Invoice) {
  const label = invoice.invoiceNo || invoice.rawText.slice(0, 16);
  const ok = window.confirm(`確定刪除 ${label}？`);

  if (!ok) {
    return;
  }

  try {
    await deleteInvoice(invoice.id);
    invoices.value = invoices.value.filter((item) => item.id !== invoice.id);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '刪除失敗';
  }
}

onMounted(() => {
  void loadInvoices();
});
</script>

<template>
  <section class="stack">
    <div class="section-heading">
      <div>
        <h1>Dashboard</h1>
        <p>{{ countLabel }}</p>
      </div>
      <button type="button" class="secondary-button" :disabled="isLoading" @click="loadInvoices">
        {{ isLoading ? '更新中...' : '重新整理' }}
      </button>
    </div>

    <p v-if="errorMessage" class="status error">{{ errorMessage }}</p>

    <div v-if="invoices.length === 0 && !isLoading" class="empty-state">
      尚無掃描資料
    </div>

    <div v-else class="invoice-list">
      <article v-for="invoice in invoices" :key="invoice.id" class="invoice-card">
        <div class="invoice-main">
          <h2>{{ invoice.invoiceNo || '未解析發票號碼' }}</h2>
          <p class="meta">
            <span>{{ formatQrCoverage(invoice) }}</span>
            <span>{{ formatDate(invoice.createdAt) }}</span>
          </p>
        </div>

        <p class="raw-preview">{{ previewRawText(invoice.rawText) }}</p>

        <button type="button" class="danger-button" @click="removeInvoice(invoice)">刪除</button>
      </article>
    </div>
  </section>
</template>
