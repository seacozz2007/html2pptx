// @AI_GENERATED: Kiro v1.0
/**
 * html2pptx - DeepPresenter approach: HTML -> native PPTX elements
 * Playwright renders HTML, DOM extraction gets positions/styles,
 * PptxGenJS creates editable PPTX elements at exact positions.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('node:os');
const path = require('path');

const PX_PER_IN = 96;
const PT_PER_PX = 0.75;
const TIMEOUT_MS = 60000;

async function extractSlideData(page) {
  return await page.evaluate(() => {
    const PX = 96, PT = 0.75;
    const toIn = (px) => px / PX;
    const toPt = (v) => parseFloat(v) * PT;
    const hex = (s) => {
      if (!s || s === 'rgba(0, 0, 0, 0)' || s === 'transparent') return null;
      const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return m ? m.slice(1).map(n => parseInt(n).toString(16).padStart(2, '0')).join('') : null;
    };
    const font = (cs) => cs.fontFamily.split(',')[0].replace(/['"]/g, '').trim() || 'Arial';

    const body = document.body;
    const bs = window.getComputedStyle(body);
    const bgI = bs.backgroundImage;
    const bg = (bgI && bgI !== 'none')
      ? { type: 'gradient', style: { backgroundImage: bgI, backgroundColor: bs.backgroundColor } }
      : { type: 'color', value: hex(bs.backgroundColor) || '000000' };

    const els = [], done = new Set();
    const markAll = (e) => { done.add(e); e.querySelectorAll('*').forEach(c => done.add(c)); };
    const IL = new Set(['SPAN','B','STRONG','I','EM','U','CODE','BR','SUP','SUB','A','SMALL']);
    const CT = new Set(['DIV','HEADER','FOOTER','SECTION','ARTICLE','MAIN','NAV','ASIDE']);
    const TX = new Set(['P','H1','H2','H3','H4','H5','H6']);

    function runs(el, base) {
      base = base || {};
      const r = [];
      el.childNodes.forEach(n => {
        if (n.nodeType === 3) {
          const t = n.textContent.replace(/\s+/g, ' ');
          if (t.trim()) r.push({ text: t, options: Object.assign({}, base) });
        } else if (n.nodeType === 1) {
          if (n.tagName === 'BR') { r.push({ text: '\n', options: Object.assign({}, base) }); return; }
          const c = window.getComputedStyle(n), o = Object.assign({}, base);
          if (c.fontWeight === 'bold' || parseInt(c.fontWeight) >= 600) o.bold = true;
          if (c.fontStyle === 'italic') o.italic = true;
          if (c.textDecoration && c.textDecoration.indexOf('underline') >= 0) o.underline = true;
          if (c.textDecoration && c.textDecoration.indexOf('line-through') >= 0) o.strike = true;
          var cl = hex(c.color); if (cl) o.color = cl;
          var fs = toPt(c.fontSize); if (fs) o.fontSize = fs;
          if (n.tagName === 'SUP') o.superscript = true;
          if (n.tagName === 'SUB') o.subscript = true;
          r.push.apply(r, runs(n, o));
        }
      });
      return r;
    }

    document.querySelectorAll('*').forEach(function(el) {
      if (done.has(el) || el === body) return;
      var rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      var pos = { x: toIn(rect.left), y: toIn(rect.top), w: toIn(rect.width), h: toIn(rect.height) };

      if (el.tagName === 'IMG') { els.push({ type: 'image', src: el.src, position: pos }); done.add(el); return; }
      if (el.tagName === 'SVG') { els.push({ type: 'svg', svg: new XMLSerializer().serializeToString(el), position: pos }); markAll(el); return; }

      if (el.tagName === 'UL' || el.tagName === 'OL') {
        var items = [], lis = el.querySelectorAll(':scope > li');
        for (var i = 0; i < lis.length; i++) {
          var li = lis[i], lr = runs(li, {});
          if (!lr.length) continue;
          lr[0].text = lr[0].text.replace(/^[\u2022\u25AA\u25B8\u25CF\u25CB\u25C6\u25C7\u25A0\u25A1\u2713\u2717\u279E\u279A\u2192\u2190\u2191\u2193\u25C0\u25B6\u25B2\u25BC\u2714\u2716\u2022\-\*]\s*/, '');
          lr[0].options.bullet = { code: '2022' };
          if (i < lis.length - 1) lr[lr.length - 1].options.breakLine = true;
          items.push.apply(items, lr);
        }
        if (items.length) {
          var lcs = window.getComputedStyle(lis[0] || el);
          els.push({ type: 'list', items: items, position: pos, style: {
            fontSize: toPt(lcs.fontSize), fontFace: font(lcs),
            color: hex(lcs.color) || 'FFFFFF', lineSpacing: toPt(lcs.lineHeight),
            align: lcs.textAlign === 'start' ? 'left' : lcs.textAlign
          }});
        }
        markAll(el); return;
      }

      if (CT.has(el.tagName)) {
        var hasBg = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
        var hasBgI = cs.backgroundImage && cs.backgroundImage !== 'none';
        var bw = parseFloat(cs.borderWidth) || 0;
        var allInline = true;
        for (var ci = 0; ci < el.children.length; ci++) { if (!IL.has(el.children[ci].tagName)) { allInline = false; break; } }
        var hasText = el.textContent && el.textContent.trim();

        if (hasBgI) {
          els.push({ type: 'bgImage', position: pos, style: {
            backgroundImage: cs.backgroundImage, backgroundColor: cs.backgroundColor,
            backgroundSize: cs.backgroundSize, backgroundPosition: cs.backgroundPosition,
            borderRadius: cs.borderRadius, boxShadow: cs.boxShadow
          }});
          if (allInline && hasText) {
            var tr = runs(el, {});
            if (tr.length) els.push({ type: 'text', text: tr, position: pos, style: {
              fontSize: toPt(cs.fontSize), fontFace: font(cs),
              color: hex(cs.color) || 'FFFFFF', bold: parseInt(cs.fontWeight) >= 600,
              align: cs.textAlign === 'start' ? 'left' : cs.textAlign,
              lineSpacing: toPt(cs.lineHeight), valign: 'middle',
              margin: [toPt(cs.paddingLeft), toPt(cs.paddingRight), toPt(cs.paddingBottom), toPt(cs.paddingTop)]
            }});
            markAll(el);
          }
          done.add(el); return;
        }

        if (hasBg || bw > 0) {
          var br = (function() {
            var r = parseFloat(cs.borderRadius); if (!r) return 0;
            if (cs.borderRadius.indexOf('%') >= 0) return r >= 50 ? 1 : (r / 100) * toIn(Math.min(rect.width, rect.height));
            return r / PX;
          })();
          els.push({ type: 'shape', text: '', position: pos, shape: {
            fill: hasBg ? (hex(cs.backgroundColor) || '333333') : null,
            line: bw > 0 ? { color: hex(cs.borderColor) || '333333', width: toPt(cs.borderWidth) } : null,
            rectRadius: br
          }});
          if (allInline && hasText) {
            var tr2 = runs(el, {});
            if (tr2.length) els.push({ type: 'text', text: tr2, position: pos, style: {
              fontSize: toPt(cs.fontSize), fontFace: font(cs),
              color: hex(cs.color) || 'FFFFFF', bold: parseInt(cs.fontWeight) >= 600,
              align: cs.textAlign === 'start' ? 'left' : cs.textAlign,
              lineSpacing: toPt(cs.lineHeight), valign: 'middle',
              margin: [toPt(cs.paddingLeft), toPt(cs.paddingRight), toPt(cs.paddingBottom), toPt(cs.paddingTop)]
            }});
            markAll(el);
          }
          done.add(el); return;
        }

        if (allInline && hasText && !el.querySelector('div,p,h1,h2,h3,h4,h5,h6,ul,ol')) {
          var tr3 = runs(el, {});
          if (tr3.length) {
            var isFlex = cs.display === 'flex' || cs.display === 'inline-flex';
            els.push({ type: 'text', text: tr3, position: pos, style: {
              fontSize: toPt(cs.fontSize), fontFace: font(cs),
              color: hex(cs.color) || 'FFFFFF', bold: parseInt(cs.fontWeight) >= 600,
              align: (isFlex && cs.justifyContent === 'center') ? 'center' : (cs.textAlign === 'start' ? 'left' : cs.textAlign),
              lineSpacing: toPt(cs.lineHeight),
              valign: (isFlex && cs.alignItems === 'center') ? 'middle' : 'top',
              margin: [toPt(cs.paddingLeft), toPt(cs.paddingRight), toPt(cs.paddingBottom), toPt(cs.paddingTop)]
            }});
            markAll(el);
          }
          return;
        }
        done.add(el); return;
      }

      if (TX.has(el.tagName)) {
        if (el.parentElement && el.parentElement.closest('p,h1,h2,h3,h4,h5,h6')) return;
        var hasFmt = el.querySelector('b,i,u,strong,em,span,br,sup,sub');
        var isBold = cs.fontWeight === 'bold' || parseInt(cs.fontWeight) >= 600;
        var txt = hasFmt ? runs(el, {}) : el.textContent.trim();
        if (!txt || (Array.isArray(txt) && !txt.length)) return;
        els.push({ type: el.tagName.toLowerCase(), text: txt, position: pos, style: {
          fontSize: toPt(cs.fontSize), fontFace: font(cs),
          color: hex(cs.color) || 'FFFFFF', bold: isBold,
          italic: cs.fontStyle === 'italic',
          underline: cs.textDecoration && cs.textDecoration.indexOf('underline') >= 0,
          align: cs.textAlign === 'start' ? 'left' : cs.textAlign,
          lineSpacing: toPt(cs.lineHeight),
          paraSpaceBefore: toPt(cs.marginTop), paraSpaceAfter: toPt(cs.marginBottom),
          margin: [toPt(cs.paddingLeft), toPt(cs.paddingRight), toPt(cs.paddingBottom), toPt(cs.paddingTop)]
        }});
        markAll(el); return;
      }

      if (IL.has(el.tagName) && el.tagName !== 'BR') {
        var isBlk = cs.display === 'block' || cs.display === 'inline-block';
        if (isBlk && el.textContent.trim() && !(el.parentElement && el.parentElement.closest('p,h1,h2,h3,h4,h5,h6'))) {
          els.push({ type: 'span', text: el.textContent.trim(), position: pos, style: {
            fontSize: toPt(cs.fontSize), fontFace: font(cs),
            color: hex(cs.color) || 'FFFFFF', bold: parseInt(cs.fontWeight) >= 600,
            italic: cs.fontStyle === 'italic',
            align: cs.textAlign === 'start' ? 'left' : cs.textAlign,
            lineSpacing: toPt(cs.lineHeight),
            margin: [toPt(cs.paddingLeft), toPt(cs.paddingRight), toPt(cs.paddingBottom), toPt(cs.paddingTop)]
          }});
          done.add(el);
        }
      }
    });
    return { background: bg, elements: els };
  });
}


