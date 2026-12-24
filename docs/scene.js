// The scene is entirely local so it can appear while the race server wakes.
(() => {
  const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const el = (id) => document.getElementById(id);
  const tree = (x, y, s, shade = 0) =>
    `<use href="#pine" transform="translate(${x} ${y}) scale(${s})" color="${["#216282", "#124369", "#0a3157"][shade]}"/>`;
  const house = (x, y, s, tint) =>
    `<use href="#hut" transform="translate(${x} ${y}) scale(${s})" color="${tint}"/>`;
  el("hills").innerHTML =
    `<svg width="100%" height="100%" viewBox="0 0 1600 700" preserveAspectRatio="none">
  <defs>
    <linearGradient id="bank" x2="0" y2="1"><stop stop-color="#e5f9ff"/><stop offset=".5" stop-color="#9acbfa"/><stop offset="1" stop-color="#6eacf0"/></linearGradient>
    <g id="pine">
      <path d="M-6 0v-28h-52l29-46h-16l26-38h-14L0-183l33 71H20l25 38H29l29 46H6V0" fill="currentColor"/>
      <path d="M0-183l33 71-18-10-7-8-24 13-17 5Zm-18 77-27 32 33-9 15-12 23 14 19 7-22-29-7 4-13-7-13 8Zm-13 40-27 38 26-6 16-9 13-1 11-10 17 13 33 13-25-37-3 3-20-7-9 6-9-4-17 8Z" fill="#daefff"/>
      <path d="M0-183l-8 50-25 21Zm-19 77-26 32 25-14ZM-31-66l-27 38 26-14Z" fill="#a3d6f9"/>
    </g>
    <g id="hut">
      <path d="M45-78v-30h14v35" fill="#8c4852"/><path fill="currentColor" d="M-50 0v-58l49-43 52 43V0Z"/>
      <path d="M51-56h50V0H51zM1-100h55l44 44H51" fill="#234679"/>
      <path stroke="#e3f6ff" fill="none" stroke-width="12" stroke-linejoin="round" stroke-linecap="round" d="M-56-55 0-102H55l53 48H48L0-102"/>
      <path d="M-12 0v-30a12 12 0 0 1 24 0V0" fill="#162f57"/>
      <g fill="#ffe393"><circle cy="-61" r="9"/><path d="M-42-38h22v26h-22zm62 0h22v26H20zm47 0h18v26H67Z"/></g>
      <path stroke="#c77346" stroke-width="3" d="M-31-38v26M31-38v26M-42-25h22m40 0h22"/>
    </g>
  </defs>
  <path fill="#4f99c4" d="M0 220 206 48 421 260 594 127 807 302 1045 166 1120 216 1335 68 1600 285V600H0"/>
  <path fill="#a4e0f2" d="M66 165 206 48 332 173 245 124 230 143 192 101 177 148 138 132ZM1200 161 1335 68 1456 167 1377 130 1369 153 1321 111 1250 165 1258 138ZM487 209 594 127 682 199 607 162 600 187 570 166Z"/>
  <path fill="#306ca0" d="M0 120 243 322 379 205 542 364 840 233 975 335 1142 224 1296 318 1600 96V600H0"/>
  ${many(56, (i) => tree(i * 30, 416 + 35 * Math.sin(i * 0.33), 0.39 + ((i * 17) % 10) * 0.049))}
  <path fill="#b7def7" d="M0 350Q270 402 525 391T998 405T1600 351V700H0Z"/>
  ${many(13, (i) => house(i * 137 - 24, 402 + 36 * Math.sin(i * 0.65), 0.69 + (i % 3) * 0.12, ["#ab535c", "#457096", "#c87d54"][i % 3]))}
  <path fill="url(#bank)" d="M0 392Q330 506 760 442T1600 431V700H0Z"/>
  ${[30, 163, 309, 472, 554, 1014, 1190, 1311, 1460, 1560].map((x, i) => tree(x, 471 + Math.sin(i) * 18, [1.4, 0.84, 1.12, 0.75, 1, 0.95, 0.7, 1.05, 0.82, 1.42][i], 1)).join("")}
  <path fill="#c5ebff" d="M0 537Q350 415 850 521T1600 440V700H0Z"/>
  <path fill="url(#bank)" d="M0 462Q442 651 915 552T1600 493V700H0Z"/>
  ${tree(78, 577, 2.36, 2)}${tree(222, 592, 1.45, 2)}${tree(1510, 610, 2.65, 2)}${tree(1347, 596, 1.49, 2)}
  <path fill="#f1fcff" d="M0 521Q304 595 787 627T1600 532V700H0Z"/>
  <path fill="url(#bank)" d="M0 549Q351 611 716 643T1600 549V700H0Z"/>
  ${tree(-24, 755, 2.04, 2)}${tree(1612, 801, 2.44, 2)}
  </svg>`;
  el("stars").innerHTML = many(
    108,
    (i) =>
      `<i style="left:${(i * 71.57) % 100}%;top:${(i * 53.3) % 98}%;--k:${(i % 5) + 1}px;animation-delay:-${i * 0.44}s"></i>`,
  );
  el("snow").innerHTML = many(
    45,
    (i) =>
      `<i style="left:${(i * 39.7) % 100}%;width:${2 + (i % 5)}px;animation-duration:${7 + (i % 11)}s;animation-delay:-${i * 2.3}s"></i>`,
  );
  const colors = ["#ffd671", "#ff695e", "#71f6c8", "#ffdd85", "#92e7ff"];
  const strand = `<svg viewBox="0 0 600 120" width="100%" fill="none" overflow="visible">
    <path d="M-20 7Q260 156 600-34" stroke="#041b35" stroke-width="5"/>
    ${many(14, (i) => {
      const t = (i + 0.6) / 14;
      const x = -20 + 560 * t + 60 * t * t,
        y = 7 + 298 * t - 339 * t * t;
      return `<g transform="translate(${x} ${y}) rotate(${21 - i * 3.6})">
        <path d="M-4 0h8v13h-8z" fill="#183549"/>
        <ellipse cy="21" rx="6.8" ry="10.5" fill="${colors[i % 5]}" style="filter:drop-shadow(0 0 8px ${colors[i % 5]});animation-delay:-${i * 0.7}s"/>
        <path d="M-3 19v3" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>`;
    })}
  </svg>`;
  el("garland").innerHTML = strand + strand;
})();
