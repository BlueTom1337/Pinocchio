/**
 * Pure Vanilla JS QR-Code Generator (ISO/IEC 18004, Byte-Modus, Fehlerkorrektur M, Version 1–10)
 * Funktioniert komplett offline ohne externe Bibliotheken oder CDNs.
 */
(function (global) {
  "use strict";

  // Galois-Feld GF(256) mit primitivem Polynom 0x11d (285)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGalois() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Spezifikation für Fehlerkorrektur-Level M (Version 1 bis 10)
  // [version, ecPerBlock, g1Blocks, g1DataCW, g2Blocks, g2DataCW, alignmentCoords, remainderBits]
  const VERSION_SPECS_M = [
    null,
    [1, 10, 1, 16, 0, 0, [], 0],
    [2, 16, 1, 28, 0, 0, [6, 18], 7],
    [3, 26, 1, 44, 0, 0, [6, 22], 7],
    [4, 18, 2, 32, 0, 0, [6, 26], 7],
    [5, 24, 2, 43, 0, 0, [6, 30], 7],
    [6, 16, 4, 27, 0, 0, [6, 34], 7],
    [7, 18, 4, 31, 0, 0, [6, 22, 38], 0],
    [8, 22, 2, 38, 2, 39, [6, 24, 42], 0],
    [9, 22, 3, 36, 2, 37, [6, 26, 46], 0],
    [10, 26, 4, 43, 1, 44, [6, 28, 50], 0]
  ];

  // 15-Bit Format-Information für EC Level M (00) und Masken 0..7 (bereits XOR 0x5412)
  const FORMAT_BITS_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0
  ];

  // 18-Bit Versions-Information für Version 7..10
  const VERSION_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  function encodeDataBits(bytes, version) {
    const spec = VERSION_SPECS_M[version];
    const totalDataCW = spec[2] * spec[3] + spec[4] * spec[5];
    const bits = [];

    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >>> i) & 1);
      }
    }

    // Modus: Byte (0100)
    pushBits(0b0100, 4);
    // Zeichenanzahl (8 Bit für Version 1-9, 16 Bit ab Version 10)
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    // Nutzdaten
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const maxBits = totalDataCW * 8;
    // Terminator (bis zu 4 Nullen)
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);

    // Auf Byte-Grenze auffüllen
    while (bits.length % 8 !== 0) bits.push(0);

    // Codewörter bilden
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
      codewords.push(byte);
    }

    // Abwechselnd mit 0xEC und 0x11 auffüllen
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (codewords.length < totalDataCW) {
      codewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    return new Uint8Array(codewords);
  }

  function interleaveCodewords(dataCW, spec) {
    const [, ecLen, g1Blocks, g1Len, g2Blocks, g2Len] = spec;
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let i = 0; i < g1Blocks; i++) {
      const block = dataCW.slice(offset, offset + g1Len);
      offset += g1Len;
      dataBlocks.push(block);
      ecBlocks.push(rsEncode(block, ecLen));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const block = dataCW.slice(offset, offset + g2Len);
      offset += g2Len;
      dataBlocks.push(block);
      ecBlocks.push(rsEncode(block, ecLen));
    }

    const out = [];
    const maxDataLen = Math.max(g1Len, g2Len);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) out.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecLen; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        out.push(ecBlocks[b][i]);
      }
    }
    return out;
  }

  function createMatrix(size) {
    return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  }

  function placeFinder(matrix, isFunction, row, col) {
    const size = matrix.length;
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inBorder = r === -1 || r === 7 || c === -1 || c === 7;
        const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[rr][cc] = !inBorder && (inOuter || inInner) ? 1 : 0;
        isFunction[rr][cc] = 1;
      }
    }
  }

  function placeAlignment(matrix, isFunction, coords) {
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const rCenter = coords[i];
        const cCenter = coords[j];
        if (isFunction[rCenter][cCenter]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const val = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0) ? 1 : 0;
            matrix[rCenter + r][cCenter + c] = val;
            isFunction[rCenter + r][cCenter + c] = 1;
          }
        }
      }
    }
  }

  function placeTimingAndDark(matrix, isFunction) {
    const size = matrix.length;
    for (let i = 8; i < size - 8; i++) {
      const bit = i % 2 === 0 ? 1 : 0;
      if (!isFunction[6][i]) {
        matrix[6][i] = bit;
        isFunction[6][i] = 1;
      }
      if (!isFunction[i][6]) {
        matrix[i][6] = bit;
        isFunction[i][6] = 1;
      }
    }
    // Dunkles Modul
    matrix[size - 8][8] = 1;
    isFunction[size - 8][8] = 1;
  }

  function reserveFormatAndVersion(matrix, isFunction, version) {
    const size = matrix.length;
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        isFunction[8][i] = 1;
        isFunction[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunction[8][size - 1 - i] = 1;
      if (i < 7) isFunction[size - 1 - i][8] = 1;
    }
    if (version >= 7) {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 3; j++) {
          isFunction[i][size - 11 + j] = 1;
          isFunction[size - 11 + j][i] = 1;
        }
      }
    }
  }

  function placeDataBits(matrix, isFunction, allCodewords, remainderBits) {
    const size = matrix.length;
    const bits = [];
    for (let i = 0; i < allCodewords.length; i++) {
      for (let b = 7; b >= 0; b--) {
        bits.push((allCodewords[i] >>> b) & 1);
      }
    }
    for (let i = 0; i < remainderBits; i++) bits.push(0);

    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // Timing-Spalte überspringen
      for (let vert = 0; vert < size; vert++) {
        const row = upward ? size - 1 - vert : vert;
        for (let dx = 0; dx < 2; dx++) {
          const col = right - dx;
          if (!isFunction[row][col]) {
            matrix[row][col] = bitIdx < bits.length ? bits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskBit(maskPattern, r, c) {
    switch (maskPattern) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyFormatAndVersion(matrix, version, maskPattern) {
    const size = matrix.length;
    const fmt = FORMAT_BITS_M[maskPattern];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >>> i) & 1;
      // Vertikal links + rechts oben
      if (i < 6) matrix[i][8] = bit;
      else if (i < 8) matrix[i + 1][8] = bit;
      else matrix[size - 15 + i][8] = bit;

      // Horizontal oben + rechts
      if (i < 8) matrix[8][size - 1 - i] = bit;
      else if (i < 9) matrix[8][15 - i] = bit;
      else matrix[8][14 - i] = bit;
    }

    if (version >= 7) {
      const vBits = VERSION_BITS[version];
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >>> i) & 1;
        const a = Math.floor(i / 3);
        const b = i % 3;
        matrix[a][size - 11 + b] = bit;
        matrix[size - 11 + b][a] = bit;
      }
    }
  }

  function scorePenalty(matrix) {
    const size = matrix.length;
    let penalty = 0;

    // Regel 1: Aufeinanderfolgende gleiche Module (>= 5)
    for (let r = 0; r < size; r++) {
      let runColor = matrix[r][0];
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (matrix[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = matrix[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runColor = matrix[0][c];
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (matrix[r][c] === runColor) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runColor = matrix[r][c];
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }

    // Regel 2: 2x2-Blöcke
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = matrix[r][c];
        if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Regel 3: Finder-ähnliche Muster (1011101 + 0000 davor oder danach)
    const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 11; c++) {
        let m1 = true, m2 = true, m3 = true, m4 = true;
        for (let k = 0; k < 11; k++) {
          if (matrix[r][c + k] !== p1[k]) m1 = false;
          if (matrix[r][c + k] !== p2[k]) m2 = false;
          if (matrix[c + k][r] !== p1[k]) m3 = false;
          if (matrix[c + k][r] !== p2[k]) m4 = false;
        }
        if (m1 || m2) penalty += 40;
        if (m3 || m4) penalty += 40;
      }
    }

    // Regel 4: Verhältnis dunkler Module
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] === 1) dark++;
      }
    }
    const percent = (dark * 100) / (size * size);
    const k = Math.floor(Math.abs(percent - 50) / 5);
    penalty += k * 10;

    return penalty;
  }

  function generateMatrix(text) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(text);

    // Passende Version (1..10) wählen
    let version = -1;
    for (let v = 1; v < VERSION_SPECS_M.length; v++) {
      const spec = VERSION_SPECS_M[v];
      const totalDataCW = spec[2] * spec[3] + spec[4] * spec[5];
      const headerBits = 4 + (v >= 10 ? 16 : 8);
      const neededBytes = Math.ceil((headerBits + bytes.length * 8) / 8);
      if (neededBytes <= totalDataCW) {
        version = v;
        break;
      }
    }
    if (version === -1) {
      throw new Error("Text ist zu lang für QR-Version 10.");
    }

    const spec = VERSION_SPECS_M[version];
    const size = version * 4 + 17;
    const dataCW = encodeDataBits(bytes, version);
    const allCW = interleaveCodewords(dataCW, spec);

    const baseMatrix = createMatrix(size);
    const isFunction = createMatrix(size).map((row) => row.fill(0));

    placeFinder(baseMatrix, isFunction, 0, 0);
    placeFinder(baseMatrix, isFunction, 0, size - 7);
    placeFinder(baseMatrix, isFunction, size - 7, 0);
    placeAlignment(baseMatrix, isFunction, spec[6]);
    placeTimingAndDark(baseMatrix, isFunction);
    reserveFormatAndVersion(baseMatrix, isFunction, version);
    placeDataBits(baseMatrix, isFunction, allCW, spec[7]);

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = baseMatrix.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunction[r][c] && maskBit(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      applyFormatAndVersion(candidate, version, mask);
      const score = scorePenalty(candidate);
      if (score < bestScore) {
        bestScore = score;
        bestMatrix = candidate;
      }
    }

    return bestMatrix;
  }

  function renderSVG(text, options) {
    const opts = Object.assign(
      {
        quietZone: 4,
        darkColor: "#26211D",
        lightColor: "#FFFFFF",
        title: "QR-Code"
      },
      options || {}
    );

    const matrix = generateMatrix(text);
    const n = matrix.length;
    const full = n + opts.quietZone * 2;

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", `0 0 ${full} ${full}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", opts.title);
    svg.setAttribute("shape-rendering", "crispEdges");

    const bg = document.createElementNS(svgNS, "rect");
    bg.setAttribute("width", String(full));
    bg.setAttribute("height", String(full));
    bg.setAttribute("fill", opts.lightColor);
    svg.appendChild(bg);

    let pathD = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          const x = c + opts.quietZone;
          const y = r + opts.quietZone;
          pathD += `M${x},${y}h1v1h-1z`;
        }
      }
    }

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", pathD);
    path.setAttribute("fill", opts.darkColor);
    svg.appendChild(path);

    return { svg, matrix };
  }

  function renderToDataURL(text, pixelSize, options) {
    const opts = Object.assign(
      {
        quietZone: 4,
        darkColor: "#26211D",
        lightColor: "#FFFFFF"
      },
      options || {}
    );
    const matrix = generateMatrix(text);
    const n = matrix.length;
    const full = n + opts.quietZone * 2;
    const scale = Math.max(4, Math.floor((pixelSize || 520) / full));
    const dim = full * scale;

    const canvas = document.createElement("canvas");
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = opts.lightColor;
    ctx.fillRect(0, 0, dim, dim);

    ctx.fillStyle = opts.darkColor;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          ctx.fillRect((c + opts.quietZone) * scale, (r + opts.quietZone) * scale, scale, scale);
        }
      }
    }
    return canvas.toDataURL("image/png");
  }

  global.PinocchioQR = {
    generateMatrix,
    renderSVG,
    renderToDataURL
  };
})(window);
