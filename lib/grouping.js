/**
 * Grouping Strategies Module
 * Handles different ways to group inactive tabs
 */

import { getTimePeriod } from './utils.js';
import { getCategoryInfo } from './categorizer.js';
import { getCustomRules } from './storage.js';

/**
 * Group tabs by domain
 * @param {Array} tabs - Array of tab data
 * @returns {Object} Grouped tabs by domain
 */
export function groupByDomain(tabs) {
  const groups = {};

  for (const tab of tabs) {
    const domain = tab.domain || 'Unknown';
    if (!groups[domain]) {
      groups[domain] = {
        label: domain,
        color: stringToColor(domain),
        tabs: []
      };
    }
    groups[domain].tabs.push(tab);
  }

  // Sort groups by tab count
  return sortGroupsByCount(groups);
}

/**
 * Group tabs by time period
 * @param {Array} tabs - Array of tab data
 * @returns {Object} Grouped tabs by time period
 */
export function groupByTimePeriod(tabs) {
  const periodColors = {
    'Today': '#4CAF50',
    'Yesterday': '#2196F3',
    'This Week': '#FF9800',
    'Older': '#9E9E9E'
  };

  const groups = {
    'Today': { label: 'Today', color: periodColors['Today'], tabs: [] },
    'Yesterday': { label: 'Yesterday', color: periodColors['Yesterday'], tabs: [] },
    'This Week': { label: 'This Week', color: periodColors['This Week'], tabs: [] },
    'Older': { label: 'Older', color: periodColors['Older'], tabs: [] }
  };

  for (const tab of tabs) {
    const period = getTimePeriod(tab.lastActiveAt);
    groups[period].tabs.push(tab);
  }

  // Remove empty groups
  return Object.fromEntries(
    Object.entries(groups).filter(([, group]) => group.tabs.length > 0)
  );
}

/**
 * Group tabs by category
 * @param {Array} tabs - Array of tab data
 * @returns {Object} Grouped tabs by category
 */
export function groupByCategory(tabs) {
  const groups = {};

  for (const tab of tabs) {
    const categoryKey = tab.category || 'uncategorized';
    const categoryInfo = getCategoryInfo(categoryKey);

    if (!groups[categoryKey]) {
      groups[categoryKey] = {
        label: categoryInfo?.label || 'Uncategorized',
        color: categoryInfo?.color || '#9E9E9E',
        tabs: []
      };
    }
    groups[categoryKey].tabs.push(tab);
  }

  return sortGroupsByCount(groups);
}

/**
 * Group tabs by custom rules
 * @param {Array} tabs - Array of tab data
 * @returns {Promise<Object>} Grouped tabs by custom rules
 */
export async function groupByCustomRules(tabs) {
  const rules = await getCustomRules();
  const groups = {};
  const ungrouped = [];

  for (const tab of tabs) {
    let matched = false;

    for (const rule of rules) {
      if (matchesRule(tab, rule)) {
        if (!groups[rule.id]) {
          groups[rule.id] = {
            label: rule.name,
            color: rule.color || '#9E9E9E',
            tabs: []
          };
        }
        groups[rule.id].tabs.push(tab);
        matched = true;
        break; // First match wins
      }
    }

    if (!matched) {
      ungrouped.push(tab);
    }
  }

  // Add ungrouped tabs
  if (ungrouped.length > 0) {
    groups['ungrouped'] = {
      label: 'Ungrouped',
      color: '#757575',
      tabs: ungrouped
    };
  }

  return groups;
}

/**
 * Check if tab matches a custom rule
 * @param {Object} tab - Tab data
 * @param {Object} rule - Custom rule
 * @returns {boolean} True if matches
 */
function matchesRule(tab, rule) {
  switch (rule.type) {
    case 'domain':
      return rule.domains?.some(d =>
        tab.domain === d || tab.domain.endsWith('.' + d)
      );

    case 'regex':
      try {
        const regex = new RegExp(rule.pattern, 'i');
        return regex.test(tab.url) || regex.test(tab.title);
      } catch {
        return false;
      }

    case 'keyword':
      const keywords = rule.keywords || [];
      const searchText = `${tab.url} ${tab.title}`.toLowerCase();
      return keywords.some(kw => searchText.includes(kw.toLowerCase()));

    default:
      return false;
  }
}

/**
 * Group tabs using the specified strategy
 * @param {Array} tabs - Array of tab data
 * @param {string} mode - Grouping mode
 * @returns {Promise<Object>} Grouped tabs
 */
export async function groupTabs(tabs, mode) {
  switch (mode) {
    case 'domain':
      return groupByDomain(tabs);
    case 'time':
      return groupByTimePeriod(tabs);
    case 'category':
      return groupByCategory(tabs);
    case 'custom':
      return await groupByCustomRules(tabs);
    default:
      return groupByDomain(tabs);
  }
}

/**
 * Create Chrome tab groups from grouped data
 * @param {Object} groups - Grouped tabs
 * @returns {Promise<void>}
 */
export async function createChromeTabGroups(groups) {
  for (const [, group] of Object.entries(groups)) {
    if (group.tabs.length === 0) continue;

    const tabIds = group.tabs.map(t => t.tabId);

    try {
      const groupId = await chrome.tabs.group({ tabIds });
      await chrome.tabGroups.update(groupId, {
        title: group.label,
        color: chromeColorFromHex(group.color),
        collapsed: true
      });
    } catch (error) {
      console.error('Failed to create tab group:', error);
    }
  }
}

/**
 * Convert hex color to Chrome tab group color
 * @param {string} hex - Hex color
 * @returns {string} Chrome color name
 */
function chromeColorFromHex(hex) {
  const colors = {
    grey: '#9E9E9E',
    blue: '#2196F3',
    red: '#F44336',
    yellow: '#FFEB3B',
    green: '#4CAF50',
    pink: '#E91E63',
    purple: '#9C27B0',
    cyan: '#00BCD4',
    orange: '#FF9800'
  };

  let closestColor = 'grey';
  let minDistance = Infinity;

  const hexToRgb = (h) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  };

  const inputRgb = hexToRgb(hex);
  if (!inputRgb) return 'grey';

  for (const [name, colorHex] of Object.entries(colors)) {
    const rgb = hexToRgb(colorHex);
    if (!rgb) continue;

    const distance = Math.sqrt(
      Math.pow(inputRgb.r - rgb.r, 2) +
      Math.pow(inputRgb.g - rgb.g, 2) +
      Math.pow(inputRgb.b - rgb.b, 2)
    );

    if (distance < minDistance) {
      minDistance = distance;
      closestColor = name;
    }
  }

  return closestColor;
}

/**
 * Generate consistent color from string
 * @param {string} str - Input string
 * @returns {string} Hex color
 */
function stringToColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }

  const colors = [
    '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3',
    '#03A9F4', '#00BCD4', '#009688', '#4CAF50', '#8BC34A',
    '#CDDC39', '#FFC107', '#FF9800', '#FF5722', '#795548'
  ];

  return colors[Math.abs(hash) % colors.length];
}

/**
 * Sort groups by tab count (descending)
 * @param {Object} groups - Groups object
 * @returns {Object} Sorted groups
 */
function sortGroupsByCount(groups) {
  return Object.fromEntries(
    Object.entries(groups).sort((a, b) => b[1].tabs.length - a[1].tabs.length)
  );
}
