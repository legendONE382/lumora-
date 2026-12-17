const fs = require("fs");
const path = require("path");
const dir = "tests/_e2e";
const files = fs.readdirSync(dir).filter(f => f.endsWith(".wav"));
const f = path.join(dir, files[0]);
const fd = fs.openSync(f, "r");
const header = Buffer.alloc(44);
fs.readSync(fd, header, 0, 44, 0);
console.log("riff:", header.toString("ascii", 0, 4));
console.log("wave:", header.toString("ascii", 8, 12));
console.log("byteRate:", header.readUInt32LE(28));
let offset = 12;
let count = 0;
while (offset < header.length - 8 && count < 20) {
  const cid = header.toString("ascii", offset, offset + 4);
  const csize = header.readUInt32LE(offset + 4);
  console.log("chunk", offset, cid, csize);
  if (cid === "data") { console.log("FOUND DATA at", offset); break; }
  offset += 8 + csize;
  count++;
}
fs.closeSync(fd);
