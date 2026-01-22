/**
 * Options Page Script
 * Handles settings configuration
 */

import { getSettings, saveSettings, getCustomRules, saveCustomRules, getStorageStats, clearAll } from '../lib/storage.js';
import { generateId } from '../lib/utils.js';

// DOM Elements
const elements = {
  inactivityThreshold: document.getElementById('inactivityThreshold'),
  thresholdValue: document.getElementById('thresholdValue'),
  enableFocusTracking: document.getElementById('enableFocusTracking'),
  groupingMode: document.getElementById('groupingMode'),
  autoGroupEnabled: document.getElementById('autoGroupEnabled'),
  retentionDays: document.getElementById('retentionDays'),
  storageUsed: document.getElementById('storageUsed'),
  clearDataBtn: document.getElementById('clearDataBtn'),
  saveBtn: document.getElementById('saveBtn'),
  saveStatus: document.getElementById('saveStatus'),
  customRulesList: document.getElementById('customRulesList'),
  addRuleBtn: document.getElementById('addRuleBtn'),
  ruleModal: document.getElementById('ruleModal'),
  modalTitle: document.getElementById('modalTitle'),
  ruleName: document.getElementById('ruleName'),
  ruleType: document.getElementById('ruleType'),
  ruleDomains: document.getElementById('ruleDomains'),
  ruleKeywords: document.getElementById('ruleKeywords'),
  rulePattern: document.getElementById('rulePattern'),
  ruleColor: document.getElementById('ruleColor'),
  saveRuleBtn: document.getElementById('saveRuleBtn'),
  domainInput: document.getElementById('domainInput'),
  keywordInput: document.getElementById('keywordInput'),
  regexInput: document.getElementById('regexInput')
};

// State
let customRules = [];
let editingRuleId = null;

/**
 * Initialize options page
 */
async function init() {
  await loadSettings();
  await loadCustomRules();
  await updateStorageStats();
  setupEventListeners();
}

/**
 * Load settings into form
 */
async function loadSettings() {
  const settings = await getSettings();

  elements.inactivityThreshold.value = settings.inactivityThreshold;
  elements.thresholdValue.textContent = `${settings.inactivityThreshold} min`;
  elements.enableFocusTracking.checked = settings.enableFocusTracking;
  elements.groupingMode.value = settings.groupingMode;
  elements.autoGroupEnabled.checked = settings.autoGroupEnabled;
  elements.retentionDays.value = settings.retentionDays.toString();
}

/**
 * Load custom rules
 */
async function loadCustomRules() {
  customRules = await getCustomRules();
  renderCustomRules();
}

/**
 * Render custom rules list
 */
function renderCustomRules() {
  if (customRules.length === 0) {
    elements.customRulesList.innerHTML = '<div class="no-rules">No custom rules defined</div>';
    return;
  }

  const typeLabels = {
    domain: 'Domain match',
    keyword: 'Keyword match',
    regex: 'Regex pattern'
  };

  elements.customRulesList.innerHTML = customRules.map(rule => `
    <div class="rule-item" data-rule-id="${rule.id}">
      <span class="rule-color" style="background-color: ${rule.color}"></span>
      <div class="rule-info">
        <div class="rule-name">${escapeHtml(rule.name)}</div>
        <div class="rule-type">${typeLabels[rule.type]}</div>
      </div>
      <div class="rule-actions">
        <button class="btn btn-icon" onclick="editRule('${rule.id}')" title="Edit">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
        <button class="btn btn-icon" onclick="deleteRule('${rule.id}')" title="Delete">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    </div>
  `).join('');
}

/**
 * Update storage stats display
 */
async function updateStorageStats() {
  const stats = await getStorageStats();
  elements.storageUsed.textContent = `Using ${stats.bytesInUseFormatted}`;
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
  // Threshold slider
  elements.inactivityThreshold.addEventListener('input', () => {
    elements.thresholdValue.textContent = `${elements.inactivityThreshold.value} min`;
  });

  // Rule type change
  elements.ruleType.addEventListener('change', updateRuleTypeInputs);

  // Add rule button
  elements.addRuleBtn.addEventListener('click', () => {
    editingRuleId = null;
    elements.modalTitle.textContent = 'Add Custom Rule';
    resetRuleForm();
    elements.ruleModal.classList.remove('hidden');
  });

  // Save rule button
  elements.saveRuleBtn.addEventListener('click', saveRule);

  // Save settings button
  elements.saveBtn.addEventListener('click', saveAllSettings);

  // Clear data button
  elements.clearDataBtn.addEventListener('click', async () => {
    if (!confirm('This will delete all extension data including tab history. Are you sure?')) {
      return;
    }

    await clearAll();
    await loadSettings();
    await loadCustomRules();
    await updateStorageStats();
    showSaveStatus('All data cleared');
  });
}

