/**
 * URL Categorizer Module
 * Auto-categorizes URLs into predefined categories
 */

import { extractDomain } from './utils.js';

// Category definitions with domain patterns
const CATEGORIES = {
  social: {
    label: 'Social Media',
    color: '#E91E63',
    domains: [
      'facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'linkedin.com',
      'reddit.com', 'tiktok.com', 'snapchat.com', 'pinterest.com', 'tumblr.com',
      'discord.com', 'mastodon.social', 'threads.net', 'bsky.app'
    ]
  },
  work: {
    label: 'Work & Productivity',
    color: '#2196F3',
    domains: [
      'slack.com', 'notion.so', 'asana.com', 'trello.com', 'monday.com',
      'jira.atlassian.com', 'confluence.atlassian.com', 'basecamp.com',
      'clickup.com', 'airtable.com', 'figma.com', 'miro.com',
      'docs.google.com', 'sheets.google.com', 'slides.google.com',
      'office.com', 'outlook.com', 'teams.microsoft.com'
    ]
  },
  dev: {
    label: 'Development',
    color: '#4CAF50',
    domains: [
      'github.com', 'gitlab.com', 'bitbucket.org', 'stackoverflow.com',
      'npmjs.com', 'pypi.org', 'hub.docker.com', 'vercel.com',
      'netlify.com', 'aws.amazon.com', 'console.cloud.google.com',
      'portal.azure.com', 'codepen.io', 'codesandbox.io', 'replit.com',
      'developer.mozilla.org', 'w3schools.com', 'caniuse.com'
    ]
  },
  entertainment: {
    label: 'Entertainment',
    color: '#FF9800',
    domains: [
      'youtube.com', 'netflix.com', 'hulu.com', 'disneyplus.com',
      'primevideo.com', 'hbomax.com', 'twitch.tv', 'spotify.com',
      'soundcloud.com', 'apple.com/music', 'pandora.com',
      'crunchyroll.com', 'funimation.com', 'vimeo.com'
    ]
  },
  shopping: {
    label: 'Shopping',
    color: '#9C27B0',
    domains: [
      'amazon.com', 'ebay.com', 'walmart.com', 'target.com', 'bestbuy.com',
      'etsy.com', 'aliexpress.com', 'shopify.com', 'wish.com',
      'newegg.com', 'costco.com', 'homedepot.com', 'lowes.com'
    ]
  },
  news: {
    label: 'News & Media',
    color: '#607D8B',
    domains: [
      'news.google.com', 'cnn.com', 'bbc.com', 'nytimes.com', 'wsj.com',
      'theguardian.com', 'reuters.com', 'apnews.com', 'npr.org',
      'washingtonpost.com', 'forbes.com', 'bloomberg.com',
      'techcrunch.com', 'theverge.com', 'wired.com', 'arstechnica.com'
    ]
  },
  finance: {
    label: 'Finance',
    color: '#795548',
    domains: [
      'chase.com', 'bankofamerica.com', 'wellsfargo.com', 'paypal.com',
      'venmo.com', 'robinhood.com', 'coinbase.com', 'binance.com',
      'mint.com', 'personalcapital.com', 'creditkarma.com',
      'yahoo.com/finance', 'finance.google.com', 'tradingview.com'
    ]
  },
  education: {
    label: 'Education',
    color: '#00BCD4',
    domains: [
      'coursera.org', 'udemy.com', 'edx.org', 'khanacademy.org',
      'skillshare.com', 'linkedin.com/learning', 'udacity.com',
      'codecademy.com', 'freecodecamp.org', 'pluralsight.com',
      'brilliant.org', 'duolingo.com', 'quizlet.com'
    ]
  },
  email: {
    label: 'Email',
    color: '#F44336',
    domains: [
      'mail.google.com', 'outlook.live.com', 'mail.yahoo.com',
      'proton.me', 'icloud.com/mail', 'zoho.com/mail',
      'fastmail.com', 'tutanota.com'
    ]
  }
};

/**
 * Categorize a URL
 * @param {string} url - URL to categorize
 * @returns {string|null} Category key or null
 */
export function categorizeUrl(url) {
  if (!url) return null;

  const domain = extractDomain(url);
  if (!domain) return null;

  for (const [categoryKey, categoryData] of Object.entries(CATEGORIES)) {
    for (const catDomain of categoryData.domains) {
      if (domain === catDomain || domain.endsWith('.' + catDomain)) {
        return categoryKey;
      }
    }
  }

  return null;
}

/**
 * Get category info
 * @param {string} categoryKey - Category key
 * @returns {Object|null} Category info
 */
export function getCategoryInfo(categoryKey) {
  return CATEGORIES[categoryKey] || null;
}

/**
 * Get all categories
 * @returns {Object} All category definitions
 */
export function getAllCategories() {
  return CATEGORIES;
}

/**
 * Categorize multiple URLs
 * @param {Array<string>} urls - Array of URLs
 * @returns {Object} Map of category to URLs
 */
export function categorizeUrls(urls) {
  const result = {};

  for (const url of urls) {
    const category = categorizeUrl(url) || 'uncategorized';
    if (!result[category]) {
      result[category] = [];
    }
    result[category].push(url);
  }

  return result;
}

/**
 * Add custom domain to category (runtime only)
 * @param {string} domain - Domain to add
 * @param {string} categoryKey - Category key
 * @returns {boolean} Success
 */
export function addDomainToCategory(domain, categoryKey) {
  if (!CATEGORIES[categoryKey]) return false;

  if (!CATEGORIES[categoryKey].domains.includes(domain)) {
    CATEGORIES[categoryKey].domains.push(domain);
  }
  return true;
}

export { CATEGORIES };
