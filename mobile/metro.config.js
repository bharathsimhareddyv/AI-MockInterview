// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The 3D mentor avatars ship as offline assets: the WebView engine (.html)
// and the avatar models (.glb).
config.resolver.assetExts.push("html", "glb");

// expo-secure-store has no web implementation; on web only, use a
// localStorage-backed stand-in so the app can be previewed in a browser.
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "expo-secure-store") {
    return { type: "sourceFile", filePath: path.join(__dirname, "tools", "secure-store.web.js") };
  }
  return (defaultResolve ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