/**
 * Update rule form based on type
 */
function updateRuleTypeInputs() {
  const type = elements.ruleType.value;

  elements.domainInput.classList.toggle('hidden', type !== 'domain');
  elements.keywordInput.classList.toggle('hidden', type !== 'keyword');
  elements.regexInput.classList.toggle('hidden', type !== 'regex');
}

/**
 * Reset rule form
 */
function resetRuleForm() {
  elements.ruleName.value = '';
  elements.ruleType.value = 'domain';
  elements.ruleDomains.value = '';
  elements.ruleKeywords.value = '';
  elements.rulePattern.value = '';
  elements.ruleColor.value = '#2196F3';
  updateRuleTypeInputs();
}

/**
 * Open modal to edit rule
 */
window.editRule = function(ruleId) {
  const rule = customRules.find(r => r.id === ruleId);
  if (!rule) return;

  editingRuleId = ruleId;
  elements.modalTitle.textContent = 'Edit Rule';

  elements.ruleName.value = rule.name;
  elements.ruleType.value = rule.type;
  elements.ruleColor.value = rule.color;

  if (rule.type === 'domain') {
    elements.ruleDomains.value = (rule.domains || []).join('\n');
  } else if (rule.type === 'keyword') {
    elements.ruleKeywords.value = (rule.keywords || []).join('\n');
  } else if (rule.type === 'regex') {
    elements.rulePattern.value = rule.pattern || '';
  }

  updateRuleTypeInputs();
  elements.ruleModal.classList.remove('hidden');
};

/**
 * Delete a rule
 */
window.deleteRule = async function(ruleId) {
  if (!confirm('Delete this rule?')) return;

  customRules = customRules.filter(r => r.id !== ruleId);
  await saveCustomRules(customRules);
  renderCustomRules();
  showSaveStatus('Rule deleted');
};

/**
 * Close modal
 */
window.closeModal = function() {
  elements.ruleModal.classList.add('hidden');
  resetRuleForm();
  editingRuleId = null;
};

/**
 * Save rule from modal
 */
async function saveRule() {
  const name = elements.ruleName.value.trim();
  if (!name) {
    alert('Please enter a rule name');
    return;
  }

  const type = elements.ruleType.value;
  const color = elements.ruleColor.value;

  const rule = {
    id: editingRuleId || generateId(),
    name,
    type,
    color
  };

  if (type === 'domain') {
    rule.domains = elements.ruleDomains.value
      .split('\n')
      .map(d => d.trim())
      .filter(Boolean);
  } else if (type === 'keyword') {
    rule.keywords = elements.ruleKeywords.value
      .split('\n')
      .map(k => k.trim())
      .filter(Boolean);
  } else if (type === 'regex') {
    rule.pattern = elements.rulePattern.value.trim();
    // Validate regex
    try {
      new RegExp(rule.pattern);
    } catch {
      alert('Invalid regular expression');
      return;
    }
  }

  if (editingRuleId) {
    const index = customRules.findIndex(r => r.id === editingRuleId);
    if (index !== -1) {
      customRules[index] = rule;
    }
  } else {
    customRules.push(rule);
  }

  await saveCustomRules(customRules);
  renderCustomRules();
  closeModal();
  showSaveStatus('Rule saved');
}

/**
 * Save all settings
 */
async function saveAllSettings() {
  const settings = {
    inactivityThreshold: parseInt(elements.inactivityThreshold.value),
    enableFocusTracking: elements.enableFocusTracking.checked,
    groupingMode: elements.groupingMode.value,
    autoGroupEnabled: elements.autoGroupEnabled.checked,
    retentionDays: parseInt(elements.retentionDays.value)
  };

  await saveSettings(settings);
  showSaveStatus('Settings saved!');
}

/**
 * Show save status message
 */
function showSaveStatus(message) {
  elements.saveStatus.textContent = message;
  setTimeout(() => {
    elements.saveStatus.textContent = '';
  }, 3000);
}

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
