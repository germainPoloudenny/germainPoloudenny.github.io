// Distributed from Montage/Traitement image/shared/pictorial-blur.js. Regenerate with release.mjs.
// At 60 the wash still preserves readable shadows in both daylight and night scenes.
export const SCENE_PICTORIAL_MAX_LEVEL = 60;
export const DEFAULT_SCENE_PICTORIAL_LEVEL = 18;

export function normalizeScenePictorialLevel(value) {
  return Math.round(Math.min(SCENE_PICTORIAL_MAX_LEVEL, Math.max(0, Number(value) || 0)));
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const FILTER_PREFIX = 'scene-pictorial-blur-';
const PAINTERLY_REFERENCE_LEVEL = 24;

let filterDefinitions;
let nextFilterId = 0;
const pigmentTables = new Map();

function svg(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  Object.entries(attributes).forEach(([key, value]) => {
    element.setAttribute(key, String(value));
  });
  return element;
}

function appendRgbFunctions(parent, attributes) {
  ['R', 'G', 'B'].forEach((channel) => {
    parent.append(svg(`feFunc${channel}`, attributes));
  });
}

function createPainterlyFilter(level, id, referenceLongEdge) {
  const strength = level / PAINTERLY_REFERENCE_LEVEL;
  const scale = referenceLongEdge / 640;
  const washRadius = Math.max(0.65, (0.65 + 3.1 * strength) * scale);
  const filter = svg('filter', {
    id, primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
    'data-pictorial-level': level, 'data-pictorial-effect': 'paint',
  });
  const add = (name, attributes) => filter.append(svg(name, attributes));

  // Local contrast holds back the broad color wash near boundaries.
  add('feGaussianBlur', {
    in: 'SourceGraphic', stdDeviation: Math.max(0.45, (0.38 + 0.82 * strength) * scale),
    edgeMode: 'duplicate', result: 'details',
  });
  add('feGaussianBlur', {
    in: 'SourceGraphic', stdDeviation: washRadius,
    edgeMode: 'duplicate', result: 'wash',
  });
  const poolingRadius = 1.85 * strength * scale;
  add('feMorphology', {
    in: 'wash', operator: 'erode', radius: poolingRadius, result: 'spread',
  });
  add('feMorphology', {
    in: 'spread', operator: 'dilate', radius: poolingRadius, result: 'pools',
  });
  add('feBlend', { in: 'details', in2: 'wash', mode: 'difference', result: 'contrast' });
  add('feColorMatrix', { in: 'contrast', type: 'luminanceToAlpha', result: 'contrastAlpha' });
  const contrastMask = svg('feComponentTransfer', { in: 'contrastAlpha', result: 'contourMask' });
  contrastMask.append(svg('feFuncA', { type: 'linear', slope: 4.8 }));
  filter.append(contrastMask);
  add('feComposite', { in: 'SourceGraphic', in2: 'contourMask', operator: 'in', result: 'contours' });
  add('feComposite', { in: 'contours', in2: 'pools', operator: 'over', result: 'shapes' });
  add('feColorMatrix', { in: 'shapes', type: 'saturate', values: 1 + strength * 0.24, result: 'color' });
  if (!pigmentTables.has(level)) {
    const plateauMix = Math.min(1, strength * 0.35);
    pigmentTables.set(level, Array.from({ length: 256 }, (_, index) => {
      const value = (index / 255) ** (1 + 0.14 * strength);
      const plateau = Math.round(value * 14) / 14;
      return (value + (plateau - value) * plateauMix).toFixed(5);
    }).join(' '));
  }
  const pigments = svg('feComponentTransfer', { in: 'color', result: 'pigments' });
  appendRgbFunctions(pigments, { type: 'table', tableValues: pigmentTables.get(level) });
  filter.append(pigments);

  // Darken the interior side of boundaries as if pigment collected there.
  add('feComposite', {
    in: 'details', in2: 'wash', operator: 'arithmetic', k2: 1, k3: -1, k4: 1,
    result: 'darkEdges',
  });
  const ink = svg('feComponentTransfer', { in: 'darkEdges', result: 'ink' });
  appendRgbFunctions(ink, {
    type: 'linear', slope: 1.85 * strength, intercept: 1 - 1.85 * strength,
  });
  ink.append(svg('feFuncA', { type: 'linear', slope: 0, intercept: 1 }));
  filter.append(ink);
  add('feBlend', { in: 'pigments', in2: 'ink', mode: 'multiply', result: 'paint' });
  // Set opacity after the blend so its pale edge survives where the wash thins.
  add('feColorMatrix', {
    in: 'paint', type: 'matrix',
    values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1', result: 'opaquePaint',
  });

  // Where pale pigment leaves little contrast, restore the fade inside the painted edge.
  add('feGaussianBlur', {
    in: 'SourceAlpha', stdDeviation: washRadius, edgeMode: 'none', result: 'softAlpha',
  });
  const wearGain = Math.min(1.7, strength * 2.2);
  add('feComposite', {
    in: 'SourceAlpha', in2: 'softAlpha', operator: 'arithmetic',
    k2: wearGain, k3: -wearGain, result: 'edgeFade',
  });
  add('feColorMatrix', { in: 'wash', type: 'luminanceToAlpha', result: 'washLuminance' });
  const paleWash = svg('feComponentTransfer', { in: 'washLuminance', result: 'paleWash' });
  paleWash.append(svg('feFuncA', { type: 'linear', slope: 2.8, intercept: -0.72 }));
  filter.append(paleWash);
  add('feComposite', { in: 'edgeFade', in2: 'paleWash', operator: 'in', result: 'paleEdge' });
  add('feFlood', { 'flood-color': 'white', result: 'paper' });
  add('feComposite', { in: 'paper', in2: 'paleEdge', operator: 'in', result: 'edgeWash' });
  add('feComposite', { in: 'edgeWash', in2: 'opaquePaint', operator: 'over', result: 'wornPaint' });
  add('feComposite', { in: 'wornPaint', in2: 'SourceAlpha', operator: 'in', result: 'maskedPaint' });
  const coverage = Math.min(0.98, strength * 1.18);
  add('feComposite', {
    in: 'maskedPaint', in2: 'SourceGraphic', operator: 'arithmetic',
    k2: coverage, k3: 1 - coverage,
  });
  return filter;
}

function getFilterDefinitions() {
  if (filterDefinitions?.isConnected) return filterDefinitions;
  const container = svg('svg', { width: '0', height: '0', 'aria-hidden': 'true', focusable: 'false' });
  container.dataset.pictorialFilterDefinitions = 'true';
  container.style.position = 'absolute';
  container.style.overflow = 'hidden';
  filterDefinitions = svg('defs', {});
  container.append(filterDefinitions);
  document.body.append(container);
  return filterDefinitions;
}

function allocateFilterId() {
  let id;
  do {
    id = FILTER_PREFIX + 'surface-' + (++nextFilterId);
  } while (typeof document !== 'undefined' && document.getElementById(id));
  return id;
}

function updateFilterAttributes(target, source) {
  for (const attribute of source.attributes) {
    if (target.getAttribute(attribute.name) !== attribute.value) {
      target.setAttribute(attribute.name, attribute.value);
    }
  }
  // Every positive level shares this graph. Updating attributes avoids
  // rebuilding the SVG filter on each slider step.
  for (let index = 0; index < source.children.length; index++) {
    updateFilterAttributes(target.children[index], source.children[index]);
  }
}

// Live surfaces own one definition each, measured before CSS transforms. Export
// uses the identical factory with its output dimensions. Resizing does not grow
// a permanent level-by-size cache, and retired fades hold independent snapshots.
export function createPictorialBlurSurface() {
  const id = allocateFilterId();
  let node;
  let signature = '';
  let disposed = false;
  let current = 'blur(0px)';
  return {
    update(value, width, height, referenceLongEdge = Math.max(width, height)) {
      if (disposed) throw new Error('Pictorial surface already released');
      const level = normalizeScenePictorialLevel(value);
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0
        || !Number.isFinite(referenceLongEdge) || referenceLongEdge <= 0) {
        throw new Error('Pictorial surface requires positive layout dimensions');
      }
      const next = level + ':' + width + ':' + height + ':' + referenceLongEdge;
      if (next === signature) return current;
      signature = next;
      if (level === 0) {
        node?.remove();
        node = undefined;
        current = 'blur(0px)';
        return current;
      }
      if (typeof document !== 'undefined') {
        const replacement = createPainterlyFilter(level, id, referenceLongEdge);
        replacement.dataset.pictorialWidth = String(width);
        replacement.dataset.pictorialHeight = String(height);
        replacement.dataset.pictorialReferenceEdge = String(referenceLongEdge);
        if (node) {
          updateFilterAttributes(node, replacement);
        } else {
          getFilterDefinitions().append(replacement);
          node = replacement;
        }
      }
      current = 'url(#' + id + ')';
      return current;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      node?.remove();
      node = undefined;
      current = 'blur(0px)';
    },
  };
}

