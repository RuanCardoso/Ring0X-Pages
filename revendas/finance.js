let _financesLoaded = false;
let _financeRequestRevision = 0;

let _financePeriod = 'month';

function getFinanceRange() {
  const today = new Date().toISOString().slice(0, 10);
  // The existing API requires both dates, including for the complete history.
  if (_financePeriod === 'all') return { startDate: '0001-01-01', endDate: today };
  if (_financePeriod === 'day' || _financePeriod === 'week') {
    const startDate = document.getElementById('financeDate').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
    const end = new Date(startDate + 'T00:00:00Z');
    if (!Number.isFinite(end.getTime()) || end.toISOString().slice(0, 10) !== startDate) return null;
    if (_financePeriod === 'week') end.setUTCDate(end.getUTCDate() + 6);
    if (end.getUTCFullYear() > 9998) return null;
    return { startDate, endDate: end.toISOString().slice(0, 10) };
  }
  const yearText = document.getElementById('financeYear').value;
  const year = Number(yearText);
  if (!/^\d{1,4}$/.test(yearText) || !Number.isInteger(year) || year < 1 || year > 9998) return null;
  const paddedYear = String(year).padStart(4, '0');
  if (_financePeriod === 'year') return { startDate: paddedYear + '-01-01', endDate: paddedYear + '-12-31' };
  const month = document.getElementById('financeMonth').value;
  if (!/^(0[1-9]|1[0-2])$/.test(month)) return null;
  const startDate = `${paddedYear}-${month}-01`;
  const end = new Date(startDate + 'T00:00:00Z');
  end.setUTCMonth(end.getUTCMonth() + 1);
  end.setUTCDate(0);
  return { startDate, endDate: end.toISOString().slice(0, 10) };
}

function formatFinanceRange(range, all) {
  const formatDate = date => date.split('-').reverse().join('/');
  const end = formatDate(range.endDate);
  if (all) return `Todo o histórico até ${end} (UTC).`;
  if (range.startDate === range.endDate) return `${end} (UTC).`;
  return `${formatDate(range.startDate)} a ${end} (UTC).`;
}

function updateFinancePeriod() {
  const range = getFinanceRange();
  document.getElementById('financeRangeLabel').textContent = range
    ? formatFinanceRange(range, _financePeriod === 'all')
    : 'Preencha o período para consultar.';
  markFinanceDirty();
}

function setFinancePeriod(period) {
  if (!['day', 'week', 'month', 'year', 'all'].includes(period)) return;
  _financePeriod = period;
  ['day', 'week', 'month', 'year', 'all'].forEach(value => {
    const button = document.getElementById('financePeriod-' + value);
    button.setAttribute('aria-pressed', String(value === period));
    button.classList.toggle('btn-primary', value === period);
    button.classList.toggle('btn-outline', value !== period);
    button.classList.toggle('border-base-content/20', value !== period);
  });
  const fields = {
    Date: period === 'day' || period === 'week',
    Month: period === 'month',
    Year: period === 'month' || period === 'year'
  };
  Object.entries(fields).forEach(([name, visible]) => {
    document.getElementById('finance' + name + 'Field').classList.toggle('hidden', !visible);
    const input = document.getElementById('finance' + name);
    input.disabled = !visible;
    input.required = visible;
  });
  document.getElementById('financePeriodNavigation').classList.toggle('hidden', period === 'all');
  document.getElementById('financeDateLabel').textContent = period === 'week' ? 'Início dos 7 dias' : 'Data';
  updateFinancePeriod();
}

function ensureFinanceYear(year, firstYear) {
  const select = document.getElementById('financeYear');
  const selected = select.value;
  const currentYear = new Date().getUTCFullYear();
  const minimum = Math.min(2000, firstYear || currentYear, year);
  const maximum = Math.max(currentYear + 1, year);
  const years = new Set(Array.from(select.options, option => Number(option.value)));
  for (let value = minimum; value <= maximum; value++) years.add(value);
  const options = Array.from(years).sort((a, b) => b - a).map(value => {
    const option = document.createElement('option');
    option.value = String(value).padStart(4, '0');
    option.textContent = String(value);
    return option;
  });
  select.replaceChildren(...options);
  if (selected) select.value = selected;
}

