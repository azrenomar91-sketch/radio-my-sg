// Benarkan strim http:// (banyak stesen radio masih guna http)
const fs = require("fs"), f = "android/app/src/main/AndroidManifest.xml";
let s = fs.readFileSync(f, "utf8");
if (!s.includes("usesCleartextTraffic")) fs.writeFileSync(f, s.replace("<application", '<application android:usesCleartextTraffic="true"'));
