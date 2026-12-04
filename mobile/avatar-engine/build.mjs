/**
 * Bundles the avatar engine (three.js + TalkingHead + English lip-sync) into a
 * single offline HTML file:
 *   mobile/assets/avatar/engine.html   (loaded by the app's WebView)
 *   frontend/public/avatar/engine.html (loaded by the web app's iframe)
 *
 * Run: node avatar-engine/build.mjs   (from the mobile folder)
 */
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(here, "..");

const result = await build({
  entryPoints: [path.join(here, "engine.mjs")],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  target: ["chrome90"],
  legalComments: "none",
  // TalkingHead resolves its streaming worklet from import.meta.url; we don't
  // use streaming, so give it a harmless base URL instead of undefined.
  define: { "import.meta.url": JSON.stringify("https://mentor-avatar.local/engine.js") },
  logLevel: "warning",
});

const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Mentor avatar</title>
<style>
  html,body{margin:0;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none}
  #avatar{position:absolute;inset:0}
  canvas{outline:none;touch-action:none}
</style>
</head>
<body>
<div id="avatar"></div>
<!-- three.js (MIT) and TalkingHead by Mika Suominen (MIT) -->
<script>${js}</script>
</body>
</html>
`;

const targets = [
  path.join(mobileRoot, "assets", "avatar", "engine.html"),
  path.resolve(mobileRoot, "..", "frontend", "public", "avatar", "engine.html"),
];
for (const target of targets) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
  console.log(`wrote ${path.relative(process.cwd(), target)} (${(html.length / 1024).toFixed(0)} KB)`);
}