function stepFinancePeriod(direction) {
  if ((direction !== -1 && direction !== 1) || _financePeriod === 'all') return;
  const range = getFinanceRange();
  if (!range) return;
  const next = new Date(range.startDate + 'T00:00:00Z');
  if (_financePeriod === 'month') next.setUTCMonth(next.getUTCMonth() + direction);
  else if (_financePeriod === 'year') next.setUTCFullYear(next.getUTCFullYear() + direction);
  else next.setUTCDate(next.getUTCDate() + direction * (_financePeriod === 'week' ? 7 : 1));
  const year = next.getUTCFullYear();
  if (year < 1 || year > 9998) return;
  if (_financePeriod === 'day' || _financePeriod === 'week') {
    const date = next.toISOString().slice(0, 10);
    if (date > document.getElementById('financeDate').max) return;
    document.getElementById('financeDate').value = date;
  } else {
    ensureFinanceYear(year);
    document.getElementById('financeYear').value = String(year).padStart(4, '0');
    document.getElementById('financeMonth').value = String(next.getUTCMonth() + 1).padStart(2, '0');
  }
  updateFinancePeriod();
}

function initFinanceDates() {
  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('financeDate').value = today;
  document.getElementById('financeMonth').value = today.slice(5, 7);
  ensureFinanceYear(Number(today.slice(0, 4)));
  document.getElementById('financeYear').value = today.slice(0, 4);
  setFinancePeriod('month');
}

function markFinanceDirty() {
  _financesLoaded = false;
  _financeRequestRevision++;
  FinanceGeneratedKeys.reset();
  document.getElementById('financeMetrics').classList.add('hidden');
  document.getElementById('financeEmpty').classList.add('hidden');
  const status = document.getElementById('financeStatus');
  status.classList.remove('sr-only');
  status.textContent = 'Período alterado. Clique em Consultar.';
  const btn = document.getElementById('btnFinances');
  btn.disabled = false;
  btn.textContent = 'Consultar';
}

function formatStoreAge(dateOnly) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return 'Sem pagamentos registrados';
  const [year, month, day] = dateOnly.split('-').map(Number);
  const firstPayment = new Date(year, month - 1, day);
  if (firstPayment.getFullYear() !== year || firstPayment.getMonth() !== month - 1 || firstPayment.getDate() !== day) return 'Data inválida';
  const estimatedStart = new Date(year, month - 1, day - 7);
  const startYear = estimatedStart.getFullYear();
  const startMonth = estimatedStart.getMonth();
  const startDay = estimatedStart.getDate();

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(startYear, startMonth, startDay)) / 86400000);
  if (days < 0) return 'Data futura';
  if (days === 0) return 'Hoje';

  let months = (today.getFullYear() - startYear) * 12 + today.getMonth() - startMonth;
  if (today.getDate() < startDay) months--;
  if (months >= 12) {
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    return `${years} ${years === 1 ? 'ano' : 'anos'}${remainingMonths ? ` e ${remainingMonths} ${remainingMonths === 1 ? 'mês' : 'meses'}` : ''}`;
  }
  if (months >= 1) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  if (days >= 7) {
    const weeks = Math.floor(days / 7);
    const remainingDays = days % 7;
    return `${weeks} ${weeks === 1 ? 'semana' : 'semanas'}${remainingDays ? ` e ${remainingDays} ${remainingDays === 1 ? 'dia' : 'dias'}` : ''}`;
  }
  return `${days} ${days === 1 ? 'dia' : 'dias'}`;
}

