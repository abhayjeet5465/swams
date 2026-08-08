const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// @tensorflow/tfjs's package.json "exports" field resolves to a Node-only
// build under Metro's newer package-exports resolution, breaking bundling
// for React Native/web. Falling back to "main"/"browser" fields (Metro's
// pre-exports behavior) resolves the RN-compatible build instead.
config.resolver.unstable_enablePackageExports = false;

module.exports = config;
