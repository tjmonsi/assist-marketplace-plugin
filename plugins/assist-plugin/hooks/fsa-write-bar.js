// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Toni-Jan Keith Monserrat
// Hook entry point. ES5 syntax only: the Node version gate in lib/launch.js runs before the real
// module (impl/fsa-write-bar.js) is loaded, so an unsupported Node prints a warning instead of a SyntaxError.
// Fail-open (see lib/health.js), with one exception: a subagent Bash command that names a protected path is denied when
// the guard fails after its input was parsed. A failure to load the module lets the call proceed. Never exits 2.
"use strict";
try {
  require("./lib/launch.js").launch("fsa-write-bar", "impl/fsa-write-bar.js", __dirname);
} catch (err) {
  try {
    require("fs").writeSync(
      1,
      '{"systemMessage":"assist-plugin fsa-write-bar hook failed (launch-error); this write was not checked"}'
    );
  } catch (writeError) {
    // exit silently
  }
  process.exit(0);
}
