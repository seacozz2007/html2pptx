#!/usr/bin/env node
// @AI_GENERATED: Kiro v1.0
/**
 * CLI: Convert a directory of HTML slides to a single PPTX file
 * Usage: html2pptx --html_dir ./slides --output output.pptx [--layout auto|16:9]
 */
const fs = require('node:fs');
const path = require('node:path');
const fg = require('fast-glob');
const minimist = require('minimist');
const pptxgen = require('pptxgenjs');
const html2pptx = require('./html2pptx');

const LAYOUT_MAP = { '16:9': 'LAYOUT_WIDE', '4:3': 'LAYOUT_4x3' };

async function main() {
  const args = minimist(process.argv.slice(2));
  const layout = args.layout || 'auto';
  const outputFile = args.output || 'presentation.pptx';
  const htmlDir = args.html_dir || args['html-dir'] || '../slides';

  if (!fs.existsSync(htmlDir) || !fs.statSync(htmlDir).isDirectory()) {
    console.error(`HTML directory not found: ${htmlDir}`);
    process.exit(1);
  }

  const htmlFiles = fg.sync('*.html', { cwd: path.resolve(htmlDir), absolute: true }).sort();
  if (!htmlFiles.length) {
    console.error(`No HTML files found in: ${htmlDir}`);
    process.exit(1);
  }

  console.log(`Found ${htmlFiles.length} slides in ${htmlDir}`);

  const pptx = new pptxgen();
  pptx.author = args.author || 'html2pptx';
  pptx.title = args.title || 'Presentation';

  if (layout !== 'auto' && LAYOUT_MAP[layout]) {
    pptx.layout = LAYOUT_MAP[layout];
    pptx._html2pptx_layoutLocked = true;
  }

  for (let i = 0; i < htmlFiles.length; i++) {
    const file = htmlFiles[i];
    console.log(`Processing [${i + 1}/${htmlFiles.length}]: ${path.basename(file)}`);
    await html2pptx(file, pptx);
  }

  const outputPath = path.resolve(outputFile);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  await pptx.writeFile({ fileName: outputPath });
  console.log(`\nDone! PPTX saved to: ${outputPath}`);
}

main().catch(err => {
  console.error(err?.stack || err?.message || String(err));
  process.exit(1);
});
// @AI_GENERATED: end
