/**
 * Dashboard Script
 * Full dashboard with stats, charts, and history
 */

import { formatRelativeTime, formatDuration, getTimePeriod } from '../lib/utils.js';
import { getHistory, getSettings } from '../lib/storage.js';
import { getAllCategories, getCategoryInfo } from '../lib/categorizer.js';

// DOM Elements
const elements = {
  // Navigation
  navItems: document.querySelectorAll('.nav-item[data-view]'),
  views: document.querySelectorAll('.view'),

  // Stats
  statTotalTabs: document.getElementById('statTotalTabs'),
  statInactiveTabs: document.getElementById('statInactiveTabs'),
  statAvgInactive: document.getElementById('statAvgInactive'),
  statDomains: document.getElementById('statDomains'),

  // Charts
  categoryChart: document.getElementById('categoryChart'),
  domainChart: document.getElementById('domainChart'),

  // Lists
  recentInactive: document.getElementById('recentInactive'),
  allTabsList: document.getElementById('allTabsList'),
  historyList: document.getElementById('historyList'),

  // Insights
  insightsSummary: document.getElementById('insightsSummary'),
  insightsPatterns: document.getElementById('insightsPatterns'),

  // Controls
  refreshBtn: document.getElementById('refreshBtn'),
  tabsGroupMode: document.getElementById('tabsGroupMode'),
  tabSearch: document.getElementById('tabSearch'),
  exportHistory: document.getElementById('exportHistory'),
  openOptions: document.getElementById('openOptions')
};

// State
let allTabs = {};
let tabStats = {};

/**
 * Initialize dashboard
 */
async function init() {
  setupNavigation();
  setupEventListeners();
  await loadData();
}

/**
 * Set up navigation
 */
function setupNavigation() {
  elements.navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const view = item.dataset.view;
      switchView(view);
    });
  });
}

/**
 * Switch to a view
 */
function switchView(viewName) {
  // Update nav
  elements.navItems.forEach(item => {
    item.classList.toggle('active', item.dataset.view === viewName);
  });

  // Update views
  elements.views.forEach(view => {
    view.classList.toggle('active', view.id === `${viewName}View`);
  });
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Refresh button
  elements.refreshBtn.addEventListener('click', loadData);

  // Tab search
  elements.tabSearch.addEventListener('input', filterTabs);

  // Group mode change
  elements.tabsGroupMode.addEventListener('change', renderAllTabs);

  // Export history
  elements.exportHistory.addEventListener('click', exportHistoryData);

  // Open options
  elements.openOptions.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}

/**
 * Load all data
 */
async function loadData() {
  try {
    // Get stats from background
    tabStats = await chrome.runtime.sendMessage({ type: 'GET_TAB_STATS' });
    allTabs = await chrome.runtime.sendMessage({ type: 'GET_INACTIVE_TABS' });

    updateStats();
    renderCategoryChart();
    renderDomainChart();
    renderRecentInactive();
    renderAllTabs();
    await renderHistory();
    await renderInsights();
  } catch (error) {
    console.error('Failed to load data:', error);
  }
}

/**
 * Update stats display
 */
function updateStats() {
  elements.statTotalTabs.textContent = tabStats.totalTabs || 0;
  elements.statInactiveTabs.textContent = tabStats.inactiveTabs || 0;
  elements.statAvgInactive.textContent = formatDuration(tabStats.avgInactiveDuration || 0);
  elements.statDomains.textContent = tabStats.domains || 0;
}

/**
 * Render category bar chart
 */
function renderCategoryChart() {
  const tabs = Object.values(allTabs);
  const categories = {};

  // Count tabs by category
  tabs.forEach(tab => {
    const cat = tab.category || 'uncategorized';
    categories[cat] = (categories[cat] || 0) + 1;
  });

  // Sort by count
  const sorted = Object.entries(categories)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const maxCount = sorted[0]?.[1] || 1;
  const allCategories = getAllCategories();

  const html = sorted.map(([cat, count]) => {
    const info = allCategories[cat] || { label: 'Uncategorized', color: '#9E9E9E' };
    const width = (count / maxCount) * 100;

    return `
      <div class="bar-item">
        <span class="bar-label" title="${info.label}">${info.label}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${width}%; background: ${info.color}">
            ${width > 20 ? count : ''}
          </div>
        </div>
        <span class="bar-value">${count}</span>
      </div>
    `;
  }).join('');

  elements.categoryChart.innerHTML = html || '<div class="empty-state">No data available</div>';
}

/**
 * Render domain bar chart
 */
function renderDomainChart() {
  const tabs = Object.values(allTabs);
  const domains = {};

  // Count tabs by domain
  tabs.forEach(tab => {
    const domain = tab.domain || 'unknown';
    domains[domain] = (domains[domain] || 0) + 1;
  });

  // Sort by count
  const sorted = Object.entries(domains)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const maxCount = sorted[0]?.[1] || 1;
  const colors = ['#2196F3', '#4CAF50', '#FF9800', '#E91E63', '#9C27B0', '#00BCD4'];

  const html = sorted.map(([domain, count], i) => {
    const width = (count / maxCount) * 100;

    return `
      <div class="bar-item">
        <span class="bar-label" title="${domain}">${domain}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${width}%; background: ${colors[i % colors.length]}">
            ${width > 20 ? count : ''}
          </div>
        </div>
        <span class="bar-value">${count}</span>
      </div>
    `;
  }).join('');

  elements.domainChart.innerHTML = html || '<div class="empty-state">No data available</div>';
}

/**
 * Render recent inactive tabs
 */
function renderRecentInactive() {
  const tabs = Object.values(allTabs)
    .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
    .slice(0, 5);

  if (tabs.length === 0) {
    elements.recentInactive.innerHTML = '<div class="empty-state">No inactive tabs</div>';
    return;
  }

  elements.recentInactive.innerHTML = tabs.map(tab => renderTabItem(tab)).join('');
}

