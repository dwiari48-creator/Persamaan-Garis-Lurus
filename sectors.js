/**
 * ATC Radar Math — Data Kampanye 6 Sektor (ATP 1 - 6 Kelas 8 SMP)
 * Berisi definisi misi, generator soal acak (Sektor 1 Boss & Sektor 6 Boss),
 * pangkat ATC, serta data Hint Rumus (KaTeX) untuk setiap sektor.
 */

(function (global) {
  'use strict';

  const ATC_RANKS = [
    { minSectors: 0, title: 'Kadet Menara', badge: 'CADET', color: 'text-slate-300' },
    { minSectors: 1, title: 'Operator Radar Junior', badge: 'TIER I', color: 'text-radar-cyan' },
    { minSectors: 2, title: 'Pengendali Lalu Lintas Muda', badge: 'TIER II', color: 'text-radar-cyan' },
    { minSectors: 3, title: 'Navigasi Udara Madya', badge: 'TIER III', color: 'text-radar-green' },
    { minSectors: 4, title: 'Perwira Pengawas Langit', badge: 'TIER IV', color: 'text-radar-green' },
    { minSectors: 5, title: 'Kapten ATC Senior', badge: 'TIER V', color: 'text-radar-amber' },
    { minSectors: 6, title: 'Komandan Ruang Udara', badge: 'COMMANDER', color: 'text-radar-amber' },
  ];

  // Generator soal acak untuk Sektor 1 Level 4 (Rush Hour)
  function generateSector1RushMissions(count = 3) {
    const candidateSlopes = [-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2];
    const missions = [];

    for (let i = 0; i < count; i++) {
      let created = null;
      let attempts = 0;

      while (!created && attempts < 200) {
        attempts++;
        const solM = candidateSlopes[Math.floor(Math.random() * candidateSlopes.length)];
        const solC = Math.floor(Math.random() * 11) - 5; // -5..5
        const possibleX = Number.isInteger(solM) ? [2, 3, 4, 5, 6, 7] : [2, 4, 6, 8];
        const ax = possibleX[Math.floor(Math.random() * possibleX.length)];
        const ay = solM * ax + solC;

        if (ay < -8 || ay > 8 || !Number.isInteger(ay)) continue;

        const storms = [];
        let stormTries = 0;
        while (storms.length < 3 && stormTries < 150) {
          stormTries++;
          const sx = Math.floor(Math.random() * 15) - 7;
          const sy = Math.floor(Math.random() * 15) - 7;
          const lineDist = Math.abs(solM * sx - sy + solC) / Math.hypot(solM, 1);
          const airportDist = Math.hypot(sx - ax, sy - ay);
          const tooClose = storms.some((s) => Math.hypot(s.x - sx, s.y - sy) < 2.5);

          if (lineDist >= 1.9 && airportDist >= 2.2 && !tooClose) {
            storms.push({ x: sx, y: sy });
          }
        }

        if (storms.length === 3) {
          created = {
            airport: { x: ax, y: ay },
            storms,
            startM: 1,
            startC: 0,
          };
        }
      }

      if (!created) {
        created = {
          airport: { x: 5, y: 4 },
          storms: [{ x: 1, y: 4 }, { x: 2, y: -1 }, { x: -2, y: 3 }],
          startM: 1,
          startC: 0,
        };
      }
      missions.push(created);
    }

    return missions;
  }

  // Format koefisien persamaan implisit ax + by + d = 0 dalam KaTeX
  function formatImplicitLatex(a, b, d) {
    const parts = [];
    if (a !== 0) {
      parts.push(a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`);
    }
    if (b !== 0) {
      const sign = b > 0 ? (parts.length ? '+ ' : '') : '- ';
      const absB = Math.abs(b);
      parts.push(`${sign}${absB === 1 ? '' : absB}y`);
    }
    if (d !== 0) {
      const sign = d > 0 ? '+ ' : '- ';
      parts.push(`${sign}${Math.abs(d)}`);
    }
    return `${parts.join(' ')} = 0`;
  }

  function formatExplicitLatex(m, c) {
    const mStr = Number.isInteger(m) ? String(m) : String(Number(m.toFixed(2)));
    const cAbs = Math.abs(c);
    const terms = [];
    if (m !== 0) {
      if (m === 1) terms.push('x');
      else if (m === -1) terms.push('-x');
      else terms.push(`${mStr}x`);
    }
    if (c !== 0) {
      if (terms.length === 0) terms.push(c < 0 ? `-${cAbs}` : `${cAbs}`);
      else terms.push(c < 0 ? `- ${cAbs}` : `+ ${cAbs}`);
    }
    return terms.length ? `y = ${terms.join(' ')}` : 'y = 0';
  }

  // Generator 3 misi Boss untuk Sektor 6: 1 Sejajar, 1 Tegak Lurus, 1 Campuran
  function generateSector6BossMissions() {
    // Himpunan gradien simetris: setiap elemen memiliki lawan tegak lurus (-1/m) di himpunan yang sama!
    const slopes = [-2, -1, -0.5, 0.5, 1, 2];
    const relations = ['parallel', 'perpendicular', Math.random() < 0.5 ? 'parallel' : 'perpendicular'];
    const missions = [];

    for (let i = 0; i < 3; i++) {
      const relation = relations[i];
      let created = null;
      let attempts = 0;

      while (!created && attempts < 200) {
        attempts++;
        const m1 = slopes[Math.floor(Math.random() * slopes.length)];
        const c1 = Math.floor(Math.random() * 9) - 4; // -4..4
        const expectedM2 = relation === 'parallel' ? m1 : -1 / m1;

        // Pastikan titik (x1, y1) menghasilkan c2 bilangan bulat dan tidak menempel di garis Pesawat A
        const possibleX = Number.isInteger(expectedM2) ? [-4, -3, -2, -1, 1, 2, 3, 4] : [-4, -2, 2, 4];
        const x1 = possibleX[Math.floor(Math.random() * possibleX.length)];
        const y1 = Math.floor(Math.random() * 11) - 5; // -5..5
        const expectedC2 = y1 - expectedM2 * x1;

        if (!Number.isInteger(expectedC2) || expectedC2 < -9 || expectedC2 > 9) continue;
        // Hindari titik (x1, y1) berada tepat di garis Pesawat A jika sejajar
        if (Math.abs(m1 * x1 + c1 - y1) < 1.2) continue;

        // Untuk misi ke-3 (Campuran), tampilkan dalam bentuk implisit ax + by + d = 0 agar menantang!
        let lineALatex;
        if (i === 2) {
          // y = m1*x + c1 -> jika m1 = ±0.5 kalikan 2 agar koefisien bulat
          const scale = Number.isInteger(m1) ? 1 : 2;
          const a = Math.round(-m1 * scale);
          const b = scale;
          const d = Math.round(-c1 * scale);
          lineALatex = formatImplicitLatex(a, b, d);
        } else {
          lineALatex = formatExplicitLatex(m1, c1);
        }

        created = {
          id: `6-${i + 1}`,
          relation,
          relationLabel: relation === 'parallel' ? 'SEJAJAR' : 'TEGAK LURUS',
          lineA: { m: m1, c: c1, latex: lineALatex },
          point: { x: x1, y: y1 },
          expectedM2,
          expectedC2,
          startM: 1,
          startC: 0,
        };
      }

      if (!created) {
        created = {
          id: `6-${i + 1}`,
          relation,
          relationLabel: relation === 'parallel' ? 'SEJAJAR' : 'TEGAK LURUS',
          lineA: { m: 2, c: 1, latex: 'y = 2x + 1' },
          point: { x: 2, y: 2 },
          expectedM2: relation === 'parallel' ? 2 : -0.5,
          expectedC2: relation === 'parallel' ? -2 : 3,
          startM: 1,
          startC: 0,
        };
      }

      missions.push(created);
    }

    return missions;
  }

  const SECTORS = {
    1: {
      id: 1,
      code: 'SEKTOR 1',
      name: 'Mengenal Bentuk Umum (y = mx + c)',
      shortTitle: 'Bentuk Umum Garis',
      atp: 'ATP 1 • Persamaan y = mx + c',
      description: 'Kuasai peran gradien m dan konstanta c dalam mengarahkan pesawat di layar radar melalui 4 level tantangan.',
      mode: 'sector1',
      hintFormula: {
        title: 'Rumus Sektor 1: Bentuk Umum Garis Lurus',
        formulaLatex: 'y = mx + c',
        points: [
          '<strong>m (Gradien)</strong> menentukan kemiringan arah terbang. Jika m > 0 jalur menanjak ke kanan, m < 0 menurun ke kanan, m = 0 datar.',
          '<strong>c (Konstanta)</strong> menentukan titik potong di sumbu-y pada koordinat <code>(0, c)</code> dan menggeser garis naik-turun sejajar.',
          'Substitusikan titik bandara <code>(x, y)</code> ke rumus untuk mencari nilai c atau m yang tepat!',
        ],
        exampleLatex: '\\text{Target } (4, 5),\\; m = 0.5 \\implies 5 = 0.5(4) + c \\implies c = 3',
        hasSimulator: true,
      },
      levels: {
        1: {
          title: 'Level 1: Menggeser Konstanta c',
          desc: 'Gradien m dikunci (m = 1). Atur konstanta c agar jalur terbang bergeser naik atau turun tepat ke bandara tujuan!',
          lockM: true,
          lockC: false,
          missions: [
            { airport: { x: 3, y: 6 }, storms: [{ x: 1, y: 1 }, { x: -2, y: -5 }], startM: 1, startC: 0 },
            { airport: { x: 4, y: -1 }, storms: [{ x: 2, y: 2 }, { x: -3, y: -2 }], startM: 1, startC: 0 },
          ],
        },
        2: {
          title: 'Level 2: Mengatur Gradien m',
          desc: 'Konstanta c dikunci (c = 0), garis selalu melewati (0, 0). Atur gradien m (positif, negatif, 0.5, atau 0) menuju bandara!',
          lockM: false,
          lockC: true,
          missions: [
            { airport: { x: 6, y: 3 }, storms: [{ x: 4, y: 4 }, { x: 3, y: 6 }], startM: 1, startC: 0 },
            { airport: { x: 4, y: -6 }, storms: [{ x: 4, y: -4 }, { x: 4, y: 4 }], startM: 1, startC: 0 },
            { airport: { x: 6, y: 0 }, storms: [{ x: 4, y: 4 }, { x: 4, y: -4 }], startM: 1, startC: 0 },
          ],
        },
        3: {
          title: 'Level 3: Navigasi Penuh (m & c)',
          desc: 'Semua kendali terbuka! Kombinasikan gradien m dan konstanta c untuk menghindari awan badai dan mendarat di bandara.',
          lockM: false,
          lockC: false,
          missions: [
            { airport: { x: 4, y: 5 }, storms: [{ x: 0, y: 1 }, { x: -2, y: -1 }, { x: 0, y: 5 }], startM: 1, startC: 0 },
            { airport: { x: 6, y: -2 }, storms: [{ x: 2, y: 2 }, { x: 0, y: 4 }, { x: 2, y: -2 }, { x: 3, y: -2 }], startM: 1, startC: 0 },
          ],
        },
        4: {
          title: 'Level 4: Rush Hour (Boss Sektor 1)',
          desc: 'Lalu lintas padat! Selesaikan 3 misi koordinat acak berturut-turut sebelum batas waktu 90 detik habis.',
          lockM: false,
          lockC: false,
          isRushHour: true,
          timerSeconds: 90,
          missions: [],
        },
      },
    },

    2: {
      id: 2,
      code: 'SEKTOR 2',
      name: 'Menentukan Kemiringan (Gradien m)',
      shortTitle: 'Identifikasi Gradien',
      atp: 'ATP 2 • Gradien dari Grafik & Persamaan',
      description: 'Identifikasi nilai gradien m dari grafik radar, persamaan y = mx + c, dan bentuk implisit ax + by + c = 0 untuk mengunci sinyal.',
      mode: 'sector2',
      hintFormula: {
        title: 'Rumus Sektor 2: Menentukan Gradien (m)',
        formulaLatex: 'm = \\frac{y_2 - y_1}{x_2 - x_1} \\qquad \\text{atau} \\qquad ax + by + c = 0 \\implies m = -\\frac{a}{b}',
        points: [
          '<strong>Dari Grafik:</strong> Pilih 2 titik sudut kotak yang jelas pada garis, lalu hitung perubahan vertikal dibagi horizontal (<code>Δy / Δx</code>).',
          '<strong>Dari Bentuk y = mx + c:</strong> Gradien m adalah angka koefisien tepat di depan variabel <code>x</code>.',
          '<strong>Dari Bentuk ax + by + c = 0:</strong> Gunakan rumus cepat <code>m = -a / b</code> atau ubah dulu menjadi <code>y = mx + c</code>.',
        ],
        exampleLatex: '3x - 2y + 4 = 0 \\implies a = 3,\\; b = -2 \\implies m = -\\frac{3}{-2} = \\frac{3}{2} = 1.5',
      },
      missions: [
        {
          id: '2-1',
          variation: 'graph',
          tag: 'Variasi 1 • Grafik Radar',
          title: 'Identifikasi Gradien dari Grafik Garis',
          desc: 'Radar mendeteksi pesawat melintas lurus melewati titik A(0, 2) dan B(4, 4). Hitung gradien m untuk mengunci sinyal!',
          line: { m: 0.5, c: 2 },
          highlightPoints: [{ x: 0, y: 2, label: 'A(0,2)' }, { x: 4, y: 4, label: 'B(4,4)' }],
          equationLabel: 'Grafik Garis Melalui A(0, 2) & B(4, 4)',
          equationLatex: '\\text{Titik } A(0, 2) \\text{ dan } B(4, 4)',
          expectedM: 0.5,
          explain: 'm = (4 - 2) / (4 - 0) = 2 / 4 = 1/2 (0.5).',
        },
        {
          id: '2-2',
          variation: 'explicit',
          tag: 'Variasi 2 • Bentuk Eksplisit',
          title: 'Identifikasi Gradien dari y = mx + c',
          desc: 'Transponder pesawat mengirim persamaan lintasan di bawah ini. Masukkan nilai gradien m untuk mengunci sinyal radar!',
          line: { m: -1.5, c: 3 },
          highlightPoints: [],
          equationLabel: 'Persamaan Transponder Pesawat',
          equationLatex: 'y = -\\frac{3}{2}x + 3',
          expectedM: -1.5,
          explain: 'Pada bentuk y = mx + c, koefisien x adalah -3/2 (atau -1.5).',
        },
        {
          id: '2-3',
          variation: 'implicit',
          tag: 'Variasi 3 • Bentuk Implisit',
          title: 'Identifikasi Gradien dari ax + by + c = 0',
          desc: 'Sinyal terenkripsi berbentuk persamaan implisit. Tentukan gradien m untuk mengunci lintasan pesawat!',
          line: { m: 1.5, c: 2 },
          highlightPoints: [],
          equationLabel: 'Persamaan Radar Terenkripsi',
          equationLatex: '3x - 2y + 4 = 0',
          expectedM: 1.5,
          explain: 'Pada 3x - 2y + 4 = 0, a = 3 dan b = -2, sehingga m = -a/b = -3/(-2) = 3/2 (1.5).',
        },
      ],
    },

    3: {
      id: 3,
      code: 'SEKTOR 3',
      name: 'Garis dengan Gradien m & Titik (x₁, y₁)',
      shortTitle: 'Gradien & Satu Titik',
      atp: 'ATP 3 • Rumus y - y₁ = m(x - x₁)',
      description: 'Hitung persamaan y = mx + c dari posisi pesawat (x₁, y₁) dan instruksi gradien m (pratinjau garis disembunyikan sebelum terbang!).',
      mode: 'sector3',
      hintFormula: {
        title: 'Rumus Sektor 3: Gradien m Melalui (x₁, y₁)',
        formulaLatex: 'y - y_1 = m(x - x_1)',
        points: [
          'Masukkan gradien <code>m</code> dan koordinat pesawat <code>(x₁, y₁)</code> ke dalam rumus <code>y - y₁ = m(x - x₁)</code>.',
          'Jabarkan ruas kanan dan pindahkan <code>-y₁</code> ke kanan hingga terbentuk <code>y = mx + c</code>.',
          'Karena pratinjau jalur disembunyikan, pastikan hasil nilai <code>m</code> dan <code>c</code> sudah tepat sebelum menekan Terbangkan!',
        ],
        exampleLatex: '(2, 3),\\; m = 2 \\implies y - 3 = 2(x - 2) \\implies y = 2x - 1',
      },
      missions: [
        {
          id: '3-1',
          title: 'Misi 3.1: Lepas Landas dari (2, 3)',
          desc: 'Pesawat berada di titik (2, 3). Menara memberi perintah arah gradien m = 2. Hitung y = mx + c lalu terbangkan pesawat!',
          point: { x: 2, y: 3 },
          targetM: 2,
          expectedC: -1,
          startM: 1,
          startC: 0,
        },
        {
          id: '3-2',
          title: 'Misi 3.2: Menurun dari (4, 1)',
          desc: 'Pesawat berada di titik (4, 1) dengan instruksi gradien m = -0.5. Susun persamaan y = mx + c yang tepat!',
          point: { x: 4, y: 1 },
          targetM: -0.5,
          expectedC: 3,
          startM: 1,
          startC: 0,
        },
        {
          id: '3-3',
          title: 'Misi 3.3: Pendakian dari (-2, -4)',
          desc: 'Pesawat berada di titik (-2, -4) dengan instruksi gradien m = 1.5. Hitung nilai c dan terbangkan pesawat!',
          point: { x: -2, y: -4 },
          targetM: 1.5,
          expectedC: -1,
          startM: 1,
          startC: 0,
        },
      ],
    },

    4: {
      id: 4,
      code: 'SEKTOR 4',
      name: 'Persamaan Garis Melalui Dua Titik',
      shortTitle: 'Rute Dua Bandara',
      atp: 'ATP 4 • Persamaan Melalui (x₁, y₁) & (x₂, y₂)',
      description: 'Hubungkan rute penerbangan lurus dari Bandara Asal (x₁, y₁) menuju Bandara Tujuan (x₂, y₂) dengan menentukan m dan c.',
      mode: 'sector4',
      hintFormula: {
        title: 'Rumus Sektor 4: Garis Melalui Dua Titik',
        formulaLatex: 'm = \\frac{y_2 - y_1}{x_2 - x_1} \\qquad \\text{lalu} \\qquad y - y_1 = m(x - x_1)',
        points: [
          '<strong>Langkah 1:</strong> Hitung gradien <code>m</code> dari selisih koordinat kedua bandara: <code>(y₂ - y₁) / (x₂ - x₁)</code>.',
          '<strong>Langkah 2:</strong> Pilih salah satu titik bandara, misalnya <code>(x₁, y₁)</code>, lalu masukkan ke <code>y - y₁ = m(x - x₁)</code> untuk mendapat konstanta <code>c</code>.',
        ],
        exampleLatex: '(-4, 4) \\text{ & } (4, 0) \\implies m = \\frac{0-4}{4-(-4)} = -0.5,\\; y = -0.5x + 2',
      },
      missions: [
        {
          id: '4-1',
          title: 'Misi 4.1: Koridor Barat ke Timur',
          desc: 'Hubungkan Bandara Asal (-2, -1) menuju Bandara Tujuan (4, 5). Tentukan gradien m dan konstanta c!',
          p1: { x: -2, y: -1 },
          p2: { x: 4, y: 5 },
          expectedM: 1,
          expectedC: 1,
          startM: 0,
          startC: 0,
        },
        {
          id: '4-2',
          title: 'Misi 4.2: Rute Landai Lintas Sumbu',
          desc: 'Hubungkan Bandara Asal (-4, 4) menuju Bandara Tujuan (4, 0). Hitung m dan c dengan teliti!',
          p1: { x: -4, y: 4 },
          p2: { x: 4, y: 0 },
          expectedM: -0.5,
          expectedC: 2,
          startM: 0,
          startC: 0,
        },
        {
          id: '4-3',
          title: 'Misi 4.3: Jalur Menanjak Tajam',
          desc: 'Hubungkan Bandara Asal (-2, -5) menuju Bandara Tujuan (2, 1). Tentukan persamaan garis lurusnya!',
          p1: { x: -2, y: -5 },
          p2: { x: 2, y: 1 },
          expectedM: 1.5,
          expectedC: -2,
          startM: 0,
          startC: 0,
        },
      ],
    },

    5: {
      id: 5,
      code: 'SEKTOR 5',
      name: 'Garis Sejajar & Tegak Lurus',
      shortTitle: 'Sejajar & Tegak Lurus',
      atp: 'ATP 5 • Hubungan Gradien (m₁ & m₂)',
      description: 'Protokol Anti-Tabrakan: Tentukan gradien Pesawat B (m₂) agar sejajar (m₁ = m₂) atau tegak lurus (m₁ × m₂ = -1) dengan Pesawat A.',
      mode: 'sector5',
      hintFormula: {
        title: 'Rumus Sektor 5: Hubungan Gradien Dua Garis',
        formulaLatex: '\\text{Sejajar: } m_1 = m_2 \\qquad | \\qquad \\text{Tegak Lurus: } m_1 \\times m_2 = -1',
        points: [
          '<strong>Dua Garis Sejajar (∥):</strong> Memiliki kemiringan yang sama persis, sehingga <code>m₂ = m₁</code>.',
          '<strong>Dua Garis Tegak Lurus (⊥):</strong> Hasil kali gradiennya <code>-1</code>. Cara cepat: <em>balik pecahan lalu ubah tandanya</em> (<code>m₂ = -1 / m₁</code>).',
        ],
        exampleLatex: 'm_1 = \\frac{1}{2} \\implies \\text{Tegak lurus: } m_2 = -2 \\quad (\\tfrac{1}{2} \\times (-2) = -1)',
      },
      missions: [
        {
          id: '5A-1',
          subLevel: 'Level 5A (Sejajar)',
          relation: 'parallel',
          title: 'Protokol Sejajar: Hindari Persimpangan',
          desc: 'Jalur Pesawat A memiliki persamaan y = 2x - 3. Tentukan gradien Pesawat B (m₂) agar terbang SEJAJAR dengan Pesawat A!',
          lineA: { m: 2, c: -3, latex: 'y = 2x - 3' },
          lineBC: 2,
          expectedM2: 2,
          explain: 'Karena sejajar, m₂ = m₁ = 2.',
        },
        {
          id: '5A-2',
          subLevel: 'Level 5A (Sejajar)',
          relation: 'parallel',
          title: 'Protokol Sejajar: Bentuk Implisit',
          desc: 'Jalur Pesawat A mengikuti x + 2y - 4 = 0. Tentukan gradien Pesawat B (m₂) agar SEJAJAR dengan jalur Pesawat A!',
          lineA: { m: -0.5, c: 2, latex: 'x + 2y - 4 = 0' },
          lineBC: -3,
          expectedM2: -0.5,
          explain: 'Dari x + 2y - 4 = 0 didapat m₁ = -1/2 (-0.5). Karena sejajar, m₂ = -1/2.',
        },
        {
          id: '5B-1',
          subLevel: 'Level 5B (Tegak Lurus)',
          relation: 'perpendicular',
          title: 'Protokol Tegak Lurus: Potong Siku-Siku',
          desc: 'Jalur Pesawat A adalah y = 0.5x + 1. Tentukan gradien Pesawat B (m₂) agar memotong TEGAK LURUS (90°) jalur Pesawat A!',
          lineA: { m: 0.5, c: 1, latex: 'y = \\frac{1}{2}x + 1' },
          lineBC: 3,
          expectedM2: -2,
          explain: 'Karena tegak lurus, m₁ × m₂ = -1. Untuk m₁ = 1/2, maka m₂ = -2.',
        },
        {
          id: '5B-2',
          subLevel: 'Level 5B (Tegak Lurus)',
          relation: 'perpendicular',
          title: 'Protokol Tegak Lurus: Gradien Negatif',
          desc: 'Jalur Pesawat A adalah y = -2x + 3. Tentukan gradien Pesawat B (m₂) agar memotong TEGAK LURUS (90°) jalur Pesawat A!',
          lineA: { m: -2, c: 3, latex: 'y = -2x + 3' },
          lineBC: 0,
          expectedM2: 0.5,
          explain: 'Karena tegak lurus, m₂ = -1 / (-2) = 1/2 (0.5).',
        },
      ],
    },

    6: {
      id: 6,
      code: 'SEKTOR 6 (BOSS)',
      name: 'Komandan Ruang Udara',
      shortTitle: 'Boss: Sejajar/Tegak Lurus + Titik',
      atp: 'ATP 6 • Gabungan Relasi Garis & Titik',
      description: 'Tantangan Akhir! Susun persamaan lengkap y = mx + c untuk Pesawat B yang melewati titik bandara (x₁, y₁) sekaligus sejajar/tegak lurus Pesawat A (3 misi berbatas waktu 120 detik).',
      mode: 'sector6',
      timerSeconds: 120,
      hintFormula: {
        title: 'Rumus Sektor 6 (BOSS): Gabungan Relasi & Satu Titik',
        formulaLatex: 'm_2 = m_1 \\text{ (Sejajar)} \\;\\big|\\; m_2 = -\\frac{1}{m_1} \\text{ (Tegak Lurus)} \\implies y - y_1 = m_2(x - x_1)',
        points: [
          '<strong>Langkah 1:</strong> Tentukan gradien Pesawat A (<code>m₁</code>) dari persamaannya.',
          '<strong>Langkah 2:</strong> Tentukan gradien Pesawat B (<code>m₂</code>) sesuai perintah (Sejajar: <code>m₂ = m₁</code>, atau Tegak Lurus: <code>m₂ = -1/m₁</code>).',
          '<strong>Langkah 3:</strong> Masukkan <code>m₂</code> dan koordinat bandara <code>(x₁, y₁)</code> ke <code>y - y₁ = m₂(x - x₁)</code> untuk mendapat <code>c</code>.',
        ],
        exampleLatex: 'y = 2x + 1 \\;(\\perp)\\; \\text{melalui } (2, 2) \\implies m_2 = -0.5,\\; y = -0.5x + 3',
      },
      missions: [], // Diisi dinamis oleh generateSector6BossMissions()
    },
  };

  global.ATC_DATA = {
    ATC_RANKS,
    SECTORS,
    generateSector1RushMissions,
    generateSector6BossMissions,
  };
})(window);
