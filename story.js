// O cartaz é desenhado localmente com a capa e os dados de um único jogo.
const GameStory = (() => {
  'use strict';
  const ink = '#191b19', paper = '#faf7ed';
  const font = 'Archivo, "Helvetica Neue", Arial, sans-serif';
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  function type(ctx, size, weight = 800, spacing = -.05) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.letterSpacing = (spacing * size) + 'px';
  }
  function icon(ctx, id, x, y, width, color, stroke = false) {
    const symbol = document.getElementById(id);
    ctx.save();
    ctx.translate(x, y);
    const scale = width / symbol.viewBox.baseVal.width;
    ctx.scale(scale, scale);
    const path = new Path2D(symbol.querySelector('path').getAttribute('d'));
    if (stroke) {
      ctx.lineWidth = 2;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.stroke(path);
    } else {
      ctx.fillStyle = color;
      ctx.fill(path, 'evenodd');
    }
    ctx.restore();
  }

  // Capa tipográfica para títulos cadastrados sem imagem.
  function placeholder(name) {
    const c = canvas(540, 720), ctx = c.getContext('2d');
    const colors = ['#ff5731', '#94acf2', '#f8c339', '#9ac5ac', '#ed92a6'];
    const seed = Array.from(name).reduce((n, ch) => (n * 31 + ch.codePointAt(0)) >>> 0, 0);
    ctx.fillStyle = colors[seed % colors.length];
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = ink;
    ctx.translate(270, 370);
    ctx.rotate(-Math.PI / 5);
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 14 - 133, 0, 152, 278, 0, 0, 2 * Math.PI);
      ctx.lineWidth = 7;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.fillRect(-197, -135, 394, 270);
    ctx.fillStyle = paper;
    type(ctx, 200, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = name.trim().split(/\s+/);
    const initials = words.slice(0, 2).map(word => Array.from(word)[0]).join('');
    ctx.fillText(initials.toUpperCase(), 0, 12, 338);
    return c;
  }
  async function loadCover(game) {
    if (game.cover) {
      const img = new Image();
      img.src = game.cover;
      try { await img.decode(); return img; } catch {}
    }
    return placeholder(game.name);
  }

  // Duotone da própria arte. A amostra reduzida também fornece a trama de impressão.
  function backdrop(ctx, img) {
    const sample = canvas(90, 100), s = sample.getContext('2d');
    s.drawImage(img, -15, -30, 120, 160);
    const pixels = s.getImageData(0, 0, 90, 100).data;
    let red = 0, green = 0, blue = 0, weight = 0;
    const light = [];
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const w = (Math.max(r, g, b) - Math.min(r, g, b)) ** 2;
      red += r * w; green += g * w; blue += b * w; weight += w;
      light.push((.3 * r + .6 * g + .1 * b) / 255);
    }
    const rgb = weight ? [red / weight, green / weight, blue / weight] : [0, 0, 0];
    const low = Math.min(...rgb), span = Math.max(...rgb) - low;
    const color = span < 22 ? [83, 103, 150] : rgb.map(v => 48 + 190 * (v - low) / span);
    const tint = f => 'rgb(' + color.map(v => Math.round(12 + f * v)).join(',') + ')';
    const wash = ctx.createLinearGradient(0, 0, 0, 1170);
    wash.addColorStop(0, tint(.21));
    wash.addColorStop(.57, tint(.85));
    wash.addColorStop(1, tint(.49));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1080, 1200);
    ctx.save();
    ctx.globalCompositeOperation = 'luminosity';
    ctx.globalAlpha = .29;
    ctx.drawImage(img, -180, -360, 1440, 1920);
    ctx.restore();
    ctx.fillStyle = 'rgba(10,10,10,.28)';
    light.forEach((v, i) => {
      const row = Math.floor(i / 90), x = (i % 90) * 12 + (row % 2) * 6, y = row * 12;
      const radius = 1 + 4.6 * (1 - v);
      if (i % 90 === 0) ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      if (i % 90 === 89) ctx.fill();
    });

    ctx.fillStyle = paper;
    type(ctx, 54, 900, -.065);
    const start = (1080 - ctx.measureText('Gamebook').width - 92) / 2;
    icon(ctx, 'mark', start, 178, 72, paper);
    ctx.fillText('Gamebook', start + 92, 224);
  }

  function jacket(ctx, img) {
    ctx.save();
    ctx.translate(540, 686);
    ctx.rotate(-.082);
    ctx.translate(-276, -368);
    ctx.shadowColor = 'rgba(0,0,0,.58)';
    ctx.shadowOffsetY = 34;
    ctx.shadowOffsetX = 16;
    ctx.shadowBlur = 48;
    ctx.fillStyle = '#151413';
    ctx.fillRect(-6, 3, 560, 742);
    ctx.shadowColor = 'transparent';
    ctx.drawImage(img, 0, 0, 552, 736);
    const gloss = ctx.createLinearGradient(0, 0, 552, 0);
    for (const [stop, color] of [[0,'#0007'], [.008,'#fff4'], [.029,'#fff1'], [.034,'#0004'], [.041,'#fff2'], [.06,'#fff0'], [.99,'#fff0'], [1,'#0003']]) {
      gloss.addColorStop(stop, color);
    }
    ctx.fillStyle = gloss;
    ctx.fillRect(0, 0, 552, 736);
    ctx.strokeStyle = '#ffffff4d';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 550, 734);
    ctx.restore();
  }

  function title(ctx, name) {
    // Ajusta inclusive títulos sem espaços sem cortar as últimas palavras.
    const limit = 920;
    let lines, size;
    for (size = 116; size >= 28; size -= 2) {
      type(ctx, size, 800, -.055);
      lines = [];
      let line = '';
      for (const word of name.split(/\s+/)) {
        if (line && ctx.measureText(line + ' ' + word).width > limit) {
          lines.push(line);
          line = '';
        }
        if (line) line += ' ';
        for (const ch of word) {
          if (ctx.measureText(line + ch).width > limit) {
            lines.push(line);
            line = '';
          }
          line += ch;
        }
      }
      lines.push(line);
      if (lines.length * size * 1.04 <= 229) break;
    }
    ctx.fillStyle = ink;
    const first = 1281 + size * .34 - (lines.length - 1) * size * .52;
    lines.forEach((line, i) => ctx.fillText(line, 78, first + i * size * 1.04, limit));
  }

  function stat(ctx, { x, width, symbol, label, value, total }) {
    icon(ctx, symbol, x, 1484, 42, '#e24019', symbol === 'cup');
    ctx.fillStyle = ink;
    type(ctx, 33, 700, .08);
    ctx.fillText(label, x + 60, 1518);
    const suffix = '/ ' + total;
    type(ctx, 124);
    const valueWidth = ctx.measureText(value).width;
    type(ctx, 60, 600, -.035);
    const factor = Math.min(1, width / (valueWidth + 18 + ctx.measureText(suffix).width));
    type(ctx, factor * 124);
    ctx.fillText(value, x - 4, 1652);
    ctx.fillStyle = '#696860';
    type(ctx, factor * 60, 600, -.035);
    ctx.fillText(suffix, x + (valueWidth + 15) * factor, 1652);
  }

  async function draw(game) {
    const [img] = await Promise.all([
      loadCover(game),
      Promise.race([
        Promise.all([600, 700, 800, 900].map(w => document.fonts.load(w + ' 72px Archivo'))).catch(() => {}),
        new Promise(resolve => setTimeout(resolve, 1400))
      ])
    ]);
    const c = canvas(1080, 1920), ctx = c.getContext('2d');
    backdrop(ctx, img);
    jacket(ctx, img);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 1142, 1080, 778);
    // Picote entre a capa e a ficha.
    ctx.beginPath();
    for (let x = 0; x <= 1080; x += 24) {
      ctx.moveTo(x - 12, 1143);
      ctx.lineTo(x, 1132);
      ctx.lineTo(x + 12, 1143);
    }
    ctx.fill();
    title(ctx, game.name);
    ctx.fillStyle = '#cdcac0';
    ctx.fillRect(80, 1424, 920, 3);
    ctx.fillRect(484, 1488, 3, 166);
    stat(ctx, {
      x: 80, width: 365, symbol: 'star', label: 'NOTA',
      value: game.rating.toFixed(1).replace('.', ','), total: 10
    });
    stat(ctx, {
      x: 545, width: 452, symbol: 'cup', label: 'TROFÉUS',
      value: String(game.t.have), total: game.t.total
    });
    return new Promise((resolve, reject) => c.toBlob(blob => blob ? resolve(blob) : reject(), 'image/png'));
  }
  return { draw, placeholder };
})();