/** Rasterize CSS gradients/shadows to PNG via Playwright screenshots */
async function rasterizeGradients(page, slideData, bodyW, bodyH, tmpDir) {
  fs.mkdirSync(tmpDir, { recursive: true });
  await page.evaluate(() => {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    document.body.style.backgroundImage = 'none';
    document.body.style.backgroundColor = 'transparent';
    document.body.innerHTML = '';
  });

  async function renderBg(style, w, h, left, top) {
    var id = '__g_' + Date.now() + '_' + Math.random().toString(16).slice(2);
    var filePath = path.join(tmpDir, 'bg-' + id + '.png');
    await page.evaluate(function(p) {
      var el = document.createElement('div');
      el.id = p.id;
      el.style.position = 'fixed';
      el.style.left = p.left + 'px';
      el.style.top = p.top + 'px';
      el.style.width = p.w + 'px';
      el.style.height = p.h + 'px';
      el.style.pointerEvents = 'none';
      el.style.zIndex = '2147483647';
      if (p.style.backgroundColor) el.style.backgroundColor = p.style.backgroundColor;
      if (p.style.backgroundImage) el.style.backgroundImage = p.style.backgroundImage;
      if (p.style.backgroundSize) el.style.backgroundSize = p.style.backgroundSize;
      if (p.style.backgroundPosition) el.style.backgroundPosition = p.style.backgroundPosition;
      if (p.style.borderRadius) el.style.borderRadius = p.style.borderRadius;
      el.style.backgroundRepeat = p.style.backgroundRepeat || 'no-repeat';
      document.body.appendChild(el);
    }, { id: id, w: w, h: h, left: left, top: top, style: style });
    var handle = await page.$('#' + id);
    await handle.screenshot({ path: filePath, omitBackground: true });
    await page.evaluate(function(id) { var e = document.getElementById(id); if (e) e.remove(); }, id);
    return filePath;
  }

  if (slideData.background.type === 'gradient') {
    var fp = await renderBg(slideData.background.style, Math.round(bodyW), Math.round(bodyH), 0, 0);
    slideData.background = { type: 'image', path: fp };
  }

  for (var i = 0; i < slideData.elements.length; i++) {
    var el = slideData.elements[i];
    if (el.type === 'bgImage') {
      var wPx = Math.round(el.position.w * PX_PER_IN);
      var hPx = Math.round(el.position.h * PX_PER_IN);
      var lPx = Math.round(el.position.x * PX_PER_IN);
      var tPx = Math.round(el.position.y * PX_PER_IN);
      var fp2 = await renderBg(el.style, wPx, hPx, lPx, tPx);
      el.type = 'image';
      el.src = fp2;
      delete el.style;
    }
  }
}

