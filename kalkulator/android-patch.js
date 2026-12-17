// Tampal projek Android selepas "npx cap add android":
// - ikon aplikasi kalkulator (adaptive icon + ikon lama)
// - bar status & bar navigasi hitam, skrin pembuka hitam (tiada logo Capacitor)
// - kebenaran getaran untuk haptik butang
const fs = require("fs"), path = require("path");
const RES = "android/app/src/main/res";

for (const d of fs.readdirSync("res")) {
  const dst = path.join(RES, d);
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(path.join("res", d))) fs.copyFileSync(path.join("res", d, f), path.join(dst, f));
}
// buang ikon .webp lalai supaya tidak bertembung dengan .png kita
for (const d of fs.readdirSync(RES).filter(d => d.startsWith("mipmap-")))
  for (const f of fs.readdirSync(path.join(RES, d)))
    if (f.endsWith(".webp")) fs.unlinkSync(path.join(RES, d, f));
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/kalk_icon_bg"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
fs.mkdirSync(path.join(RES, "mipmap-anydpi-v26"), { recursive: true });
fs.writeFileSync(path.join(RES, "mipmap-anydpi-v26/ic_launcher.xml"), adaptive);
fs.writeFileSync(path.join(RES, "mipmap-anydpi-v26/ic_launcher_round.xml"), adaptive);
fs.writeFileSync(path.join(RES, "values/kalk_colors.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="kalk_icon_bg">#1C1C1E</color>\n</resources>\n`);

const sf = path.join(RES, "values/styles.xml");
let st = fs.readFileSync(sf, "utf8");
// tambah item ke dalam gaya, hanya jika belum ada (elak ralat item berganda)
function addItems(style, items) {
  const re = new RegExp(`(<style name="${style.replace(".", "\\.")}"[^>]*>)([\\s\\S]*?)(</style>)`);
  st = st.replace(re, (all, open, body, close) => {
    for (const [k, v] of items) if (!body.includes(`name="${k}"`)) body += `    <item name="${k}">${v}</item>\n    `;
    return open + body + close;
  });
}
const black = "@android:color/black";
const bars = [["android:statusBarColor", black], ["android:navigationBarColor", black], ["android:windowBackground", black]];
addItems("AppTheme.NoActionBar", bars);
addItems("AppTheme.NoActionBarLaunch", [...bars,
  ["windowSplashScreenBackground", black],
  ["windowSplashScreenAnimatedIcon", "@mipmap/ic_launcher_foreground"]]);
st = st.replace(/@drawable\/splash/g, black);
fs.writeFileSync(sf, st);

const mf = "android/app/src/main/AndroidManifest.xml";
let m = fs.readFileSync(mf, "utf8");
if (!m.includes('android.permission.VIBRATE"'))
  m = m.replace("</manifest>", '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>');
fs.writeFileSync(mf, m);
console.log("Projek Android kalkulator ditampal");
