let _insightsLoadedAt = 0;
let _insightsDirty = true;
let _insightsRevision = 0;
let _insightsRequest = null;
const INSIGHT_GROUPS = ['renewals', 'abandonment', 'estimatedRenewals'];

function isInsightsVisible() {
  return !document.getElementById('appShell').classList.contains('hidden') &&
    !document.getElementById('panel-insights').classList.contains('hidden');
}

function resetInsightsState() {
  _insightsRevision++;
  _insightsRequest = null;
  _insightsLoadedAt = 0;
  _insightsDirty = true;
  setLoading('btnInsights', false);
  document.getElementById('panel-insights').setAttribute('aria-busy', 'false');
  ['insightsResults', 'insightsLoading', 'insightsError'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('insightsError').textContent = '';
  document.getElementById('insightsStatus').textContent = '';
  selectInsightGroup('renewals');
  INSIGHT_GROUPS.forEach(prefix => {
    document.getElementById(prefix + 'Items').replaceChildren();
    document.getElementById(prefix + 'Total').textContent = '—';
    document.getElementById(prefix + 'Count').classList.add('hidden');
    document.getElementById(prefix + 'Empty').classList.add('hidden');
  });
}

function invalidateInsights() {
  _insightsDirty = true;
  _insightsRevision++;
  if (isInsightsVisible()) loadInsights(false);
}

function insightDayLabel(value) {
  return `${value} ${value === 1 ? 'dia' : 'dias'}`;
}

function selectInsightGroup(active) {
  for (const prefix of INSIGHT_GROUPS) {
    const selected = prefix === active;
    const tab = document.getElementById(prefix + 'Tab');
    tab.classList.toggle('tab-active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(prefix + 'Panel').classList.toggle('hidden', !selected);
  }
}

function insightMetrics(prefix, item) {
  if (prefix === 'estimatedRenewals') {
    return [
      {
        label: 'Chave anterior',
        value: item.previousKeyValue,
        detail: item.previousEndsAt ? `Válida até ${fmtDate(item.previousEndsAt)}` : '',
        isKey: true
      },
      {
        label: 'Renovação',
        value: fmtDate(item.renewedAt),
        detail: item.endsAt ? `Nova válida até ${fmtDate(item.endsAt)}` : ''
      }
    ];
  }

  const priority = prefix === 'renewals';
  const expiry = {
    label: 'Vencimento',
    value: fmtDate(item.endsAt),
    detail: priority
      ? (item.daysRemaining === 1 ? 'Em até 24 h' : `Em até ${insightDayLabel(item.daysRemaining)}`)
      : `${insightDayLabel(item.daysRemaining)} restantes`,
    tone: priority ? 'badge-warning' : ''
  };
  const usage = {
    label: 'Último uso',
    value: fmtDate(item.lastUsedAt),
    detail: item.daysSinceLastUse === 0 ? 'Há menos de 24 h' : `Há ${insightDayLabel(item.daysSinceLastUse)}`,
    tone: priority ? '' : 'badge-info'
  };
  return priority ? [expiry, usage] : [usage, expiry];
}

function appendInsightMetric(container, metric) {
  const value = document.createElement(metric.isKey ? 'code' : 'span');
  value.className = metric.isKey ? 'block [overflow-wrap:anywhere] mono text-xs leading-relaxed' : 'block text-sm tabular-nums';
  value.textContent = metric.value;
  container.append(value);
  if (!metric.detail) return;
  const detail = document.createElement('span');
  detail.className = metric.tone
    ? `badge badge-outline badge-sm ${metric.tone} mt-1 h-auto max-w-full whitespace-normal`
    : 'block mt-1 text-xs text-base-content/60';
  detail.textContent = metric.detail;
  container.append(detail);
}

function renderInsightGroup(prefix, group) {
  const body = document.getElementById(prefix + 'Items');
  body.replaceChildren();
  const count = document.getElementById(prefix + 'Count');
  const total = group.total.toLocaleString('pt-BR');
  const isEmpty = group.items.length === 0;
  document.getElementById(prefix + 'Total').textContent = total;
  document.getElementById(prefix + 'Empty').classList.toggle('hidden', !isEmpty);
  const scroll = body.closest('[data-insight-scroll]');
  scroll.classList.toggle('hidden', isEmpty);
  scroll.scrollTop = 0;
  count.classList.toggle('hidden', group.items.length === group.total);
  count.textContent = `Exibindo ${group.items.length.toLocaleString('pt-BR')} de ${total} chaves`;

  const mobileColumns = prefix === 'estimatedRenewals' ? 'grid-cols-1' : 'grid-cols-2';
  group.items.forEach(item => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <th scope="row" class="align-top py-3 font-normal">
        <code class="insight-key block [overflow-wrap:anywhere] mono text-xs leading-relaxed"></code>
        <span class="insight-product mt-1 block text-xs text-base-content/60"></span>
        <dl class="mt-2 grid ${mobileColumns} gap-2 md:hidden"></dl>
      </th>
      <td class="insight-metric hidden align-top py-3 md:table-cell"></td>
      <td class="insight-metric hidden align-top py-3 md:table-cell"></td>
      <td class="w-px align-top py-3 text-right">
        <button type="button" class="btn btn-ghost btn-sm">Copiar</button>
      </td>`;
    row.querySelector('.insight-key').textContent = item.keyValue;
    row.querySelector('.insight-product').textContent = productLabel(resolveProductCode(item.productType));
    const mobile = row.querySelector('dl');
    const cells = row.querySelectorAll('.insight-metric');
    for (const [index, metric] of insightMetrics(prefix, item).entries()) {
      appendInsightMetric(cells[index], metric);
      const field = document.createElement('div');
      field.className = 'min-w-0';
      const term = document.createElement('dt');
      term.className = 'text-xs text-base-content/60';
      term.textContent = metric.label;
      const description = document.createElement('dd');
      appendInsightMetric(description, metric);
      field.append(term, description);
      mobile.append(field);
    }
    const copy = row.querySelector('button');
    copy.setAttribute('aria-label', `Copiar chave ${item.keyValue}`);
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(item.keyValue);
        toast('Chave copiada!');
      } catch (e) {
        toast('Não foi possível copiar a chave.', true);
      }
    });
    body.appendChild(row);
  });
}

function validateInsights(data) {
  const validDays = value => Number.isInteger(value) && value > 0;
  if (!data || !parseUtcDate(data.generatedAt) || !validDays(data.renewalWindowDays) ||
      !validDays(data.inactivityDays) || !validDays(data.limitPerInsight)) {
    throw new Error('O servidor retornou insights inválidos.');
  }
  for (const group of [data.priorityRenewals, data.possibleAbandonment]) {
    if (!group || !Number.isSafeInteger(group.total) || group.total < 0 || !Array.isArray(group.items) ||
        group.items.length !== Math.min(group.total, data.limitPerInsight) ||
        group.items.some(item => !item || typeof item.keyValue !== 'string' || !item.keyValue ||
          !parseUtcDate(item.endsAt) || !parseUtcDate(item.lastUsedAt) ||
          !Number.isInteger(item.daysRemaining) || item.daysRemaining < 1 ||
          !Number.isInteger(item.daysSinceLastUse) || item.daysSinceLastUse < 0)) {
      throw new Error('O servidor retornou insights inválidos.');
    }
  }
  // Older backends can still serve the original two insights during rollout.
  const estimates = data.estimatedRenewals;
  if (estimates != null && (estimates.isEstimate !== true || !validDays(estimates.periodDays) ||
      !Number.isSafeInteger(estimates.total) || estimates.total < 0 || !Array.isArray(estimates.items) ||
      estimates.items.length !== Math.min(estimates.total, data.limitPerInsight) ||
      estimates.items.some(item => !item || typeof item.keyValue !== 'string' || !item.keyValue ||
        typeof item.previousKeyValue !== 'string' || !item.previousKeyValue || !parseUtcDate(item.renewedAt) ||
        (item.endsAt != null && !parseUtcDate(item.endsAt)) ||
        (item.previousEndsAt != null && !parseUtcDate(item.previousEndsAt))))) {
    throw new Error('O servidor retornou estimativas de renovação inválidas.');
  }
  return data;
}

async function loadInsights(force = true) {
  const token = document.getElementById('token').value;
  if (!token || !_fingerprint) return;
  if (_insightsRequest?.revision === _insightsRevision && _insightsRequest.token === token) return _insightsRequest.promise;
  if (!force && !_insightsDirty && Date.now() - _insightsLoadedAt < LIST_MAX_AGE_MS) return;

  const request = { revision: _insightsRevision, token, promise: null };
  _insightsRequest = request;
  const isCurrent = () => _insightsRequest === request && request.revision === _insightsRevision &&
    request.token === document.getElementById('token').value;
  _insightsDirty = true;
  if (!document.getElementById('btnInsights').disabled) setLoading('btnInsights', true);
  document.getElementById('panel-insights').setAttribute('aria-busy', 'true');
  document.getElementById('insightsResults').classList.add('hidden');
  document.getElementById('insightsError').classList.add('hidden');
  document.getElementById('insightsLoading').classList.remove('hidden');
  document.getElementById('insightsStatus').textContent = '';

  request.promise = (async () => {
    try {
      const response = await api('/admin/auth-keys/insights', {});
      if (!isCurrent()) return;
      const data = validateInsights(response?.Result ?? response?.result);
      renderInsightGroup('renewals', data.priorityRenewals);
      renderInsightGroup('abandonment', data.possibleAbandonment);
      if (data.estimatedRenewals) {
        document.getElementById('estimatedRenewalsEmpty').textContent = 'Nenhuma renovação estimada no período.';
        renderInsightGroup('estimatedRenewals', data.estimatedRenewals);
        document.getElementById('estimatedRenewalsDescription').textContent = `Últimos ${insightDayLabel(data.estimatedRenewals.periodDays)} · Mesmo produto e dispositivo.`;
      } else {
        renderInsightGroup('estimatedRenewals', { total: 0, items: [] });
        document.getElementById('estimatedRenewalsTotal').textContent = '—';
        document.getElementById('estimatedRenewalsDescription').textContent = '';
        document.getElementById('estimatedRenewalsEmpty').textContent = 'Estimativas indisponíveis nesta versão do servidor.';
      }
      document.getElementById('renewalsDescription').textContent = `Vencem em até ${insightDayLabel(data.renewalWindowDays)} e tiveram uso nos últimos ${insightDayLabel(data.inactivityDays)}.`;
      document.getElementById('abandonmentDescription').textContent = `Ainda válidas, sem uso há pelo menos ${insightDayLabel(data.inactivityDays)}.`;
      document.getElementById('insightsStatus').textContent = `Atualizado em ${parseUtcDate(data.generatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.`;
      document.getElementById('insightsResults').classList.remove('hidden');
      _insightsLoadedAt = Date.now();
      _insightsDirty = false;
    } catch (e) {
      if (!isCurrent()) return;
      const error = document.getElementById('insightsError');
      error.textContent = `${e.message || 'Não foi possível consultar os insights.'} Clique em Atualizar para tentar novamente.`;
      error.classList.remove('hidden');
      document.getElementById('insightsStatus').textContent = 'Consulta não concluída.';
    } finally {
      if (_insightsRequest === request) {
        _insightsRequest = null;
        setLoading('btnInsights', false);
        document.getElementById('panel-insights').setAttribute('aria-busy', 'false');
        document.getElementById('insightsLoading').classList.add('hidden');
      }
    }
  })();
  return request.promise;
}

document.getElementById('btnInsights').addEventListener('click', () => loadInsights());
for (const prefix of INSIGHT_GROUPS) {
  document.getElementById(prefix + 'Tab').addEventListener('click', () => selectInsightGroup(prefix));
}
