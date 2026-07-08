const StorageHelper = {
  async getAll() {
    const { configs = [] } = await chrome.storage.local.get("configs");
    return configs;
  },

  async save(configs) {
    await chrome.storage.local.set({ configs });
  },

  async add(config) {
    const configs = await this.getAll();
    config.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    configs.push(config);
    await this.save(configs);
    return config;
  },

  async update(id, updated) {
    const configs = await this.getAll();
    const idx = configs.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    configs[idx] = { ...configs[idx], ...updated, id };
    await this.save(configs);
    return configs[idx];
  },

  async remove(id) {
    const configs = await this.getAll();
    await this.save(configs.filter((c) => c.id !== id));
  },

  findMatch(configs, url) {
    try {
      new URL(url);
    } catch {
      return null;
    }
    const urlWithoutTrailingSlash = url.replace(/\/$/, "");
    return configs.find((c) => {
      const pattern = c.urlPattern;
      if (pattern.includes("*")) {
        const regex = new RegExp(
          "^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
        );
        return regex.test(url);
      }
      const patternWithoutTrailingSlash = pattern.replace(/\/$/, "");
      return patternWithoutTrailingSlash.includes(urlWithoutTrailingSlash);
      // try {
      //   const parsedUrl = new URL(url);
      //   const parsedPattern = new URL(pattern);
      //   return parsedUrl.hostname === parsedPattern.hostname;
      // } catch {
      //   return url.includes(pattern);
      // }
    });
  },
};
