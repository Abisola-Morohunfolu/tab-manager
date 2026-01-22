/**
 * Chrome Storage Wrapper
 * Provides a simplified interface for chrome.storage.local
 */

const STORAGE_KEYS = {
  TABS: 'tracked_tabs',
  SETTINGS: 'user_settings',
  HISTORY: 'tab_history',
  CUSTOM_RULES: 'custom_rules'
};

const DEFAULT_SETTINGS = {
  inactivityThreshold: 30, // minutes
  enableFocusTracking: true,
  groupingMode: 'domain', // 'domain' | 'time' | 'category' | 'custom'
  autoGroupEnabled: false,
  retentionDays: 30,
  showNotifications: true
};

/**
 * Get data from storage
 * @param {string} key - Storage key
 * @returns {Promise<any>} Stored value
 */
export async function get(key) {
  const result = await chrome.storage.local.get(key);
  return result[key];
}

/**
 * Set data in storage
 * @param {string} key - Storage key
 * @param {any} value - Value to store
 * @returns {Promise<void>}
 */
export async function set(key, value) {
  await chrome.storage.local.set({ [key]: value });
}

/**
 * Remove data from storage
 * @param {string} key - Storage key
 * @returns {Promise<void>}
 */
export async function remove(key) {
  await chrome.storage.local.remove(key);
}

/**
 * Get all tracked tabs
 * @returns {Promise<Object>} Map of tabId to tab data
 */
export async function getTrackedTabs() {
  const tabs = await get(STORAGE_KEYS.TABS);
  return tabs || {};
}

/**
 * Save tracked tabs
 * @param {Object} tabs - Map of tabId to tab data
 * @returns {Promise<void>}
 */
export async function saveTrackedTabs(tabs) {
  await set(STORAGE_KEYS.TABS, tabs);
}

/**
 * Get user settings
 * @returns {Promise<Object>} User settings
 */
export async function getSettings() {
  const settings = await get(STORAGE_KEYS.SETTINGS);
  return { ...DEFAULT_SETTINGS, ...settings };
}

/**
 * Save user settings
 * @param {Object} settings - Settings to save
 * @returns {Promise<void>}
 */
export async function saveSettings(settings) {
  const current = await getSettings();
  await set(STORAGE_KEYS.SETTINGS, { ...current, ...settings });
}

/**
 * Get tab history for summaries
 * @returns {Promise<Array>} Historical tab data
 */
export async function getHistory() {
  const history = await get(STORAGE_KEYS.HISTORY);
  return history || [];
}

/**
 * Add entry to history
 * @param {Object} entry - History entry
 * @returns {Promise<void>}
 */
export async function addToHistory(entry) {
  const history = await getHistory();
  const settings = await getSettings();

  // Add new entry
  history.push({
    ...entry,
    recordedAt: Date.now()
  });

  // Clean old entries
  const cutoff = Date.now() - (settings.retentionDays * 24 * 60 * 60 * 1000);
  const filtered = history.filter(h => h.recordedAt > cutoff);

  await set(STORAGE_KEYS.HISTORY, filtered);
}

/**
 * Get custom grouping rules
 * @returns {Promise<Array>} Custom rules
 */
export async function getCustomRules() {
  const rules = await get(STORAGE_KEYS.CUSTOM_RULES);
  return rules || [];
}

/**
 * Save custom grouping rules
 * @param {Array} rules - Custom rules array
 * @returns {Promise<void>}
 */
export async function saveCustomRules(rules) {
  await set(STORAGE_KEYS.CUSTOM_RULES, rules);
}

/**
 * Clear all extension data
 * @returns {Promise<void>}
 */
export async function clearAll() {
  await chrome.storage.local.clear();
}

/**
 * Get storage usage stats
 * @returns {Promise<Object>} Storage stats
 */
export async function getStorageStats() {
  const bytesInUse = await chrome.storage.local.getBytesInUse();
  return {
    bytesInUse,
    bytesInUseFormatted: formatBytes(bytesInUse)
  };
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export { STORAGE_KEYS, DEFAULT_SETTINGS };
