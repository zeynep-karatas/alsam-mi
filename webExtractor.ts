import { parseTurkishPriceInput } from './format';

export interface WebViewExtractionPayload {
  type: 'PRODUCT_EXTRACTED';
  url: string;
  title: string | null;
  imageUrl: string | null;
  price: number | null;
  rawPriceText: string | null;
}

/**
 * Runs inside the active WebView DOM on the user's phone when they tap the
 * 1-tap Heart button. Because it reads the live rendered DOM in the user's
 * browser session, it captures product photo, title, and actual visible price
 * even on JS-heavy or Cloudflare-protected stores.
 */
export const INJECTED_EXTRACT_SCRIPT = `
(function() {
  try {
    function cleanText(s) {
      return (s || '').replace(/\\s+/g, ' ').trim();
    }

    function getMeta(keys) {
      for (var i = 0; i < keys.length; i++) {
        var el = document.querySelector('meta[property="' + keys[i] + '"], meta[name="' + keys[i] + '"]');
        if (el && el.content) return cleanText(el.content);
      }
      return null;
    }

    function findJsonLdProduct(node) {
      if (!node || typeof node !== 'object') return null;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) {
          var found = findJsonLdProduct(node[i]);
          if (found) return found;
        }
        return null;
      }
      var t = node['@type'];
      if (t === 'Product' || (Array.isArray(t) && t.indexOf('Product') !== -1)) {
        return node;
      }
      if (node['@graph']) return findJsonLdProduct(node['@graph']);
      return null;
    }

    var ldTitle = null;
    var ldImage = null;
    var ldPrice = null;

    var ldScripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < ldScripts.length; i++) {
      try {
        var data = JSON.parse(ldScripts[i].textContent || '');
        var prod = findJsonLdProduct(data);
        if (prod) {
          if (typeof prod.name === 'string') ldTitle = cleanText(prod.name);
          if (typeof prod.image === 'string') ldImage = prod.image;
          else if (Array.isArray(prod.image) && prod.image[0]) {
            ldImage = typeof prod.image[0] === 'string' ? prod.image[0] : prod.image[0].url;
          } else if (prod.image && prod.image.url) {
            ldImage = prod.image.url;
          }
          var offers = Array.isArray(prod.offers) ? prod.offers[0] : prod.offers;
          if (offers) {
            ldPrice = offers.lowPrice || offers.price || null;
          }
          break;
        }
      } catch (e) {}
    }

    // Title selectors
    var titleSelectors = [
      'h1.pr-new-br',
      '[data-testid="product-title"]',
      '#productTitle',
      '.product-detail-info__header-name',
      'h1'
    ];
    var domTitle = null;
    for (var j = 0; j < titleSelectors.length; j++) {
      var el = document.querySelector(titleSelectors[j]);
      if (el && cleanText(el.textContent).length > 3) {
        domTitle = cleanText(el.textContent);
        break;
      }
    }

    var rawTitle = ldTitle || domTitle || getMeta(['og:title', 'twitter:title']) || cleanText(document.title);
    if (rawTitle) {
      rawTitle = rawTitle
        .replace(/\\s*[|\\-•]\\s*(Trendyol|Hepsiburada|Amazon\\.com\\.tr|Zara|Mango|Instagram).*$/i, '')
        .trim();
    }

    // Image selectors (fallback to largest product image visible on page)
    var imageUrl = ldImage || getMeta(['og:image', 'og:image:secure_url', 'twitter:image']);
    if (!imageUrl || !imageUrl.startsWith('http')) {
      var imgs = Array.prototype.slice.call(document.querySelectorAll('img'));
      var bestImg = null;
      var bestArea = 0;
      for (var k = 0; k < imgs.length; k++) {
        var img = imgs[k];
        var src = img.currentSrc || img.src || img.getAttribute('data-src');
        if (!src || !src.startsWith('http')) continue;
        var rect = img.getBoundingClientRect();
        var area = rect.width * rect.height;
        if (rect.width >= 120 && rect.height >= 120 && area > bestArea) {
          bestArea = area;
          bestImg = src;
        }
      }
      imageUrl = bestImg;
    }

    // Price extraction (avoid struck-through old prices)
    function isStruckThrough(el) {
      if (!el) return false;
      var cur = el;
      while (cur && cur !== document.body) {
        var tag = (cur.tagName || '').toLowerCase();
        if (tag === 'del' || tag === 's') return true;
        var cls = (cur.className && typeof cur.className === 'string') ? cur.className.toLowerCase() : '';
        if (cls.indexOf('prc-org') !== -1 || cls.indexOf('old-price') !== -1 || cls.indexOf('line-through') !== -1) {
          return true;
        }
        try {
          var style = window.getComputedStyle(cur);
          if (style.textDecorationLine && style.textDecorationLine.indexOf('line-through') !== -1) {
            return true;
          }
        } catch (e) {}
        cur = cur.parentElement;
      }
      return false;
    }

    var priceSelectors = [
      '.prc-dsc',
      '[data-testid="price-current-price"]',
      '[data-test-id="price-current-price"]',
      '.product-price-container .prc-dsc',
      '.money-amount__main',
      '.a-price:not(.a-text-price) .a-offscreen',
      '[itemprop="price"]',
      '[class*="current-price"]',
      '[class*="sale-price"]',
      '[class*="discountedPrice"]',
      '[class*="product-price"]'
    ];

    var rawPriceText = ldPrice ? String(ldPrice) : getMeta(['product:price:amount', 'og:price:amount']);
    if (!rawPriceText) {
      for (var p = 0; p < priceSelectors.length; p++) {
        var nodes = document.querySelectorAll(priceSelectors[p]);
        for (var n = 0; n < nodes.length; n++) {
          var node = nodes[n];
          if (isStruckThrough(node)) continue;
          var txt = cleanText(node.getAttribute('content') || node.textContent);
          if (/\\d/.test(txt) && txt.length < 32) {
            rawPriceText = txt;
            break;
          }
        }
        if (rawPriceText) break;
      }
    }

    // Generic fallback: look for visible TL / ₺ price text near top of viewport
    if (!rawPriceText) {
      var candidates = document.querySelectorAll('span, div, p, strong');
      for (var c = 0; c < candidates.length && c < 400; c++) {
        var cand = candidates[c];
        if (cand.children.length > 2 || isStruckThrough(cand)) continue;
        var text = cleanText(cand.textContent);
        if (/^(\\d{1,3}(\\.\\d{3})*|\\d+)(,\\d{1,2})?\\s*(TL|₺)$|^₺\\s*(\\d{1,3}(\\.\\d{3})*|\\d+)(,\\d{1,2})?$/i.test(text)) {
          rawPriceText = text;
          break;
        }
      }
    }

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'PRODUCT_EXTRACTED',
      url: window.location.href,
      title: rawTitle || null,
      imageUrl: imageUrl || null,
      rawPriceText: rawPriceText || null
    }));
  } catch (err) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'PRODUCT_EXTRACTED',
      url: window.location.href,
      title: document.title || null,
      imageUrl: null,
      rawPriceText: null
    }));
  }
})();
true;
`;

export function parseExtractedPayload(rawJson: string): WebViewExtractionPayload | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (parsed?.type !== 'PRODUCT_EXTRACTED' || typeof parsed.url !== 'string') {
      return null;
    }
    const numericPrice = parsed.rawPriceText
      ? parseTurkishPriceInput(String(parsed.rawPriceText))
      : null;

    return {
      type: 'PRODUCT_EXTRACTED',
      url: parsed.url,
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : null,
      imageUrl:
        typeof parsed.imageUrl === 'string' && parsed.imageUrl.startsWith('http')
          ? parsed.imageUrl
          : null,
      price: numericPrice,
      rawPriceText: parsed.rawPriceText ?? null,
    };
  } catch {
    return null;
  }
}