export function retainPictorialBlurFilter(cssFilter) {
  const snapshots = [];
  const filter = String(cssFilter || 'none').replace(/url\((['"]?)([^)'"\s]+)\1\)/g, (match, _quote, url) => {
    const id = url.slice(url.lastIndexOf('#') + 1);
    if (!id.startsWith(FILTER_PREFIX) || typeof document === 'undefined') return match;
    const source = document.getElementById(id);
    if (!source || source.localName !== 'filter') throw new Error('Pictorial fade source missing: ' + id);
    const clone = source.cloneNode(true);
    clone.id = allocateFilterId();
    getFilterDefinitions().append(clone);
    snapshots.push(clone);
    return 'url(#' + clone.id + ')';
  });
  return {
    filter,
    dispose() {
      snapshots.forEach(node => node.remove());
      snapshots.length = 0;
    },
  };
}

export function renderPictorialBlurToPng(sourceDataUrl, width, height, value) {
  const level = normalizeScenePictorialLevel(value);
  const outputWidth = Math.max(1, Math.round(Number(width)));
  const outputHeight = Math.max(1, Math.round(Number(height)));

  return new Promise((resolve, reject) => {
    const root = svg('svg', {
      xmlns: SVG_NS,
      width: outputWidth,
      height: outputHeight,
      viewBox: `0 0 ${outputWidth} ${outputHeight}`,
    });
    if (level > 0) {
      const defs = svg('defs');
      defs.append(createPainterlyFilter(level, 'pictorial-export', Math.max(outputWidth, outputHeight)));
      root.append(defs);
    }
    root.append(svg('image', {
      href: sourceDataUrl,
      width: outputWidth,
      height: outputHeight,
      preserveAspectRatio: 'none',
      ...(level > 0 ? { filter: 'url(#pictorial-export)' } : {}),
    }));

    const serialized = new XMLSerializer().serializeToString(root);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const rendered = new Image();
    rendered.onload = () => {
      URL.revokeObjectURL(svgUrl);
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Le navigateur ne peut pas préparer le rendu.'));
        return;
      }
      context.drawImage(rendered, 0, 0, outputWidth, outputHeight);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Le navigateur ne peut pas exporter le PNG.'));
      }, 'image/png');
    };
    rendered.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error('Le rendu pictural a échoué.'));
    };
    rendered.src = svgUrl;
  });
}

// Compatibility for callers that apply the filter to a full-viewport image.
const viewportFilters = new Map();

export function resolvePictorialBlurFilter(value) {
  const numeric = Number(value);
  const level = Number.isFinite(numeric) ? Math.min(PAINTERLY_REFERENCE_LEVEL, normalizeScenePictorialLevel(numeric)) : 0;
  if (level === 0) return 'blur(0px)';
  if (!viewportFilters.has(level)) viewportFilters.set(level, createPictorialBlurSurface());
  return viewportFilters.get(level).update(level, window.innerWidth, window.innerHeight);
}