const FinanceGeneratedKeys = (() => {
  const byId = id => document.getElementById(id);
  const opener = byId('btnFinanceGeneratedKeys');
  const dialog = byId('modalFinanceGeneratedKeys');
  const rows = byId('financeGeneratedKeysRows');
  const status = byId('financeGeneratedKeysStatus');
  const loading = byId('financeGeneratedKeysLoading');
  const error = byId('financeGeneratedKeysError');
  const changed = byId('financeGeneratedKeysChanged');
  const table = byId('financeGeneratedKeysTable');
  const pager = byId('financeGeneratedKeysPager');
  const previous = byId('btnFinanceGeneratedKeysPrevious');
  const next = byId('btnFinanceGeneratedKeysNext');
  const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' });
  let summary = null;
  let request = null;
  let requestedPage = 1;

  function reset() {
    summary = null;
    request = null;
    opener.disabled = true;
    if (dialog.open) dialog.close();
    rows.replaceChildren();
  }

  function setSummary(range, count, periodLabel) {
    summary = { range, count, periodLabel };
    opener.disabled = count <= 0;
  }

  function renderRow(item) {
    const key = item?.KeyValue ?? item?.keyValue;
    const createdAt = parseUtcDate(item?.CreatedAt ?? item?.createdAt);
    const price = item?.OriginalPrice ?? item?.originalPrice;
    if (typeof key !== 'string' || !key || !createdAt || !Number.isFinite(price)) {
      throw new Error('Chave gerada inválida.');
    }
    const product = productLabel(resolveProductCode(item.ProductType ?? item.productType));
    const days = item.DurationDays ?? item.durationDays;
    const duration = days === 1 ? '1 dia' : `${days} dias`;
    const row = document.createElement('tr');
    row.innerHTML = `
      <th scope="row" class="align-top py-3 font-normal">
        <code class="generated-key block [overflow-wrap:anywhere] mono text-xs"></code>
        <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="generated-product text-xs text-base-content/60"></span>
          ${keyPaymentBadge(item.PaymentStatus ?? item.paymentStatus ?? item.payment_status)}
        </div>
        <dl class="mt-2 grid grid-cols-2 gap-2 md:hidden">
          <div><dt class="text-xs text-base-content/60">Criação (UTC)</dt><dd class="generated-date"></dd></div>
          <div><dt class="text-xs text-base-content/60">Preço original</dt><dd class="generated-price"></dd></div>
        </dl>
      </th>
      <td class="generated-date hidden align-top py-3 md:table-cell"></td>
      <td class="generated-price hidden align-top py-3 md:table-cell"></td>
      <td class="w-px align-top py-3 text-right"><button type="button" class="btn btn-ghost btn-sm">Copiar</button></td>`;
    row.querySelector('.generated-key').textContent = key;
    row.querySelector('.generated-product').textContent = Number.isInteger(days) && days > 0 ? `${product} · ${duration}` : product;
    const date = dateFormat.format(createdAt);
    const amount = fmt(price);
    row.querySelectorAll('.generated-date').forEach(cell => { cell.textContent = date; });
    row.querySelectorAll('.generated-price').forEach(cell => { cell.textContent = amount; });
    const copy = row.querySelector('button');
    copy.setAttribute('aria-label', `Copiar chave ${key}`);
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(key);
        toast('Chave copiada!');
      } catch {
        toast('Não foi possível copiar a chave.', true);
      }
    });
    return row;
  }

  async function loadPage(page) {
    if (!summary || !dialog.open || request) return;
    const active = { summary };
    request = active;
    requestedPage = page;
    const isCurrent = () => request === active && summary === active.summary && dialog.open;
    rows.replaceChildren();
    [error, changed, table, pager].forEach(element => element.classList.add('hidden'));
    loading.classList.remove('hidden');
    status.textContent = 'Carregando as chaves do período…';
    try {
      const response = await api('/admin/finance/generated-keys', { ...active.summary.range, page });
      if (!isCurrent()) return;
      const result = response?.Result ?? response?.result;
      const items = result?.Items ?? result?.items;
      const currentPage = result?.Page ?? result?.page;
      const pageSize = result?.PageSize ?? result?.pageSize;
      const total = result?.TotalCount ?? result?.totalCount;
      if (!Array.isArray(items) || currentPage !== page ||
          !Number.isSafeInteger(pageSize) || pageSize < 1 || !Number.isSafeInteger(total) || total < 0 ||
          items.length !== Math.min(pageSize, Math.max(0, total - (page - 1) * pageSize))) {
        throw new Error('Página de chaves geradas inválida.');
      }
      const lastPage = Math.max(1, Math.ceil(total / pageSize));
      if (page > lastPage) {
        request = null;
        return loadPage(lastPage);
      }
      rows.replaceChildren(...items.map(renderRow));
      table.classList.toggle('hidden', !items.length);
      if (items.length) table.firstElementChild.scrollTop = 0;
      status.textContent = total === 0 ? 'Nenhuma chave gerada neste período.'
        : total === 1 ? '1 chave gerada no período.' : `${total.toLocaleString('pt-BR')} chaves geradas no período.`;
      changed.classList.toggle('hidden', total === active.summary.count);
      pager.classList.toggle('hidden', lastPage <= 1);
      byId('financeGeneratedKeysPage').textContent = `Página ${page} de ${lastPage.toLocaleString('pt-BR')}`;
      previous.disabled = page <= 1;
      next.disabled = page >= lastPage;
    } catch {
      if (!isCurrent()) return;
      status.textContent = '';
      error.classList.remove('hidden');
    } finally {
      if (request === active) {
        request = null;
        loading.classList.add('hidden');
      }
    }
  }

  opener.addEventListener('click', () => {
    if (!summary || dialog.open) return;
    request = null;
    byId('financeGeneratedKeysPeriod').textContent = summary.periodLabel;
    dialog.showModal();
    loadPage(1);
  });
  previous.addEventListener('click', () => loadPage(requestedPage - 1));
  next.addEventListener('click', () => loadPage(requestedPage + 1));
  byId('btnFinanceGeneratedKeysRetry').addEventListener('click', () => loadPage(requestedPage));
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    request = null;
    rows.replaceChildren();
  });
  return { reset, setSummary };
})();

