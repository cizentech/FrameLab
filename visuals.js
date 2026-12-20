'use strict';

window.FrameLabVisuals = (() => {
  const BAR_COLORS = ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#000'];
  // X-Rite ColorChecker Classic (2009), sRGB D65, in patch order.
  const MACBETH_COLORS = [
    '#735244', '#c29682', '#627a9d', '#576c43', '#8580b1', '#67bdaa',
    '#d67e2c', '#505ba6', '#c15a63', '#5e3c6c', '#9dbc40', '#e0a32e',
    '#383d96', '#469449', '#af363c', '#e7c71f', '#bb5695', '#0885a1',
    '#f3f3f2', '#c8c8c8', '#a0a0a0', '#7a7a79', '#555555', '#343434',
  ];
  const BOUNCE_COLORS = ['#ff7982', '#ffaa67', '#ffdd6f', '#82e997', '#73c2ff', '#a1a2ff', '#da9aff'];

  function sizeCanvas(canvas) {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    if (!width || !height) return false;
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    return true;
  }

  function drawBars(context, width, height, colors) {
    colors.forEach((color, index) => {
      const left = Math.round(width * index / colors.length);
      const right = Math.round(width * (index + 1) / colors.length);
      context.fillStyle = color;
      context.fillRect(left, 0, right - left, height);
    });
  }

  function drawFrameCode(canvas, sequence) {
    const context = canvas.getContext('2d');
    const gray = sequence ^ (sequence >>> 1);
    const bits = Array.from({ length: 16 }, (_, index) => (gray >>> (15 - index)) & 1);
    const parity = bits.reduce((value, bit) => value ^ bit, 0);
    const cells = [0, 0, 1, 1, 0, 1, ...bits, parity, 1, 0, 1, 0, 0, 0];
    drawBars(context, canvas.width, canvas.height, cells.map(bit => bit ? '#000' : '#fff'));
  }

  function drawMacbeth(context, width, height) {
    const columns = 6;
    const rows = 4;
    const gap = Math.max(1, Math.floor(Math.min(width / columns, height / rows) / 9));
    const pitch = Math.floor(Math.min((width - gap) / columns, (height - gap) / rows));
    const side = pitch - gap;
    if (side <= 0) return;
    const left = Math.floor((width - columns * pitch + gap) / 2);
    const top = Math.floor((height - rows * pitch + gap) / 2);
    MACBETH_COLORS.forEach((color, index) => {
      context.fillStyle = color;
      context.fillRect(left + index % columns * pitch, top + Math.floor(index / columns) * pitch, side, side);
    });
  }

  function drawGrid(context, width, height) {
    const stroke = Math.max(1, Math.round(Math.min(width, height) / 240));
    context.fillStyle = '#fff';
    for (let column = 0; column <= 8; column += 1) {
      context.fillRect(Math.round((width - stroke) * column / 8), 0, stroke, height);
    }
    for (let row = 0; row <= 6; row += 1) {
      context.fillRect(0, Math.round((height - stroke) * row / 6), width, stroke);
    }
    const side = Math.min(width / 8, height / 6) * 0.64;
    const inset = side * 0.27;
    const corners = [[inset, inset], [width - inset - side, inset],
      [inset, height - inset - side], [width - inset - side, height - inset - side]];
    corners.forEach(([left, top], index) => {
      context.fillStyle = '#fff';
      context.fillRect(left, top, side, side);
      context.fillStyle = '#000';
      for (let dot = 0; dot <= index; dot += 1) {
        context.fillRect(left + (0.17 + 0.42 * (dot % 2)) * side,
          top + (0.17 + 0.42 * Math.floor(dot / 2)) * side, 0.24 * side, 0.24 * side);
      }
    });
  }

  function drawBounce(context, width, height, elapsed) {
    const travelTime = 850;
    const contacts = Math.floor(elapsed / travelTime);
    const progress = (elapsed % travelTime) / travelTime;
    const position = contacts % 2 === 0 ? progress : 1 - progress;
    const radius = Math.min(width * 0.2, height * 0.32);
    const x = radius + (width - 2 * radius) * position;
    context.fillStyle = contacts === 0 ? '#fff' : BOUNCE_COLORS[(contacts - 1) % BOUNCE_COLORS.length];
    context.beginPath();
    context.arc(x, height / 2, radius, 0, 2 * Math.PI);
    context.fill();
  }

  function drawVisual(canvas, mode, elapsed = 0) {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    switch (mode) {
      case 'bars': drawBars(context, width, height, BAR_COLORS); break;
      case 'grayscale': {
        const colors = Array.from({ length: 16 }, (_, index) => {
          const value = index * 17;
          return 'rgb(' + value + ', ' + value + ', ' + value + ')';
        });
        drawBars(context, width, height, colors);
        break;
      }
      case 'grid': drawGrid(context, width, height); break;
      case 'macbeth': drawMacbeth(context, width, height); break;
      case 'bounce': drawBounce(context, width, height, elapsed); break;
    }
  }

  return { drawFrameCode, drawVisual, sizeCanvas };
})();
