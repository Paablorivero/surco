const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist");
fs.cpSync(path.join(root, "web"), output, { recursive: true });
fs.writeFileSync(path.join(output, "js/config.js"), "const localServices = false;\n");
console.log("Versión estática preparada en", output);