function resetFinanceState() {
  markFinanceDirty();
  document.getElementById('financeStoreLabel').textContent = _fingerprint || 'LOJA';
  document.getElementById('financeFirstPayment').textContent = 'Aguardando consulta';
  document.getElementById('financeStoreAge').textContent = 'Aguardando consulta';
  document.getElementById('financeStatus').textContent = 'Selecione o período para consultar.';
}

async function loadFinances() {
  const status = document.getElementById('financeStatus');
  status.classList.remove('sr-only');
  const btn = document.getElementById('btnFinances');
  const range = getFinanceRange();
  if (!_fingerprint) { status.textContent = 'Token sem fingerprint de loja.'; return; }
  if (!range) { status.textContent = 'Selecione um período válido para consultar.'; return; }
  const { startDate, endDate } = range;

  const revision = ++_financeRequestRevision;
  FinanceGeneratedKeys.reset();
  btn.disabled = true;
  btn.textContent = 'Consultando…';
  status.textContent = 'Consultando finanças da loja…';
  document.getElementById('financeMetrics').classList.add('hidden');
  document.getElementById('financeEmpty').classList.add('hidden');

  try {
    const data = await api('/admin/finance/get-finances', {
      startDate, endDate, type: 'Keys', fingerprint: _fingerprint
    });
    if (revision !== _financeRequestRevision) return;

    const revenue = Number(data.TotalRevenue ?? data.totalRevenue ?? 0);
    const sales = Number(data.TotalSales ?? data.totalSales ?? 0);
    const average = Number(data.AverageTicket ?? data.averageTicket ?? 0);
    const generatedCount = Number(data.GeneratedKeyCount ?? data.generatedKeyCount ?? 0);
    const generatedValue = Number(data.GeneratedKeyValue ?? data.generatedKeyValue ?? 0);
    const settledValue = data.GeneratedKeySettledValue ?? data.generatedKeySettledValue;
    if (![revenue, sales, average, generatedCount, generatedValue].every(Number.isFinite)) throw new Error('Resposta financeira inválida.');

    document.getElementById('financeGeneratedCount').textContent = generatedCount.toLocaleString('pt-BR');
    document.getElementById('financeGeneratedValue').textContent = fmt(generatedValue);
    const hasSettledValue = Number.isFinite(settledValue);
    document.getElementById('financeGeneratedSettledValue').textContent = hasSettledValue ? fmt(settledValue) : '';
    document.getElementById('financeGeneratedSettledStat').classList.toggle('hidden', !hasSettledValue);
    document.getElementById('financeRevenue').textContent = fmt(revenue);
    document.getElementById('financeSales').textContent = sales.toLocaleString('pt-BR');
    document.getElementById('financeAverage').textContent = fmt(average);
    const firstPayment = data.FirstPaymentDate ?? data.firstPaymentDate;
    const firstDateOnly = firstPayment ? String(firstPayment).slice(0, 10) : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(firstDateOnly)) ensureFinanceYear(Number(document.getElementById('financeYear').value), Number(firstDateOnly.slice(0, 4)));
    document.getElementById('financeFirstPayment').textContent = /^\d{4}-\d{2}-\d{2}$/.test(firstDateOnly)
      ? firstDateOnly.split('-').reverse().join('/')
      : 'Nenhum pagamento registrado';
    document.getElementById('financeStoreAge').textContent = formatStoreAge(firstDateOnly);
    document.getElementById('financeMetrics').classList.remove('hidden');
    document.getElementById('financeEmpty').classList.toggle('hidden', sales !== 0);
    status.classList.add('sr-only');
    status.textContent = 'Consulta de finanças concluída.';
    FinanceGeneratedKeys.setSummary(range, generatedCount, formatFinanceRange(range, _financePeriod === 'all'));
    _financesLoaded = true;
  } catch (e) {
    if (revision !== _financeRequestRevision) return;
    status.textContent = e.message || 'Não foi possível consultar as finanças.';
    _financesLoaded = false;
  } finally {
    if (revision === _financeRequestRevision) {
      btn.disabled = false;
      btn.textContent = 'Consultar';
    }
  }
}

