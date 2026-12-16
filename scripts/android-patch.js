// Tampal AndroidManifest.xml selepas "npx cap add android":
// - benarkan strim http:// (banyak stesen radio masih guna http)
// - kebenaran foreground service jenis mediaPlayback (wajib untuk Android 14+, jika tidak aplikasi tertutup)
const fs = require("fs"), f = "android/app/src/main/AndroidManifest.xml";
let s = fs.readFileSync(f, "utf8");
if (!s.includes("usesCleartextTraffic"))
  s = s.replace("<application", '<application android:usesCleartextTraffic="true"');
for (const p of ["FOREGROUND_SERVICE", "FOREGROUND_SERVICE_MEDIA_PLAYBACK", "WAKE_LOCK", "POST_NOTIFICATIONS"])
  if (!s.includes(`android.permission.${p}"`))
    s = s.replace("</manifest>", `    <uses-permission android:name="android.permission.${p}" />\n</manifest>`);
fs.writeFileSync(f, s);
console.log("AndroidManifest.xml ditampal");
