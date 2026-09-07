const fs = require("fs")
const file = fs.readFileSync("src/App.tsx", "utf8")
fs.writeFileSync("src/App.tsx", file, "utf8")
console.log("Rewritten as UTF-8")