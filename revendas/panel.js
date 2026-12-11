const TAB_IDS = ['admin', 'list', 'insights', 'finance'];
const drawerToggle = document.getElementById('pricingDrawerToggle');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebarClose = document.getElementById('sidebarClose');
const pricingSidebar = document.getElementById('pricingSidebar');
const desktopLayout = matchMedia('(min-width: 1024px)');

function syncPricingDrawer(restoreFocus = true) {
  const isOpen = drawerToggle.checked && !desktopLayout.matches;
  sidebarToggle.setAttribute('aria-expanded', String(isOpen));
  document.getElementById('panelHeader').inert = isOpen;
  document.getElementById('contentArea').inert = isOpen;
  pricingSidebar.inert = !desktopLayout.matches && !isOpen;
  if (isOpen) sidebarClose.focus();
  else if (restoreFocus) sidebarToggle.focus();
}

function switchTab(t) {
  document.querySelectorAll('#panelTabs .tab').forEach((b, i) => {
    const selected = TAB_IDS[i] === t;
    b.classList.toggle('tab-active', selected);
    b.setAttribute('aria-selected', String(selected));
    b.tabIndex = selected ? 0 : -1;
  });
  TAB_IDS.forEach(id => {
    const panel = document.getElementById('panel-' + id);
    if (id === t) {
      panel.classList.remove('hidden');
      panel.classList.add('block');
    } else {
      panel.classList.add('hidden');
      panel.classList.remove('block');
    }
  });
  document.getElementById('billingNotice').classList.toggle('hidden', t !== 'admin');
  if (t === 'list') doList(false);
  if (t === 'insights') loadInsights(false);
  if (t === 'finance' && !_financesLoaded) loadFinances();
}

sidebarToggle.addEventListener('click', () => drawerToggle.click());
sidebarClose.addEventListener('click', () => drawerToggle.click());
drawerToggle.addEventListener('change', () => syncPricingDrawer());
desktopLayout.addEventListener('change', () => {
  drawerToggle.checked = false;
  syncPricingDrawer(false);
});
pricingSidebar.addEventListener('keydown', event => {
  if (event.key === 'Escape' && drawerToggle.checked) {
    event.preventDefault();
    drawerToggle.click();
  }
});
syncPricingDrawer(false);

document.querySelectorAll('[role="tablist"]').forEach(tablist => {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  tablist.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    let target;
    switch (event.key) {
      case 'ArrowLeft': target = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': target = (index + 1) % tabs.length; break;
      case 'Home': target = 0; break;
      case 'End': target = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    tabs[target].focus();
  });
});

document.getElementById('btnPanelCustomize').addEventListener('click', () => StorePanelCustomizer.open());
document.getElementById('tab-admin').addEventListener('click', () => switchTab('admin'));
document.getElementById('tab-list').addEventListener('click', () => switchTab('list'));
document.getElementById('tab-insights').addEventListener('click', () => switchTab('insights'));
document.getElementById('tab-finance').addEventListener('click', () => switchTab('finance'));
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
initFinanceDates();
loadToken();
updateCalc();
updateCreateCost();
