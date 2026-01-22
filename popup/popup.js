/**
 * Popup Script
 * Handles the popup UI interactions
 */

import { formatRelativeTime } from '../lib/utils.js';
import { getSettings } from '../lib/storage.js';

// DOM Elements
const elements = {
  inactiveCount: document.getElementById('inactiveCount'),
  totalCount: document.getElementById('totalCount'),
  domainCount: document.getElementById('domainCount'),
  groupMode: document.getElementById('groupMode'),
  groupNow: document.getElementById('groupNow'),
  tabGroups: document.getElementById('tabGroups'),
  emptyState: document.getElementById('emptyState'),
  closeAllInactive: document.getElementById('closeAllInactive'),
  openDashboard: document.getElementById('openDashboard'),
  openOptions: document.getElementById('openOptions')
};

// State
let currentGroups = {};

/**
 * Initialize popup
 */
async function init() {
  // Load user settings
  const settings = await getSettings();
  elements.groupMode.value = settings.groupingMode;

  // Load and display tabs
  await loadTabs();

  // Set up event listeners
  setupEventListeners();
}

/**
 * Load tabs from background
 */
async function loadTabs() {
  try {
    // Get stats
    const stats = await chrome.runtime.sendMessage({ type: 'GET_TAB_STATS' });
    updateStats(stats);

    // Get grouped tabs
    const groups = await chrome.runtime.sendMessage({
      type: 'GROUP_TABS',
      mode: elements.groupMode.value
    });

    currentGroups = groups;
    renderGroups(groups);
  } catch (error) {
    console.error('Failed to load tabs:', error);
    elements.tabGroups.innerHTML = '<div class="empty-state"><p>Failed to load tabs</p></div>';
  }
}

/**
 * Update stats display
 */
function updateStats(stats) {
  elements.inactiveCount.textContent = stats.inactiveTabs;
  elements.totalCount.textContent = stats.totalTabs;
  elements.domainCount.textContent = stats.domains;

  // Show/hide close all button
  elements.closeAllInactive.disabled = stats.inactiveTabs === 0;
}

/**
 * Render tab groups
 */
function renderGroups(groups) {
  const groupEntries = Object.entries(groups);

  if (groupEntries.length === 0) {
    elements.tabGroups.classList.add('hidden');
    elements.emptyState.classList.remove('hidden');
    return;
  }

  elements.tabGroups.classList.remove('hidden');
  elements.emptyState.classList.add('hidden');

  const html = groupEntries.map(([key, group]) => `
    <div class="tab-group" data-group="${key}">
      <div class="group-header" onclick="toggleGroup('${key}')">
        <span class="group-color" style="background-color: ${group.color}"></span>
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

  elements.tabGroups.innerHTML = html;
}

/**
 * Render a single tab item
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
        <button onclick="activateTab(${tab.tabId})" title="Go to tab">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </button>
        <button class="close" onclick="closeTab(${tab.tabId})" title="Close tab">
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
 * Set up event listeners
 */
function setupEventListeners() {
  // Group mode change
  elements.groupMode.addEventListener('change', async () => {
    await loadTabs();
  });

  // Group now button
  elements.groupNow.addEventListener('click', async () => {
    elements.groupNow.disabled = true;
    try {
      await chrome.runtime.sendMessage({
        type: 'CREATE_TAB_GROUPS',
        groups: currentGroups
      });
      // Reload to show updated state
      await loadTabs();
    } finally {
      elements.groupNow.disabled = false;
    }
  });

  // Close all inactive
  elements.closeAllInactive.addEventListener('click', async () => {
    if (!confirm('Close all inactive tabs?')) return;

    const allTabIds = Object.values(currentGroups)
      .flatMap(g => g.tabs)
      .map(t => t.tabId);

    if (allTabIds.length > 0) {
      await chrome.runtime.sendMessage({
        type: 'CLOSE_TABS',
        tabIds: allTabIds
      });
      await loadTabs();
    }
  });

  // Open dashboard
  elements.openDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
  });

  // Open options
  elements.openOptions.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });
}

/**
 * Toggle group collapse state
 */
window.toggleGroup = function(groupKey) {
  const groupEl = document.querySelector(`[data-group="${groupKey}"]`);
  if (groupEl) {
    groupEl.classList.toggle('collapsed');
  }
};

/**
 * Activate a tab
 */
window.activateTab = async function(tabId) {
  await chrome.runtime.sendMessage({ type: 'ACTIVATE_TAB', tabId });
  window.close();
};

/**
 * Close a tab
 */
window.closeTab = async function(tabId) {
  await chrome.runtime.sendMessage({ type: 'CLOSE_TAB', tabId });
  await loadTabs();
};

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