/** Add extracted elements to PptxGenJS slide */
function addElements(slideData, slide, pres) {
  slideData.elements.forEach(function(el) {
    try {
      if (el.type === 'image') {
        var opts = { x: el.position.x, y: el.position.y, w: el.position.w, h: el.position.h };
        if (el.src && el.src.indexOf('file://') === 0) opts.path = el.src.replace('file://', '');
        else if (el.src && el.src.indexOf('data:') === 0) opts.data = el.src;
        else opts.path = el.src;
        slide.addImage(opts);
      } else if (el.type === 'shape') {
        var st = el.shape.rectRadius > 0 ? pres.ShapeType.roundRect : pres.ShapeType.rect;
        var so = { x: el.position.x, y: el.position.y, w: el.position.w, h: el.position.h, shape: st };
        if (el.shape.fill) so.fill = { color: el.shape.fill };
        if (el.shape.line) so.line = el.shape.line;
        if (el.shape.rectRadius > 0) so.rectRadius = el.shape.rectRadius;
        slide.addText(el.text || '', so);
      } else if (el.type === 'list') {
        slide.addText(el.items, {
          x: el.position.x, y: el.position.y, w: el.position.w, h: el.position.h,
          fontSize: el.style.fontSize, fontFace: el.style.fontFace,
          color: el.style.color, align: el.style.align, valign: 'top',
          lineSpacing: el.style.lineSpacing
        });
      } else {
        var s = el.style || {};
        slide.addText(el.text, {
          x: el.position.x, y: el.position.y, w: el.position.w, h: el.position.h,
          fontSize: s.fontSize, fontFace: s.fontFace, color: s.color,
          bold: s.bold, italic: s.italic, underline: s.underline,
          align: s.align, valign: s.valign || 'top',
          lineSpacing: s.lineSpacing,
          paraSpaceBefore: s.paraSpaceBefore, paraSpaceAfter: s.paraSpaceAfter,
          margin: s.margin, inset: 0
        });
      }
    } catch (err) {
      console.warn('Failed to add element (' + el.type + '): ' + err.message);
    }
  });
}

