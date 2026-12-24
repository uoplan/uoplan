// Metro loads this file with `require`, so it stays CommonJS.
const { getDefaultConfig } = require("expo/metro-config") as typeof import("expo/metro-config");
const { ownVersion, takesFromApp } = require("./site-files.js") as {
  ownVersion: (file: string) => string;
  takesFromApp: (importer: string, name: string) => boolean;
};

const config = getDefaultConfig(__dirname);

config.resolver = {
  ...config.resolver,
  // The timetable engine, for the web version used while developing.
  assetExts: [...(config.resolver?.assetExts ?? []), "wasm"],
  resolveRequest: (context, name, platform) => {
    const from = takesFromApp(context.originModulePath, name)
      ? { ...context, originModulePath: __filename }
      : context;
    const found = context.resolveRequest(from, name, platform);
    return found.type === "sourceFile" ? { ...found, filePath: ownVersion(found.filePath) } : found;
  },
};

module.exports = config;