function openManualFinanceModal() {
  if (_fingerprint !== 'ADMINSTORE') return;
  const date = document.getElementById('manualFinanceDate');
  if (!date.value) date.value = new Date().toISOString().slice(0, 10);
  document.getElementById('modalManualFinance').showModal();
}

function generateManualFinanceReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  document.getElementById('manualFinanceReference').value =
    `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let _manualFinanceBusy = false;

function updateManualFinanceAction() {
  if (_manualFinanceBusy) return;
  document.getElementById('btnManualFinance').textContent = document.getElementById('manualFinanceSettleDebt').checked
    ? 'Registrar e quitar' : 'Registrar entrada';
}

async function doAddManualFinance() {
  if (_manualFinanceBusy) return;
  if (_fingerprint !== 'ADMINSTORE') { toast('Acesso restrito ao administrador.', true); return; }
  const targetToken = document.getElementById('manualFinanceTargetToken').value.trim();
  const amount = document.getElementById('manualFinanceAmount').value.trim();
  const paymentDate = document.getElementById('manualFinanceDate').value;
  const reference = document.getElementById('manualFinanceReference').value.trim();
  const description = document.getElementById('manualFinanceDescription').value.trim();
  const settleDebt = document.getElementById('manualFinanceSettleDebt').checked;
  const targetPayload = parseJwt(targetToken);
  const targetFingerprint = String(targetPayload?.fingerprint ?? targetPayload?.Fingerprint ?? '').trim().toUpperCase();

  if (!targetToken || !targetFingerprint) { toast('Informe um token válido da loja de destino.', true); return; }
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 || Number(amount) > 9999999999.99) {
    toast('Informe um valor positivo em reais, com até duas casas decimais.', true); return;
  }
  if (!paymentDate || !reference) { toast('Informe a data e a referência.', true); return; }
  const tokenAtStart = document.getElementById('token').value;
  const isCurrent = () => document.getElementById('token').value === tokenAtStart && _fingerprint === 'ADMINSTORE';
  const message = `Registrar ${fmt(Number(amount))} em ${targetFingerprint} no dia ${paymentDate}? ` + (settleDebt
    ? 'Isso também quitará o saldo devedor integral da loja. Se o valor não conferir, nada será registrado.'
    : 'Isso altera apenas as finanças, sem quitar dívidas.');

  _manualFinanceBusy = true;
  document.getElementById('manualFinanceFields').disabled = true;
  document.getElementById('manualFinanceClose').disabled = true;
  setLoading('btnManualFinance', true);
  try {
    if (!await confirmModal(message) || !isCurrent()) return;
    const result = await api('/admin/finance/add-manual-entry', { targetToken, amount, paymentDate, reference, description, settleDebt });
    if (!isCurrent()) return;
    toast(result?.StatusMessage || (settleDebt ? 'Entrada registrada e saldo devedor quitado.' : 'Entrada financeira registrada.'));
    document.getElementById('manualFinanceAmount').value = '';
    document.getElementById('manualFinanceReference').value = '';
    document.getElementById('manualFinanceDescription').value = '';
    document.getElementById('manualFinanceSettleDebt').checked = false;
    _financesLoaded = false;
    if (!document.getElementById('panel-finance').classList.contains('hidden')) loadFinances();
    if (settleDebt && targetFingerprint === _fingerprint) {
      invalidateList();
      loadDebtBalance();
    }
  } catch (e) {
    if (isCurrent()) toast('Erro: ' + e.message, true);
  } finally {
    _manualFinanceBusy = false;
    document.getElementById('manualFinanceFields').disabled = false;
    document.getElementById('manualFinanceClose').disabled = false;
    setLoading('btnManualFinance', false);
    updateManualFinanceAction();
    if (isCurrent() && document.getElementById('modalManualFinance').open) document.getElementById('manualFinanceAmount').focus();
  }
}

document.getElementById('btnOpenManualFinance').addEventListener('click', () => openManualFinanceModal());
document.getElementById('financeFilters').addEventListener('submit', event => { event.preventDefault(); loadFinances(); });
document.getElementById('financePeriod-day').addEventListener('click', () => setFinancePeriod('day'));
document.getElementById('financePeriod-week').addEventListener('click', () => setFinancePeriod('week'));
document.getElementById('financePeriod-month').addEventListener('click', () => setFinancePeriod('month'));
document.getElementById('financePeriod-year').addEventListener('click', () => setFinancePeriod('year'));
document.getElementById('financePeriod-all').addEventListener('click', () => setFinancePeriod('all'));
document.getElementById('financePrevious').addEventListener('click', () => stepFinancePeriod(-1));
document.getElementById('financeDate').addEventListener('change', () => updateFinancePeriod());
document.getElementById('financeMonth').addEventListener('change', () => updateFinancePeriod());
document.getElementById('financeYear').addEventListener('change', () => updateFinancePeriod());
document.getElementById('financeNext').addEventListener('click', () => stepFinancePeriod(1));
document.getElementById('modalManualFinance').addEventListener('cancel', event => {
  if (_manualFinanceBusy) event.preventDefault();
});
document.getElementById('modalManualFinance').addEventListener('close', () => { document.getElementById('manualFinanceForm').reset(); updateManualFinanceAction(); });
document.getElementById('manualFinanceForm').addEventListener('submit', event => { event.preventDefault(); doAddManualFinance(); });
document.getElementById('btnGenerateFinanceReference').addEventListener('click', () => generateManualFinanceReference());
document.getElementById('manualFinanceSettleDebt').addEventListener('change', () => updateManualFinanceAction());
document.getElementById('manualFinanceBackdrop').addEventListener('submit', event => {
  if (_manualFinanceBusy) event.preventDefault();
});