/**
 * Render all tabs view
 */
async function renderAllTabs() {
  const mode = elements.tabsGroupMode.value;
  const groups = await chrome.runtime.sendMessage({ type: 'GROUP_TABS', mode });

  const html = Object.entries(groups).map(([key, group]) => `
    <div class="tab-group-section">
      <div class="group-header" onclick="toggleGroup(this)">
        <span class="group-color" style="background: ${group.color}"></span>
        <span class="group-name">${escapeHtml(group.label)}</span>
        <span class="group-count">${group.tabs.length}</span>
        <svg class="group-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
      <div class="group-tabs">
        ${group.tabs.map(tab => renderTabItem(tab)).join('')}
      </div>
    </div>
  `).join('');

  elements.allTabsList.innerHTML = html || '<div class="empty-state">No tabs to display</div>';
}

/**
 * Filter tabs by search query
 */
function filterTabs() {
  const query = elements.tabSearch.value.toLowerCase();
  const items = elements.allTabsList.querySelectorAll('.tab-item');

  items.forEach(item => {
    const title = item.querySelector('.tab-title')?.textContent.toLowerCase() || '';
    const url = item.querySelector('.tab-url')?.textContent.toLowerCase() || '';
    const matches = title.includes(query) || url.includes(query);
    item.style.display = matches ? 'flex' : 'none';
  });
}

/**
 * Render history
 */
async function renderHistory() {
  const history = await getHistory();
  const sorted = history.sort((a, b) => b.closedAt - a.closedAt).slice(0, 50);

  if (sorted.length === 0) {
    elements.historyList.innerHTML = '<div class="empty-state">No history yet</div>';
    return;
  }

  elements.historyList.innerHTML = sorted.map(item => {
    const faviconUrl = item.url ? `https://www.google.com/s2/favicons?domain=${item.domain}&sz=32` : '';

    return `
      <div class="history-item">
        <img class="favicon" src="${faviconUrl}" alt="" onerror="this.style.display='none'">
        <div class="history-info">
          <div class="history-title">${escapeHtml(item.title)}</div>
          <div class="history-url">${escapeHtml(item.url)}</div>
        </div>
        <div class="history-meta">
          <div>Closed ${formatRelativeTime(item.closedAt)}</div>
          <div>Open for ${formatDuration(item.totalDuration)}</div>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Render insights
 */
async function renderInsights() {
  const history = await getHistory();
  const tabs = Object.values(allTabs);

  // Summary insights
  const totalHistoryTabs = history.length;
  const avgDuration = history.length > 0
    ? history.reduce((sum, h) => sum + h.totalDuration, 0) / history.length
    : 0;

  const topCategory = getMostCommon(tabs.map(t => t.category).filter(Boolean));
  const topDomain = getMostCommon(tabs.map(t => t.domain).filter(Boolean));

  elements.insightsSummary.innerHTML = `
    <p>You have <strong>${tabStats.inactiveTabs}</strong> inactive tabs out of <strong>${tabStats.totalTabs}</strong> total.</p>
    <p>Average tab lifetime: <strong>${formatDuration(avgDuration)}</strong></p>
    <p>Tabs closed in history: <strong>${totalHistoryTabs}</strong></p>
  `;

  // Pattern insights
  const categoryInfo = getCategoryInfo(topCategory);
  elements.insightsPatterns.innerHTML = `
    <p>Your most visited category is <strong>${categoryInfo?.label || 'Unknown'}</strong>.</p>
    <p>Top domain: <strong>${topDomain || 'N/A'}</strong></p>
    <p>You have tabs from <strong>${tabStats.domains}</strong> unique domains.</p>
  `;
}

/**
 * Export history as JSON
 */
async function exportHistoryData() {
  const history = await getHistory();
  const data = JSON.stringify(history, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `tab-history-${new Date().toISOString().split('T')[0]}.json`;
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Render a tab item
 */
function renderTabItem(tab) {
  const faviconUrl = tab.url ? `https://www.google.com/s2/favicons?domain=${tab.domain}&sz=32` : '';

  return `
    <div class="tab-item" data-tab-id="${tab.tabId}">
      <img class="favicon" src="${faviconUrl}" alt="" onerror="this.style.display='none'">
      <div class="tab-info">
        <div class="tab-title" title="${escapeHtml(tab.title)}">${escapeHtml(tab.title)}</div>
        <div class="tab-url" title="${escapeHtml(tab.url)}">${escapeHtml(tab.domain)}</div>
      </div>
      <div class="tab-time">${formatRelativeTime(tab.lastActiveAt)}</div>
      <div class="tab-actions">
        <button onclick="activateTab(${tab.tabId})" title="Go to tab" class="btn btn-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </button>
        <button onclick="closeTab(${tab.tabId})" title="Close tab" class="btn btn-icon">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>
  `;
}

/**
 * Get most common item in array
 */
function getMostCommon(arr) {
  if (arr.length === 0) return null;

  const counts = {};
  arr.forEach(item => {
    counts[item] = (counts[item] || 0) + 1;
  });

  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Toggle group collapse
 */
window.toggleGroup = function(header) {
  const section = header.closest('.tab-group-section');
  section.classList.toggle('collapsed');
};

/**
 * Activate tab
 */
window.activateTab = async function(tabId) {
  await chrome.runtime.sendMessage({ type: 'ACTIVATE_TAB', tabId });
};

/**
 * Close tab
 */
window.closeTab = async function(tabId) {
  await chrome.runtime.sendMessage({ type: 'CLOSE_TAB', tabId });
  await loadData();
};

/**
 * Escape HTML
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
