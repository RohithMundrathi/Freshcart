const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The admin web app (Next.js) lives in this repo but is not part of the mobile bundle: keep Metro from crawling it.
// The class matches both path separators (Windows uses a backslash).
config.resolver.blockList = [].concat(config.resolver.blockList ?? [], [/[\\/]freshkart-admin[\\/].*/]);

module.exports = config;
