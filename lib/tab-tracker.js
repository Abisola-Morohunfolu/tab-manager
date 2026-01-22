/**
 * Tab Tracker Module
 * Handles tracking of tab activity and inactivity detection
 */

import { extractDomain } from './utils.js';
import { getTrackedTabs, saveTrackedTabs, getSettings, addToHistory } from './storage.js';
import { categorizeUrl } from './categorizer.js';

/**
 * Create a new tab tracking entry
 * @param {chrome.tabs.Tab} tab - Chrome tab object
 * @returns {Object} Tab tracking data
 */
export function createTabEntry(tab) {
  const now = Date.now();
  return {
    tabId: tab.id,
    url: tab.url || '',
    title: tab.title || 'Untitled',
    domain: extractDomain(tab.url || ''),
    createdAt: now,
    lastActiveAt: now,
    focusCount: 1,
    isInactive: false,
    category: categorizeUrl(tab.url || ''),
    windowId: tab.windowId
  };
}

/**
 * Update tab on activation (focus)
 * @param {number} tabId - Tab ID
 * @returns {Promise<void>}
 */
export async function onTabActivated(tabId) {
  const tabs = await getTrackedTabs();

  if (tabs[tabId]) {
    tabs[tabId].lastActiveAt = Date.now();
    tabs[tabId].focusCount += 1;
    tabs[tabId].isInactive = false;
    await saveTrackedTabs(tabs);
  }
}

/**
 * Track a new tab
 * @param {chrome.tabs.Tab} tab - Chrome tab object
 * @returns {Promise<void>}
 */
export async function onTabCreated(tab) {
  if (!tab.id || isIgnoredUrl(tab.url)) return;

  const tabs = await getTrackedTabs();
  tabs[tab.id] = createTabEntry(tab);
  await saveTrackedTabs(tabs);
}

/**
 * Update tab info when URL or title changes
 * @param {number} tabId - Tab ID
 * @param {Object} changeInfo - Change info from Chrome
 * @param {chrome.tabs.Tab} tab - Updated tab object
 * @returns {Promise<void>}
 */
export async function onTabUpdated(tabId, changeInfo, tab) {
  if (isIgnoredUrl(tab.url)) return;

  const tabs = await getTrackedTabs();

  if (tabs[tabId]) {
    if (changeInfo.url) {
      tabs[tabId].url = tab.url;
      tabs[tabId].domain = extractDomain(tab.url);
      tabs[tabId].category = categorizeUrl(tab.url);
    }
    if (changeInfo.title) {
      tabs[tabId].title = tab.title;
    }
    await saveTrackedTabs(tabs);
  } else if (tab.url && !isIgnoredUrl(tab.url)) {
    // Tab wasn't tracked yet (e.g., was a new tab page before)
    tabs[tabId] = createTabEntry(tab);
    await saveTrackedTabs(tabs);
  }
}

/**
 * Remove tab from tracking
 * @param {number} tabId - Tab ID
 * @returns {Promise<void>}
 */
export async function onTabRemoved(tabId) {
  const tabs = await getTrackedTabs();

  if (tabs[tabId]) {
    // Record to history before removing
    await addToHistory({
      ...tabs[tabId],
      closedAt: Date.now(),
      totalDuration: Date.now() - tabs[tabId].createdAt
    });

    delete tabs[tabId];
    await saveTrackedTabs(tabs);
  }
}

/**
 * Check all tabs for inactivity
 * @returns {Promise<Object>} Object containing inactive tabs
 */
export async function checkInactiveTabs() {
  const tabs = await getTrackedTabs();
  const settings = await getSettings();
  const thresholdMs = settings.inactivityThreshold * 60 * 1000;
  const now = Date.now();

  const inactiveTabs = {};

  for (const [tabId, tabData] of Object.entries(tabs)) {
    const isInactive = (now - tabData.lastActiveAt) > thresholdMs;

    if (isInactive !== tabData.isInactive) {
      tabs[tabId].isInactive = isInactive;
    }

    if (isInactive) {
      inactiveTabs[tabId] = tabs[tabId];
    }
  }

  await saveTrackedTabs(tabs);
  return inactiveTabs;
}

/**
 * Get all currently tracked tabs
 * @returns {Promise<Object>} All tracked tabs
 */
export async function getAllTrackedTabs() {
  return await getTrackedTabs();
}

/**
 * Get only inactive tabs
 * @returns {Promise<Array>} Array of inactive tab data
 */
export async function getInactiveTabs() {
  const tabs = await getTrackedTabs();
  return Object.values(tabs).filter(tab => tab.isInactive);
}

/**
 * Get tab statistics
 * @returns {Promise<Object>} Tab statistics
 */
export async function getTabStats() {
  const tabs = await getTrackedTabs();
  const tabArray = Object.values(tabs);

  const inactive = tabArray.filter(t => t.isInactive);
  const active = tabArray.filter(t => !t.isInactive);

  const now = Date.now();
  const inactiveDurations = inactive.map(t => now - t.lastActiveAt);

  return {
    totalTabs: tabArray.length,
    activeTabs: active.length,
    inactiveTabs: inactive.length,
    avgInactiveDuration: inactiveDurations.length > 0
      ? inactiveDurations.reduce((a, b) => a + b, 0) / inactiveDurations.length
      : 0,
    maxInactiveDuration: inactiveDurations.length > 0
      ? Math.max(...inactiveDurations)
      : 0,
    domains: [...new Set(tabArray.map(t => t.domain))].length
  };
}

/**
 * Sync tracker with current Chrome tabs
 * @returns {Promise<void>}
 */
export async function syncWithChromeTabs() {
  const chromeTabs = await chrome.tabs.query({});
  const trackedTabs = await getTrackedTabs();

  // Add any tabs that aren't tracked yet
  for (const tab of chromeTabs) {
    if (tab.id && !trackedTabs[tab.id] && !isIgnoredUrl(tab.url)) {
      trackedTabs[tab.id] = createTabEntry(tab);
    }
  }

  // Remove tracked tabs that no longer exist
  const chromeTabIds = new Set(chromeTabs.map(t => t.id));
  for (const tabId of Object.keys(trackedTabs)) {
    if (!chromeTabIds.has(parseInt(tabId))) {
      delete trackedTabs[tabId];
    }
  }

  await saveTrackedTabs(trackedTabs);
}

/**
 * Check if URL should be ignored
 * @param {string} url - URL to check
 * @returns {boolean} True if should be ignored
 */
function isIgnoredUrl(url) {
  if (!url) return true;

  const ignoredPrefixes = [
    'chrome://',
    'chrome-extension://',
    'about:',
    'edge://',
    'brave://',
    'opera://'
  ];

  return ignoredPrefixes.some(prefix => url.startsWith(prefix));
}
