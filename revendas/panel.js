const TAB_IDS = ['admin', 'list', 'insights', 'finance'];
const panelTabs = TAB_IDS.map(id => document.getElementById('tab-' + id));

function toggleSidebar() {
  const sidebar = document.getElementById('pricingSidebar');
  const button = document.getElementById('sidebarToggle');
  const isOpen = sidebar.classList.toggle('is-open');
  button.setAttribute('aria-expanded', String(isOpen));
}

function switchTab(t) {
  TAB_IDS.forEach((id, index) => {
    const isActive = id === t;
    const tab = panelTabs[index];
    const panel = document.getElementById('panel-' + id);
    tab.classList.toggle('tab-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
    panel.classList.toggle('hidden', !isActive);
    panel.classList.toggle('block', isActive);
  });
  document.getElementById('contentScroller').scrollTop = 0;
  if (t === 'list') doList(false);
  if (t === 'insights') loadInsights(false);
  if (t === 'finance' && !_financesLoaded) loadFinances();
}

function updateSeasonGreeting() {
  const today = new Date();
  const isSeasonal = today >= new Date(2026, 11, 11) && today < new Date(2027, 0, 8);
  document.getElementById('panelSeasonGreeting').classList.toggle('hidden', !isSeasonal);
  document.getElementById('panelHeader').classList.toggle('is-seasonal', isSeasonal);
}

panelTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => switchTab(TAB_IDS[index]));
  tab.addEventListener('keydown', event => {
    let targetIndex;
    switch (event.key) {
      case 'ArrowLeft': targetIndex = (index - 1 + panelTabs.length) % panelTabs.length; break;
      case 'ArrowRight': targetIndex = (index + 1) % panelTabs.length; break;
      case 'Home': targetIndex = 0; break;
      case 'End': targetIndex = panelTabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    panelTabs[targetIndex].focus();
  });
});

document.getElementById('sidebarToggle').addEventListener('click', () => toggleSidebar());
document.getElementById('btnPanelCustomize').addEventListener('click', () => StorePanelCustomizer.open());
document.getElementById('panelEditorClose').addEventListener('click', () => StorePanelCustomizer.close());
document.getElementById('panelEditorForm').addEventListener('submit', event => StorePanelCustomizer.save(event));
document.getElementById('panelEditorTab-identity').addEventListener('click', () => StorePanelCustomizer.setTab('identity'));
document.getElementById('panelEditorTab-colors').addEventListener('click', () => StorePanelCustomizer.setTab('colors'));
document.getElementById('panelEditorTab-style').addEventListener('click', () => StorePanelCustomizer.setTab('style'));
document.getElementById('panelPreset-default').addEventListener('click', () => StorePanelCustomizer.preset('default'));
document.getElementById('panelPreset-green').addEventListener('click', () => StorePanelCustomizer.preset('green'));
document.getElementById('panelPreset-blue').addEventListener('click', () => StorePanelCustomizer.preset('blue'));
document.getElementById('panelPreset-purple').addEventListener('click', () => StorePanelCustomizer.preset('purple'));
document.getElementById('panelPreset-light').addEventListener('click', () => StorePanelCustomizer.preset('light'));
document.getElementById('panelEditorReset').addEventListener('click', () => StorePanelCustomizer.resetDraft());
document.getElementById('panelEditorCancel').addEventListener('click', () => StorePanelCustomizer.close());
document.getElementById('panelEditorBackdrop').addEventListener('click', () => StorePanelCustomizer.close());

StorePanelCustomizer.init({
  getSession: () => ({ token: document.getElementById('token').value, store: _fingerprint }),
  isAuthenticated: () => !document.getElementById('appShell').classList.contains('hidden'),
  save: panelSettings => api('/admin/stores/panel-settings', { panelSettings }),
  onSaved: () => toast('Aparência salva!')
});
updateSeasonGreeting();
initFinanceDates();
loadToken();
updateCalc();
updateCreateCost();