/** Main: convert one HTML file to one PPTX slide */
async function html2pptx(htmlFile, pres, options) {
  options = options || {};
  var tmpDir = options.tmpDir || fs.mkdtempSync(path.join(os.tmpdir(), 'html2pptx-'));
  var filePath = path.isAbsolute(htmlFile) ? htmlFile : path.join(process.cwd(), htmlFile);
  var browser = await chromium.launch({ timeout: TIMEOUT_MS });
  try {
    var page = await browser.newPage();
    page.setDefaultTimeout(TIMEOUT_MS);
    await page.goto('file://' + filePath, { timeout: TIMEOUT_MS });

    var bodyDim = await page.evaluate(function() {
      var s = window.getComputedStyle(document.body);
      return { width: parseFloat(s.width), height: parseFloat(s.height) };
    });
    await page.setViewportSize({ width: Math.round(bodyDim.width), height: Math.round(bodyDim.height) });

    if (!pres._html2pptx_layoutLocked) {
      var wIn = bodyDim.width / PX_PER_IN;
      var hIn = bodyDim.height / PX_PER_IN;
      pres.defineLayout({ name: 'HTML_AUTO', width: wIn, height: hIn });
      pres.layout = 'HTML_AUTO';
      pres._html2pptx_layoutLocked = true;
    }

    var slideData = await extractSlideData(page);
    await rasterizeGradients(page, slideData, bodyDim.width, bodyDim.height, tmpDir);

    var slide = pres.addSlide();
    if (slideData.background.type === 'image') {
      slide.background = { path: slideData.background.path };
    } else if (slideData.background.type === 'color') {
      slide.background = { color: slideData.background.value };
    }
    addElements(slideData, slide, pres);
    return { slide: slide };
  } finally {
    await browser.close();
  }
}

module.exports = html2pptx;
// @AI_GENERATED: end