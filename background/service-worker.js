/**
 * Background Service Worker
 * Handles tab events and periodic inactivity checks
 */

import {
  onTabCreated,
  onTabActivated,
  onTabUpdated,
  onTabRemoved,
  checkInactiveTabs,
  syncWithChromeTabs,
  getTabStats
} from '../lib/tab-tracker.js';
import { getSettings } from '../lib/storage.js';
import { groupTabs, createChromeTabGroups } from '../lib/grouping.js';

const ALARM_NAME = 'check-inactive-tabs';
const CHECK_INTERVAL_MINUTES = 1;

// Initialize extension
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Tab Manager installed:', details.reason);

  // Sync with existing tabs
  await syncWithChromeTabs();

  // Set up periodic alarm
  await chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: CHECK_INTERVAL_MINUTES
  });
});

// Handle extension startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('Tab Manager started');
  await syncWithChromeTabs();
});

// Tab event listeners
chrome.tabs.onCreated.addListener(async (tab) => {
  await onTabCreated(tab);
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await onTabActivated(activeInfo.tabId);
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.title) {
    await onTabUpdated(tabId, changeInfo, tab);
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await onTabRemoved(tabId);
});

// Window focus change - update active tab
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, windowId });
    if (activeTab?.id) {
      await onTabActivated(activeTab.id);
    }
  } catch (error) {
    console.error('Error handling window focus:', error);
  }
});

// Periodic inactivity check
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await performInactivityCheck();
  }
});

/**
 * Perform inactivity check and optionally auto-group
 */
async function performInactivityCheck() {
  const inactiveTabs = await checkInactiveTabs();
  const settings = await getSettings();

  const inactiveCount = Object.keys(inactiveTabs).length;

  // Update badge with inactive count
  if (inactiveCount > 0) {
    await chrome.action.setBadgeText({ text: inactiveCount.toString() });
    await chrome.action.setBadgeBackgroundColor({ color: '#FF5722' });
  } else {
    await chrome.action.setBadgeText({ text: '' });
  }

  // Auto-group if enabled
  if (settings.autoGroupEnabled && inactiveCount > 0) {
    const tabArray = Object.values(inactiveTabs);
    const groups = await groupTabs(tabArray, settings.groupingMode);
    await createChromeTabGroups(groups);
  }
}

// Message handling for popup/options/dashboard communication
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // Keep channel open for async response
});

/**
 * Handle messages from UI components
 * @param {Object} message - Message object
 * @returns {Promise<any>} Response
 */
async function handleMessage(message) {
  switch (message.type) {
    case 'GET_INACTIVE_TABS':
      return await checkInactiveTabs();

    case 'GET_TAB_STATS':
      return await getTabStats();

    case 'GROUP_TABS':
      const settings = await getSettings();
      const inactiveTabs = await checkInactiveTabs();
      const tabArray = Object.values(inactiveTabs);
      return await groupTabs(tabArray, message.mode || settings.groupingMode);

    case 'CREATE_TAB_GROUPS':
      const groups = message.groups;
      await createChromeTabGroups(groups);
      return { success: true };

    case 'CLOSE_TAB':
      await chrome.tabs.remove(message.tabId);
      await onTabRemoved(message.tabId);
      return { success: true };

    case 'CLOSE_TABS':
      for (const tabId of message.tabIds) {
        await chrome.tabs.remove(tabId);
        await onTabRemoved(tabId);
      }
      return { success: true };

    case 'ACTIVATE_TAB':
      await chrome.tabs.update(message.tabId, { active: true });
      const tab = await chrome.tabs.get(message.tabId);
      await chrome.windows.update(tab.windowId, { focused: true });
      return { success: true };

    case 'SYNC_TABS':
      await syncWithChromeTabs();
      return { success: true };

    default:
      return { error: 'Unknown message type' };
  }
}
