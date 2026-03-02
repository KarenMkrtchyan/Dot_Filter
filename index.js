(function initDotFilter() {
  const canvas = document.getElementById('canvas');
  const offscreen = document.getElementById('offscreen');
  const exportBtn = document.getElementById('exportSvg');

  if (!canvas || !offscreen) {
    console.warn('Dot filter setup skipped: missing canvas elements.');
    return;
  }

  const ctx = canvas.getContext('2d');
  const offCtx = offscreen.getContext('2d');

  if (!ctx || !offCtx) {
    console.warn('Dot filter setup skipped: 2D context unavailable.');
    return;
  }

  function getInputValue(id) {
    const el = document.getElementById(id);
    if (!el) {
      throw new Error(`Missing control: ${id}`);
    }
    return parseInt(el.value, 10);
  }

  const DEFAULT_TINT_RGB = [90, 154, 58];

  function parseHex(hexString) {
    if (!hexString || typeof hexString !== 'string') return DEFAULT_TINT_RGB;
    let hex = hexString.trim().replace(/^#/, '');
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (!/^[0-9A-Fa-f]{6}$/.test(hex)) return DEFAULT_TINT_RGB;
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16)
    ];
  }

  function getParams() {
    const tintHexEl = document.getElementById('tintHex');
    const tintRgb = tintHexEl ? parseHex(tintHexEl.value) : DEFAULT_TINT_RGB;
    return {
      dotSize: getInputValue('dotSize'),
      gap: getInputValue('gap'),
      blackThresh: getInputValue('blackThresh'),
      tintStrength: getInputValue('tint') / 100,
      tintRgb,
      invert: document.getElementById('invert')?.checked ?? false
    };
  }

  function tintColor(r, g, b, s, targetR, targetG, targetB) {
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const lumaFrac = luma / 255;
    const k = 0.3 + 0.7 * lumaFrac;
    const fr = targetR * k;
    const fg = targetG * k;
    const fb = targetB * k;
    return [
      Math.round(r * (1 - s) + fr * s),
      Math.round(g * (1 - s) + fg * s),
      Math.round(b * (1 - s) + fb * s)
    ];
  }

  function renderDots() {
    const { dotSize, gap, blackThresh, tintStrength, tintRgb, invert } = getParams();
    const step = dotSize + gap;
    const W = offscreen.width;
    const H = offscreen.height;
    if (!W || !H) return;

    canvas.width = W;
    canvas.height = H;

    const imageData = offCtx.getImageData(0, 0, W, H);
    const data = imageData.data;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0a0d0a';
    ctx.fillRect(0, 0, W, H);

    const [tr, tg, tb] = tintRgb;

    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const cx = Math.min(x + Math.floor(dotSize / 2), W - 1);
        const cy = Math.min(y + Math.floor(dotSize / 2), H - 1);
        const idx = (cy * W + cx) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        let luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (invert) luma = 255 - luma;

        if (luma < blackThresh) continue;

        const lumaFactor = Math.pow(luma / 255, 0.6);
        const radius = Math.max(0.5, (dotSize / 2) * lumaFactor);
        const [tR, tG, tB] = tintColor(r, g, b, tintStrength, tr, tg, tb);

        ctx.beginPath();
        ctx.arc(x + dotSize / 2, y + dotSize / 2, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${tR},${tG},${tB},${lumaFactor.toFixed(2)})`;
        ctx.fill();
      }
    }
  }

  function bindSlider(id) {
    const el = document.getElementById(id);
    const valEl = document.getElementById(`${id}Val`);
    if (!el || !valEl) {
      console.warn(`Slider binding skipped: ${id}`);
      return;
    }

    el.addEventListener('input', () => {
      valEl.textContent = el.value;
      renderDots();
    });
  }

  function exportSvg() {
    const { dotSize, gap, blackThresh, tintStrength, tintRgb, invert } = getParams();
    const step = dotSize + gap;
    const W = offscreen.width;
    const H = offscreen.height;
    if (!W || !H) return;

    const imageData = offCtx.getImageData(0, 0, W, H);
    const data = imageData.data;
    const circles = [];
    const [tr, tg, tb] = tintRgb;

    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const cx = Math.min(x + Math.floor(dotSize / 2), W - 1);
        const cy = Math.min(y + Math.floor(dotSize / 2), H - 1);
        const idx = (cy * W + cx) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        let luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (invert) luma = 255 - luma;

        if (luma < blackThresh) continue;

        const lumaFactor = Math.pow(luma / 255, 0.6);
        const radius = Math.max(0.5, (dotSize / 2) * lumaFactor);
        const [tR, tG, tB] = tintColor(r, g, b, tintStrength, tr, tg, tb);
        const alpha = lumaFactor.toFixed(2);
        const fill = `rgba(${tR},${tG},${tB},${alpha})`;

        circles.push(
          `<circle cx="${(x + dotSize / 2).toFixed(1)}" cy="${(y + dotSize / 2).toFixed(1)}" r="${radius.toFixed(2)}" fill="${fill}"/>`
        );
      }
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${circles.join('')}
</svg>`;

    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dot-filter-export.svg';
    a.click();
    URL.revokeObjectURL(url);

    if (exportBtn) {
      exportBtn.textContent = '✓ Saved';
      exportBtn.classList.add('done');
      setTimeout(() => {
        exportBtn.textContent = '↓ Export SVG';
        exportBtn.classList.remove('done');
      }, 1800);
    }
  }

  const img = new Image();
  let currentImageObjectUrl = null;

  img.onload = () => {
    offscreen.width = img.naturalWidth;
    offscreen.height = img.naturalHeight;
    offCtx.drawImage(img, 0, 0);
    renderDots();
  };
  img.onerror = () => console.error('Failed to load image');

  if (typeof EMBEDDED_IMAGE !== 'string' || EMBEDDED_IMAGE.length === 0) {
    console.error('Missing EMBEDDED_IMAGE data URI.');
    return;
  }
  img.src = EMBEDDED_IMAGE;

  const imageUpload = document.getElementById('imageUpload');
  if (imageUpload) {
    imageUpload.addEventListener('change', () => {
      const file = imageUpload.files && imageUpload.files[0];
      if (!file) return;
      if (currentImageObjectUrl) URL.revokeObjectURL(currentImageObjectUrl);
      currentImageObjectUrl = URL.createObjectURL(file);
      img.src = currentImageObjectUrl;
    });
  }

  const resetImageBtn = document.getElementById('resetImage');
  if (resetImageBtn) {
    resetImageBtn.addEventListener('click', () => {
      if (currentImageObjectUrl) {
        URL.revokeObjectURL(currentImageObjectUrl);
        currentImageObjectUrl = null;
      }
      img.src = EMBEDDED_IMAGE;
      if (imageUpload) imageUpload.value = '';
    });
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
      const h = Math.max(0, Math.min(255, Math.round(x))).toString(16);
      return h.length === 1 ? '0' + h : h;
    }).join('');
  }

  const tintHexEl = document.getElementById('tintHex');
  const tintColorPickerEl = document.getElementById('tintColorPicker');
  if (tintHexEl) {
    tintHexEl.addEventListener('input', () => {
      const rgb = parseHex(tintHexEl.value);
      const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      if (tintColorPickerEl) tintColorPickerEl.value = hex;
      renderDots();
    });
  }
  if (tintColorPickerEl) {
    tintColorPickerEl.addEventListener('input', () => {
      const hex = tintColorPickerEl.value;
      if (tintHexEl) tintHexEl.value = hex;
      renderDots();
    });
  }

  ['dotSize', 'gap', 'blackThresh', 'tint'].forEach(bindSlider);

  const invertEl = document.getElementById('invert');
  if (invertEl) {
    invertEl.addEventListener('change', renderDots);
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', exportSvg);
  } else {
    console.warn('Export button not found: #exportSvg');
  }
})();
