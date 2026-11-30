// Rendu des diagrammes Mermaid en PNG via Chromium. Usage : node render-mermaid.cjs <mermaid.min.js> <dossier src> <dossier png>
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const [, , lib, src, out] = process.argv;
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ deviceScaleFactor: 2, viewport: { width: 1600, height: 1200 } })).newPage();
  await p.setContent(`<html><body style="margin:0;background:#fff"><div id="c" style="display:inline-block;padding:18px;background:#fff"></div></body></html>`);
  await p.addScriptTag({ path: lib });
  await p.evaluate(() => {
    window.mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      securityLevel: "strict",
      fontFamily: "DejaVu Sans, Arial, sans-serif",
      themeVariables: {
        primaryColor: "#EEF2FB", primaryBorderColor: "#1B2A6B", primaryTextColor: "#121A33", lineColor: "#22337D",
        secondaryColor: "#FFF4ED", tertiaryColor: "#F6F7FB", fontSize: "15px", noteBkgColor: "#FFF4ED", noteBorderColor: "#E8692A",
        actorBkg: "#EEF2FB", actorBorder: "#1B2A6B", signalColor: "#22337D", labelBoxBkgColor: "#FFF4ED", labelBoxBorderColor: "#E8692A",
        clusterBkg: "#F6F7FB", clusterBorder: "#E8692A",
      },
      flowchart: { htmlLabels: true, curve: "basis", padding: 12 },
      sequence: { mirrorActors: false, showSequenceNumbers: true },
    });
  });
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith(".mmd")).sort()) {
    const def = fs.readFileSync(path.join(src, f), "utf8");
    const ok = await p.evaluate(async (d) => {
      try {
        const { svg } = await window.mermaid.render("g" + Math.random().toString(36).slice(2), d);
        document.getElementById("c").innerHTML = svg;
        const s = document.querySelector("#c svg");
        s.style.maxWidth = "none";
        const vb = s.viewBox.baseVal;
        s.setAttribute("width", String(Math.ceil(vb.width)));
        s.setAttribute("height", String(Math.ceil(vb.height)));
        return "ok";
      } catch (e) { return String(e); }
    }, def);
    if (ok !== "ok") { console.log("ERREUR", f, ok.slice(0, 300)); continue; }
    const el = await p.$("#c");
    await el.screenshot({ path: path.join(out, f.replace(".mmd", ".png")) });
    const box = await el.boundingBox();
    console.log(f, Math.round(box.width), "x", Math.round(box.height));
  }
  await b.close();
})();
