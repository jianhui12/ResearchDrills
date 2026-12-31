// Original vector artwork. The diagrams are decorative, not charts of the hidden outcomes.
(function () {
  'use strict';
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const star = (x, y, r, fill = '#fff') =>
    `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0-11 Q.8-1 10 0Q1 1 0 11Q-1 1 -10 0Q-1-1 0-11" fill="${fill}" />`;
  const plus = (x, y, s, stroke) =>
    `<path d="M${x - s} ${y}h${2 * s}M${x} ${y - s}v${2 * s}" fill="none" stroke="${stroke}"/>`;
  function hero() {
    const ink = '#bfaaff',
      lime = '#d2ff6e';
    const face = (
      x,
      y,
      w,
      hh,
      depth,
      fill,
      edge,
      a,
      b,
      r = 0
    ) => `<g transform="translate(${x} ${y})" stroke="${edge}" stroke-linejoin="round" stroke-width="${r || 1.25}">
      <path d="M${-w} 0L0 ${hh}v${depth}L${-w} ${depth}Z" fill="${a}"/>
      <path d="M${w} 0L0 ${hh}v${depth}L${w} ${depth}Z" fill="${b}"/>
      <path d="M${-w} 0L0 ${-hh}L${w} 0L0 ${hh}Z" fill="${fill}"/></g>`;
    const tile = (x, y, c) => face(x, y, 10, 5.1, 10, c, '#ece8ff', '#8772e3', '#5944c0', 0.7);
    const panel = (n, y) => {
      const highlight = n === 1;
      let lights = seq(8, (i) =>
        seq(8, (j) => {
          let on = (i * 3 + j * 5 + n * 7) % 11;
          let clr = highlight
            ? on > 6
              ? '#fffecb'
              : '#bdee58'
            : on > 7
              ? '#d4ff75'
              : on > 4
                ? '#eee9ff'
                : '#9483fb';
          return `<circle cx="${(i - j) * 15.5}" cy="${(i + j - 7) * 7}" r="${on > 7 ? 3.2 : 1.7}" fill="${clr}" opacity="${on / 20 + 0.49}"/>`;
        })
      );
      const lineColor = highlight ? '#deff8a' : '#c2b6ff';
      return `<g transform="translate(307 ${y})">
        ${face(0, 0, 139, 63, 11, highlight ? 'url(#hlGlass)' : 'url(#violetGlass)', lineColor, highlight ? '#9cce46' : '#8160df', highlight ? '#6e9f37' : '#5244af')}
        <g opacity=".32" fill="none" stroke="${lineColor}" stroke-width=".75">
          ${seq(7, (i) => `<path d="M${((i + 1) * 31) / 2 - 124} ${-(i + 1) * 7}l124 56M${124 - ((i + 1) * 31) / 2} ${-(i + 1) * 7}l-124 56"/>`)}
          <path d="M-124 0L0 -56 124 0 0 56Z"/>
        </g>
        ${lights}
        <path d="M-139 0L0 63 139 0" stroke="${lineColor}" stroke-width="2" fill="none"/>
        ${seq(7, (i) => `<circle cx="${13 + i * 7}" cy="${63 + 5.5 - (13 + i * 7) * 0.45}" r="1.25" fill="${highlight ? '#edffbf' : '#e4dcff'}"/>`)}
      </g>`;
    };
    const stream = (startX, sy, endX, ey, count, offset, col) =>
      seq(count, (i) => {
        const n = i - (count - 1) * 0.5;
        let p = `M${startX} ${sy + n * 4} C${startX + offset} ${sy + n * 5} ${endX - offset} ${ey + n * 4} ${endX} ${ey + n * 5}`;
        return `<path d="${p}" stroke="${col}" stroke-width="${i === 0 ? 1.35 : 0.9}" opacity="${0.44 + (i % 4) * 0.12}" fill="none"/>`;
      });
    return `<svg class="hero-diagram" viewBox="0 0 604 362" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="artGlow"><stop stop-color="#9178ff" stop-opacity=".48"/><stop offset="1" stop-color="#7c72ff" stop-opacity="0"/></radialGradient>
        <linearGradient id="hlGlass" x2="1" y2=".4"><stop stop-color="#f1ffc3"/><stop offset=".56" stop-color="#c9fd6b"/><stop offset="1" stop-color="#bfee65"/></linearGradient>
        <linearGradient id="violetGlass" x2="1" y2=".4"><stop stop-color="#9275fc" stop-opacity=".86"/><stop offset=".5" stop-color="#7460ed" stop-opacity=".68"/><stop offset="1" stop-color="#b3a0ff" stop-opacity=".9"/></linearGradient>
        <linearGradient id="shaft" x2="0" y2="1"><stop stop-color="#c7b9ff" stop-opacity=".02"/><stop offset="1" stop-color="#8c71ff" stop-opacity=".21"/></linearGradient>
      </defs>
      <ellipse cx="311" cy="187" rx="288" ry="220" fill="url(#artGlow)"/>
      <g fill="none" stroke="#a494fb" stroke-width=".85">
        <ellipse cx="309" cy="182" rx="266" ry="113" transform="rotate(-14 309 182)" stroke-dasharray="3 6" opacity=".43"/>
        <path d="M307 10V350M91 289L497 94M128 58L537 260" stroke-dasharray="4 5" opacity=".42"/>
        <path d="M108 197L307 105 506 197 307 289Z M108 233L307 141 506 233 307 325Z" opacity=".28" stroke-dasharray="5 8"/>
        <path d="M168 83V266M446 83V264" opacity=".4" stroke-dasharray="2 5"/>
      </g>
      <path d="M168 96L307 159 446 96V253L307 316 168 253Z" fill="url(#shaft)"/>
      ${stream(35, 226, 186, 126, 7, 81, ink)}
      ${stream(20, 251, 207, 199, 5, 102, lime)}
      ${stream(46, 275, 192, 254, 4, 74, ink)}
      ${stream(415, 127, 544, 59, 5, 68, lime)}
      ${stream(434, 180, 559, 100, 6, 66, ink)}
      ${stream(410, 247, 563, 154, 7, 75, ink)}
      ${tile(48, 216, '#e2d9ff')}${tile(22, 243, lime)}${tile(58, 269, '#a38df8')}
      ${panel(3, 246)}
      ${panel(2, 195)}
      ${panel(1, 144)}
      ${panel(0, 93)}
      ${seq(3, (i) => `<path d="M${307 + [-91, 0, 91][i]} ${[55, 25, 55][i]}v${[69, 90, 69][i]}" stroke="#e3d9ff" opacity=".8" stroke-dasharray="3 4"/>`)}
      ${face(307, 28, 11, 5, 11, lime, '#f0ffbb', '#95cb3d', '#75a83e')}
      ${face(398, 55, 8, 4, 9, '#e3dbff', '#dacfff', '#9680ee', '#5b43ba')}
      ${face(216, 55, 8, 4, 9, '#e3dbff', '#dacfff', '#9680ee', '#5b43ba')}
      ${face(492, 105, 8, 4, 9, lime, '#f0ffbb', '#95cb3d', '#75a83e')}
      <path d="M105 104h20l46 25M485 283h-30l-29-22" stroke="#beb5ff" opacity=".8"/>
      <circle cx="104" cy="104" r="2.6" fill="${lime}"/>
      <circle cx="485" cy="283" r="2.6" fill="#c6bbff"/>
      <g fill="#d1cafa" font-size="10" letter-spacing="1.1" font-family="Consolas,monospace">
        <text x="79" y="93">d = 512</text><text x="493" y="286">h = ?</text>
        <text x="548" y="62" fill="${lime}">Q</text><text x="566" y="102">K</text><text x="571" y="156">V</text>
      </g>
      ${star(139, 196, 10, lime)}${star(449, 56, 9)}${star(397, 299, 12, '#ded2ff')}${star(78, 169, 4)}
      ${plus(65, 305, 4, ink)}${plus(174, 46, 4, ink)}${plus(526, 234, 5, lime)}${plus(314, 338, 4, lime)}
    </svg>`;
  }
  const box = (
    x,
    y,
    w,
    h,
    top,
    left,
    right
  ) => `<g stroke-linejoin="round" transform="translate(${x} ${y})">
    <path d="M${-w} 0L0 ${w * 0.48} ${w} 0V${h}L0 ${h + w * 0.48} ${-w} ${h}Z" fill="${left}"/>
    <path d="M0 ${w * 0.48}L${w} 0v${h}L0 ${h + w * 0.48}Z" fill="${right}"/>
    <path d="M0 ${-w * 0.48}L${w} 0 0 ${w * 0.48} ${-w} 0Z" fill="${top}"/></g>`;
  function papers() {
    return `<g transform="translate(201 71) rotate(-12)" stroke-linejoin="round" stroke-width="1.65">
      ${seq(3, (i) => {
        const y = 20 - i * 13;
        return `<g transform="translate(0 ${y})"><path d="M-64 -3L19 -31 69 -2 66 5 -15 35 -64 5Z" fill="#5a44c5"/>
        <path d="M-64 -3L19 -31 68 -2 -16 28Z" fill="${['#9072ee', '#ae97ff', '#f6f2ff'][i]}"/></g>`;
      })}
      <path d="M-40 -4L-1 -17M-29 2L24 -16M-18 8L29 -8M-8 13L20 4" stroke="#7051d8" stroke-width="3"/>
      <g transform="translate(33 -12) rotate(7)">
      <path d="M20 20L48 49" stroke-width="12" stroke="#211a3d" stroke-linecap="round"/>
      <path d="M25 25L48 49" stroke-width="7" stroke="#b4fd78" stroke-linecap="round"/>
      <circle cy="4" r="31" fill="#6544d8"/><circle r="31" fill="#effbc5"/><circle r="24" fill="#9274f9"/>
      <path d="M-15 -4A15 15 0 0 1 0 -16" opacity=".9" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>
      <path d="M-12 10L2 3 13 7" stroke="#e2dcff" stroke-width="3" fill="none"/>
      </g>
    </g>${star(131, 32, 8, '#352657')}${star(278, 107, 5, '#39286f')}`;
  }
  function device() {
    return `<g stroke-width="1.65">
      <path d="M70 105L124 80H186M244 70L295 45H340M229 103L265 120H302" stroke="#2f938b" fill="none"/>
      ${[0, 1]
        .map((sign) =>
          seq(7, (i) => {
            const x = 204 + (sign ? 1 : -1) * (10 + i * 8),
              y = 112 - i * 3.85;
            return `<path d="M${x} ${y - 6}l${sign ? 8 : -8} 6v6l${sign ? 4 : -4} 2" stroke="#174245" stroke-width="3" fill="none"/>`;
          })
        )
        .join('')}
      ${box(204, 77, 65, 10, '#7bcebf', '#36a497', '#338783')}
      ${box(204, 64, 56, 14, '#f0fff0', '#4b9f9a', '#286779')}
      ${box(204, 55, 41, 6, '#78ebce', '#5fb4a8', '#288779')}
      ${seq(4, (i) => seq(4, (j) => `<circle cx="${204 + (i - j) * 8.4}" cy="${55 + (i + j - 3) * 4.1}" r="2.1" stroke-width="1" fill="#214d5c"/>`))}
      <path d="M189 30Q204 16 219 30M181 22Q204 1 227 22" fill="none" stroke-width="3" stroke-linecap="round"/>
      <circle cx="204" cy="35" r="3.5" fill="#283750"/>
      ${star(130, 48, 8, '#254653')}${star(283, 86, 10, '#254653')}
    </g>`;
  }
  function traffic() {
    return `<g stroke-width="1.7">
      ${box(208, 77, 77, 7, '#fff2ce', '#f3b269', '#e69756')}
      ${box(216, 31, 20, 45, '#ffedcd', '#ef7961', '#cc5b45')}
      ${box(249, 61, 20, 30, '#ffedcd', '#ef7961', '#c96754')}
      ${box(177, 57, 20, 33, '#f7f2ff', '#a892ff', '#7961ce')}
      ${box(209, 56, 20, 49, '#e3d9ff', '#9c7cf6', '#6d50c3')}
      <path d="M139 44l43-22m-16-4 16 4-6 14M255 30l29 14m-4-13 4 13-17 4" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      ${star(139, 107, 9, '#523836')}${star(296, 73, 7, '#523836')}
    </g>`;
  }
  function card(id) {
    if (id === 'attention') return hero().replace('class="hero-diagram"', 'class="card-diagram"');
    const art = { retrieval: papers, devices: device, traffic };
    return `<svg class="card-diagram" aria-hidden="true" viewBox="0 0 400 142" stroke="#25213d" fill="none">
      <path stroke="currentColor" stroke-dasharray="3 5" opacity=".4" d="M43 118L285 2M67 142L361 1M343 133L70 2M233 142L10 35"/>
      ${plus(82, 82, 4, 'currentColor')}${plus(318, 36, 4, 'currentColor')}${plus(103, 22, 3, 'currentColor')}
      ${art[id] ? art[id]() : papers()}
    </svg>`;
  }
  // Two reports fed by the same stack. The traces are deliberately illustrative.
  function second() {
    const violet = '#cabbff',
      lime = '#d6ff81';
    const paths = seq(11, (i) => {
      const y = 248 + i * 4;
      return `<path d="M-5 ${y + 40} Q55 ${y - 15} 133 ${y} T287 ${y - 13} S455 ${y - 26} 600 ${y - 125}" fill="none" stroke="#a595fe" stroke-width=".9" opacity="${0.19 + i * 0.02}"/>`;
    });
    const plate = (x, y, green, rot, letter) => {
      const edge = green ? '#efffd0' : '#ebe8ff',
        hi = green ? lime : violet;
      return `<g transform="translate(${x} ${y}) rotate(${rot})" stroke-linejoin="round" stroke-linecap="round">
       <rect x="-78" y="-71" width="154" height="133" rx="12" stroke="${hi}" fill="${green ? '#748e40' : '#5746bc'}" stroke-width="1.7"/>
       <rect x="-74" y="-76" width="154" height="133" rx="12" stroke="${edge}" fill="${green ? 'url(#limePaper)' : 'url(#purplePaper)'}" stroke-width="1.7"/>
       <g stroke="#2e2457" fill="none" stroke-width="2">
       <rect x="-59" y="-60" width="27" height="22" rx="6" fill="#2c254d"/>
       <text x="-45.5" y="-44" stroke="none" text-anchor="middle" font-family="Consolas,monospace" font-size="15" font-weight="bold" fill="${hi}">${letter}</text>
       <path d="M-21-55h53m-53 10h33" stroke-width="4" opacity=".58"/>
       <circle cx="60" cy="-50" r="4" stroke="none" fill="#2c254d"/>
       <g stroke-width="1" opacity=".3" stroke-dasharray="3 4"><path d="M-55-20H63M-55-1H63M-55 18H63M-33-24V37M0-24V37M32-24V37"/></g>
       <path d="M-56-23V38H65"/>
       ${
         green
           ? `<path d="M-44 17L-15-5 5 9 28-8 54-19" stroke-width="3"/>
       ${[
         [-44, 17],
         [-15, -5],
         [5, 9],
         [28, -8],
         [54, -19],
       ]
         .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="4.5" fill="#fffde5"/>`)
         .join('')}`
           : seq(
               5,
               (i) =>
                 `<path d="M${-45 + i * 21} 37v${-[21, 40, 28, 57, 46][i]}h12v${[21, 40, 28, 57, 46][i]}Z" fill="${i === 3 ? '#defc81' : '#7355dd'}"/>`
             )
       }
       </g>
     </g>`;
    };
    return `<svg class="hero-diagram" viewBox="0 0 600 360" fill="none" aria-hidden="true">
   <defs><radialGradient id="secondGlow"><stop stop-color="#7451e2" stop-opacity=".58"/><stop offset="1" stop-color="#3e3372" stop-opacity="0"/></radialGradient>
   <linearGradient id="purplePaper" x2=".8" y2="1"><stop stop-color="#fbfaff"/><stop offset=".48" stop-color="#d8ceff"/><stop offset="1" stop-color="#9d83ff"/></linearGradient>
   <linearGradient id="limePaper" x2=".8" y2="1"><stop stop-color="#fbffcf"/><stop offset=".46" stop-color="#dafd8d"/><stop offset="1" stop-color="#b1ea4d"/></linearGradient></defs>
   <ellipse cx="315" cy="193" rx="291" ry="203" fill="url(#secondGlow)"/>
   ${paths}
   <g stroke="${violet}" stroke-width="1" opacity=".5" stroke-dasharray="3 6">
    <ellipse cx="300" cy="152" rx="253" ry="90" transform="rotate(14 300 152)"/>
    <ellipse cx="300" cy="187" rx="245" ry="86" transform="rotate(-20 300 187)"/>
    <path d="M300 28V336M66 176l234 135 233-136"/>
   </g>
   <g stroke="#c4b4ff" stroke-linejoin="round" stroke-width="1.45">
    ${box(300, 272, 102, 12, '#6657ce', '#504798', '#352876')}
    ${box(300, 259, 102, 10, '#c4b5ff', '#8972ee', '#6543ca')}
    ${box(300, 246, 102, 10, 'url(#purplePaper)', '#b9a1ff', '#7952f1')}
    ${seq(6, (i) => `<circle fill="#dcff88" stroke="none" cx="${319 + i * 7}" cy="${292 - i * 3.36}" r="1.4"/>`)}
    ${box(300, 242, 75, 4, '#624fc3', '#8273df', '#5749c4')}
   </g>
   <g stroke-linejoin="round" stroke-linecap="round">
     <path d="M300 247V214Q300 198 270 189L184 157M300 214Q300 198 330 189L416 157" stroke="#332578" stroke-width="16"/>
     <path d="M300 247V214Q300 198 270 189L184 157" stroke="#f0ebff" stroke-width="8"/>
     <path d="M300 234V214Q300 198 330 189L416 157" stroke="${lime}" stroke-width="8"/>
     <circle cx="300" cy="240" r="12" fill="#40377e" stroke="#fff" stroke-width="3"/><circle cx="300" cy="240" r="5" fill="${lime}"/>
     <path d="M260 106q40-37 80 0m-9-22 10 23-23-1" stroke="${lime}" stroke-width="3"/>
   </g>
   ${plate(166, 113, false, -11, 'A')}${plate(434, 113, true, 11, 'B')}
   ${star(50, 90, 8, lime)}${star(543, 189, 10, lime)}${star(290, 43, 7)}${star(158, 255, 10)}${star(444, 278, 7, '#cab9ff')}
   <g stroke="#ede9ff">${box(96, 206, 12, 11, '#e1d9ff', '#a58aff', '#7452ca')}${box(488, 230, 12, 11, lime, '#b0d957', '#82a438')}</g>
   </svg>`;
  }
  window.art = { card, hero, second };
})();
