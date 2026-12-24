/**
 * The app uses the website's own files for what is not about drawing: dates,
 * filters, what a degree still needs. Two things are different for them here.
 */

const { existsSync, realpathSync } = require("node:fs");
const path = require("node:path");

const SITE = path.join(__dirname, "../web/src");
const TRANSCRIPT = path.join(__dirname, "../../packages/exchange/src/transcript.ts");

/**
 * Some files belong to a browser, like the one with the address. Where
 * `src/state` has a file of the same name, that one takes its place.
 */
exports.ownVersion = (file) => {
  // A web view reads PDFs here, so only the part that makes sense of the text is needed.
  // Metro gives the path of the link in node_modules.
  if (file.endsWith("transcript.ts") && realpathSync(file) === TRANSCRIPT)
    return file.replace("transcript.ts", "transcriptText.ts");
  if (path.dirname(file) !== path.join(SITE, "app")) return file;
  const own = path.join(__dirname, "src/state", path.basename(file));
  return existsSync(own) ? own : file;
};

/** Packages must come from the app, so that there is only one React. */
exports.takesFromApp = (importer, name) => importer.startsWith(SITE) && !name.startsWith(".");
