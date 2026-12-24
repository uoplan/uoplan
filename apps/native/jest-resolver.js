const { ownVersion, takesFromApp } = require("./site-files.js");

module.exports = (name, options) => {
  const basedir = takesFromApp(options.basedir, name) ? __dirname : options.basedir;
  return ownVersion(options.defaultResolver(name, { ...options, basedir }));
};
