const fs = require("fs");
const path = require("path");

const root = "tests/_build/lib";
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.name.endsWith(".js")) {
      let s = fs.readFileSync(p, "utf8");
      let changed = false;
      s = s.replace(/require\("@\/lib\/types"\)/g, () => { changed = true; return "require(\"../../types\")"; });
      s = s.replace(/require\("@\/lib\/editing\/presets"\)/g, () => { changed = true; return "require(\"../editing/presets\")"; });
      s = s.replace(/require\("@\/types"\)/g, () => { changed = true; return "require(\"../../types\")"; });
      if (changed) fs.writeFileSync(p, s, "utf8");
    }
  }
}
walk(root);
console.log("patched requires");
