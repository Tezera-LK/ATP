// Builds the speaker-notes handout, presentation/CS-26-presentation-notes.pdf: one A4 page per slide with the
// slide image, its title, the speaker and the full notes. PowerPoint's own notes-page export fails from scripts
// (type mismatch on ExportAsFixedFormat) and cuts long notes off, so this writes HTML and Chrome prints it.
// Steps (Git Bash, repo root; same NODE_PATH as build-deck.js, which includes jszip):
//   1. Export the final deck's slides as PNGs (slide-01.png ...), e.g. finish-deck.ps1 -PngDir <png dir>
//      on a fresh build, or PowerPoint File > Export > PNG.
//   2. NODE_PATH=<that>/node_modules node presentation/build-notes-pdf.js presentation/tezera-presentation.pptx <png dir> presentation/fonts <scratch>/notes.html
//   3. chrome --headless=new --disable-gpu --no-pdf-header-footer --allow-file-access-from-files
//        --print-to-pdf=presentation/CS-26-presentation-notes.pdf file:///<scratch>/notes.html
//   Check: pdftotext presentation/CS-26-presentation-notes.pdf - | grep -c $'\f'  -> 20 (one page per slide).
const JSZip = require("jszip"), fs = require("fs"), path = require("path");
const [deck, pngDir, fontDir, out] = process.argv.slice(2);
const dec = (t) => t.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const paras = (x) => [...x.matchAll(/<a:p>[\s\S]*?<\/a:p>/g)].flatMap((p) => dec([...p[0].matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\/>/g)].map((t) => (t[1] === undefined ? "\n" : t[1])).join("")).split("\n")).map((l) => l.trim()).filter(Boolean);
const url = (f) => "file:///" + path.resolve(f).replace(/\\/g, "/").replace(/ /g, "%20");
(async () => {
  const z = await JSZip.loadAsync(fs.readFileSync(deck));
  const rels = await z.file("ppt/_rels/presentation.xml.rels").async("string");
  const pres = await z.file("ppt/presentation.xml").async("string");
  const map = {};
  for (const m of rels.matchAll(/<Relationship [^>]*>/g)) {
    const id = m[0].match(/Id="(rId\d+)"/), t = m[0].match(/Target="slides\/(slide\d+\.xml)"/);
    if (id && t) map[id[1]] = t[1];
  }
  const ids = [...pres.matchAll(/<p:sldId [^>]*r:id="(rId\d+)"/g)].map((m) => map[m[1]]);
  // section names in order, with the first slide id of each
  const sldIds = [...pres.matchAll(/<p:sldId id="(\d+)"/g)].map((m) => m[1]);
  const sections = [...pres.matchAll(/<p14:section name="([^"]*)"[^>]*>[\s\S]*?<p14:sldIdLst>([\s\S]*?)<\/p14:sldIdLst>/g)].map((m) => ({ name: dec(m[1]), ids: [...m[2].matchAll(/id="(\d+)"/g)].map((x) => x[1]) }));
  const secOf = (i) => (sections.find((s) => s.ids.includes(sldIds[i])) || {}).name || "";
  let pages = "";
  for (let i = 0; i < ids.length; i++) {
    const f = ids[i];
    const s = await z.file("ppt/slides/" + f).async("string");
    const r = await z.file("ppt/slides/_rels/" + f + ".rels").async("string");
    const nm = r.match(/notesSlides\/(notesSlide\d+\.xml)/);
    let lines = nm ? (await z.file("ppt/notesSlides/" + nm[1]).async("string")).split(/(?=<a:p>)/).join("") : "";
    lines = nm ? paras(lines).filter((l) => !/^\d+$/.test(l)) : [];
    const title = paras(s)[0] || "";
    let speaker = "";
    if (lines[0] && /^(SPEAKER:|ALL\.)/.test(lines[0])) {
      const m = lines[0].match(/^SPEAKER:\s*(.*)$/);
      if (m) { speaker = m[1]; lines.shift(); }
      else if (lines[0].startsWith("ALL.")) { speaker = "Everyone"; lines[0] = lines[0].replace(/^ALL\.\s*/, ""); }
    }
    const png = path.join(pngDir, `slide-${String(i + 1).padStart(2, "0")}.png`);
    pages += `<section class="page">
  <header><span class="num">${i + 1} / ${ids.length}</span><span class="sec">${esc(secOf(i))}</span></header>
  <img src="${url(png)}" alt="">
  <h2>${esc(title)}</h2>
  ${speaker ? `<p class="spk">${esc(speaker)}</p>` : ""}
  ${lines.map((l) => `<p>${esc(l)}</p>`).join("\n  ")}
</section>\n`;
  }
  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>tezera: speaker notes</title><style>
@font-face { font-family: "Instrument Sans"; src: url("${url(path.join(fontDir, "InstrumentSans-Regular.ttf"))}"); font-weight: 400; }
@font-face { font-family: "Instrument Sans"; src: url("${url(path.join(fontDir, "InstrumentSans-SemiBold.ttf"))}"); font-weight: 600; }
@font-face { font-family: "Instrument Sans"; src: url("${url(path.join(fontDir, "InstrumentSans-Bold.ttf"))}"); font-weight: 700; }
@font-face { font-family: "Bricolage"; src: url("${url(path.join(fontDir, "BricolageGrotesque48pt-ExtraBold.ttf"))}"); font-weight: 800; }
@page { size: A4; margin: 14mm 16mm; }
:root { --ink: #282829; --muted: #3A4450; --line: #D7DFEA; --deep: #3E5466; }
html, body { margin: 0; background: #fff; color: var(--ink); font: 400 10.5pt/1.5 "Instrument Sans", sans-serif; }
.page { page-break-after: always; break-after: page; }
.page:last-child { page-break-after: auto; break-after: auto; }
header { display: flex; justify-content: space-between; font-size: 9pt; color: var(--muted); margin-bottom: 4mm; }
.num { font-weight: 700; color: var(--deep); }
img { display: block; width: 100%; border: 0.3mm solid var(--line); border-radius: 2mm; }
h2 { font: 800 15pt/1.2 "Bricolage", sans-serif; margin: 6mm 0 1.5mm; }
.spk { font-weight: 700; color: var(--deep); margin: 0 0 3mm; }
p { margin: 0 0 2.6mm; }
</style></head><body>
${pages}</body></html>`;
  fs.writeFileSync(out, html);
  console.log("pages", ids.length);
})();
