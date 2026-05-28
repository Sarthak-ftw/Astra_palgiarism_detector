const crypto = require("crypto");
const config = require("../config/default.json");

class FingerprintCache {
  constructor() {
    this.cache = new Map();
    this.ttl = config.cacheTTL || 3600000; // 1 hour default
  }

  /**
   * Generates a unique key based on preprocessed code, language, and config params.
   */
  generateKey(preprocessedCode, language, params = {}) {
    const type = params.type || "token";
    const paramStr = JSON.stringify({
      k: params.k || config.k,
      w: params.w || config.w,
      astK: params.astK || config.astK,
      astW: params.astW || config.astW,
    });
    
    return crypto
      .createHash("sha256")
      .update(`${preprocessedCode}_${language.toLowerCase()}_${type}_${paramStr}`)
      .digest("hex");
  }

  /**
   * Retrieves cached fingerprints if not expired.
   */
  get(key) {
    if (!this.cache.has(key)) return null;

    const entry = this.cache.get(key);
    const now = Date.now();

    if (now - entry.timestamp > this.ttl) {
      this.cache.delete(key); // Evict expired entry
      return null;
    }

    return entry.data;
  }

  /**
   * Stores fingerprints in the cache with the current timestamp.
   */
  set(key, data) {
    // Proactive eviction of expired entries if size grows
    if (this.cache.size > 1000) {
      this.prune();
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  /**
   * Prunes all expired cache entries.
   */
  prune() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }

  clear() {
    this.cache.clear();
  }
}

module.exports = new FingerprintCache();
