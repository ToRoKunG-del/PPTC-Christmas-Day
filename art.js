const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
export const colors = [
  "#ff5059",
  "#40a5ff",
  "#31dc9b",
  "#ffcf39",
  "#b994ff",
  "#ff9141",
  "#ff82cb",
  "#e1f7ff",
];
const star = (x, y, k) =>
  '<path transform="translate(' +
  x +
  " " +
  y +
  ") scale(" +
  k +
  ')" fill="#fff7cc" d="M0-16Q1-1 11 0Q1 1 0 16Q-1 1-11 0Q-1-1 0-16"/>';
function pine(x, y, s, c) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${c}" d="M-6 0v-30h-52l28-39h-16l27-38h-13L0-170l32 63H20l26 38H30l28 39H6V0Z"/><path fill="#c9ebff" d="M0-170l30 61-16-6-9-8-17 10-17 1Zm-22 70 11-5-12 22 23-6 29 8 14 11-32-4-22 8-33-4Zm-12 48 13-6-9 16 21-7 12 5 29-7 22 20-26-6-15 5-18-7-33 9-17-1Z"/></g>`;
}
function house(x, y, s, c) {
  return `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${c}" d="M-50 0v-63L0-105l49 42H93V0Z"/><path fill="#163968" d="M0-103h51l52 46H46ZM49-56h44V0H49Z"/><path stroke="#e6f8ff" stroke-linejoin="round" stroke-linecap="round" stroke-width="12" fill="none" d="M-57-56 0-108H53l50 47H52L0-108"/><g fill="#ffdb7d"><circle cy="-68" r="9"/><path d="M-37-39h20v24h-20zm53 0h20v24H16zm50 0h14v24H66Z"/></g><path fill="#122b53" d="M-10 0v-34a10 10 0 0 1 20 0V0Z"/><path stroke="#bd613c" stroke-width="3" d="M-27-39v24M26-39v24M-37-27h73"/></g>`;
}
export function landscape() {
  return `<svg class="land" viewBox="0 0 1600 950" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#061837"/><stop offset=".52" stop-color="#155090"/><stop offset=".8" stop-color="#4cb9c9"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="#ffedab" stop-opacity=".64"/><stop offset="1" stop-color="#63d6ff" stop-opacity="0"/></radialGradient>
 <linearGradient id="drift" x2="0" y2="1"><stop stop-color="#b5e6ff"/><stop offset="1" stop-color="#5a92da"/></linearGradient>
 </defs><path fill="url(#sky)" d="M0 0H1600V950H0z"/>
 <circle cx="1253" cy="249" r="370" fill="url(#glow)"/><circle cx="1253" cy="249" r="129" fill="#fff5ce"/>
 ${many(165, (i) => '<circle fill="#fff" opacity="' + (0.25 + (i % 6) * 0.13) + '" cx="' + ((i * 859) % 1600) + '" cy="' + ((i * i * 17) % 656) + '" r="' + (1 + (i % 4) * 0.42) + '"/>')}
 ${many(19, (i) => star(35 + ((i * 273) % 1550), 66 + ((i * i * 39) % 432), 0.28 + 0.15 * (i % 5)))}
 <path fill="#367ab1" d="M0 592 200 412 367 593 575 490 640 520 800 370 850 441 887 412 1122 632 1420 335 1600 530V840H0"/>
 <path fill="#9dd9e4" d="M670 492 800 370 850 441 887 412 963 484 880 449 848 472 797 405 795 453 760 440ZM1297 461 1420 335 1558 480 1442 410 1422 445 1392 397Z"/>
 <path fill="#256396" d="M0 530 160 449 320 584 550 500 934 696 1120 535 1290 582 1530 408 1600 467V801H0Z"/>
 ${many(47, (i) => pine(i * 36, 749 + Math.sin(i * 0.28) * 47, 0.42 + (i % 5) * 0.15, "#1e5782"))}
 <path fill="#a2d1ef" d="M0 698Q231 652 510 729T1190 702T1600 702V950H0Z"/>
 ${many(10, (i) => house(60 + i * 175, 741 + Math.sin((i - 2) * 0.63) * 45, 0.82 + (i % 3) * 0.2, ["#9f4648", "#3f6786", "#a86653"][i % 3]))}
 <path fill="#e1f7ff" d="M0 709Q300 673 677 771T1600 679V950H0Z"/>
 ${[0, 100, 417, 570, 785, 1330, 1480, 1580].map((x, i) => pine(x, 805 - (i % 3) * 30, [2.4, 1.65, 1, 1.35, 0.7, 1.23, 1.7, 2.58][i], "#0b4264")).join("")}
 <path fill="url(#drift)" d="M0 735Q310 728 715 813T1600 716V950H0Z"/>
 <path fill="#4985c5" d="M0 899Q400 776 820 870T1600 829V950H0Z"/>
 ${[0, 90, 1474, 1570, 1640].map((x, i) => pine(x, 995, 1.6 + (i % 2) * 0.7, "#0a3156")).join("")}
 </svg><div class="snow">${many(50, (i) => '<i style="left:' + ((i * 37) % 100) + "%;--t:" + (7 + (i % 9)) + "s;animation-delay:-" + i * 1.6 + "s;width:" + (2 + (i % 5)) + 'px"></i>')}</div>`;
}
function parcel(x, y, s, c, r) {
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" stroke="#46253d" stroke-width="4"><rect x="-38" width="76" height="65" rx="6" fill="${c}"/><rect x="-43" y="-3" width="86" height="19" rx="5" fill="${c}"/><path fill="#ffe374" d="M-8-2H8v67H-8zM0-2Q-44-9-24-23-12-34 0-2 15-42 27-21 35-8 0-2Z"/></g>`;
}
export function deer(i = 0, racing = false) {
  const color = colors[i];
  const stride = (x,y,angle,far) => `<g transform="translate(${x} ${y})" fill="${far?"#95422a":"#df7b36"}">
    <g class="haunch ${angle>0?"hind":"fore"} ${far?"far":""}">
    <path d="M-21 4Q-21-19 2-15Q26-15 19 18L11 50Q0 65-13 47Z"/>
    <g transform="translate(0 44)"><g class="ankle">
      <path d="M-12-2Q0-14 12 0L10 53H-10Z"/>
      <path fill="#402336" d="M-11 37H11L22 55Q24 64 12 64H-13Z"/>
    </g></g></g></g>`;
  const leg = racing ? stride : (x, y, deg, back) =>
    `<g transform="translate(${x} ${y}) rotate(${deg})"><g class="leg ${back ? "other" : ""}"><path d="M-18-7q-9 24 5 46l-10 37q-2 16 19 10l20-40q6-8 5-42" fill="${back ? "#91402c" : "#d36c30"}"/><path fill="#46253d" d="M-19 62q17-5 25 10L0 86q-3 9-21 5L-26 81Z"/></g></g>`;
  return `<svg class="deer" viewBox="0 0 700 420" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <g stroke-linecap="round" stroke-linejoin="round" transform="rotate(${racing?0:-8} 350 256)">
 <g class="reins" fill="none" stroke="#ffe390" stroke-width="7"><path d="M208 251Q337 337 492 202M231 264Q380 350 498 209"/></g>
 <g class="sled" stroke="#42223c" stroke-width="6">
 ${parcel(82, 214, 1, "#29ceb0", -17)}${parcel(177, 179, 1.17, "#fc4b46", 10)}${parcel(132, 239, 1.23, "#4091ed", -8)}
 <path fill="none" stroke="#ffd259" stroke-width="13" d="M97 329l-27 44m150-44-21 44M32 375h198q50 0 54-40"/>
 <path fill="${color}" d="M27 241q65 9 94 39h69q13 0 30-26 33-52 63-23 17 18-5 35-21 11-30-7 6 80-47 85H97q-45-2-48-52-1-24-22-51Z"/>
 <path fill="#821e36" stroke="none" opacity=".55" d="M60 295q38 31 114 27 45 0 67-19-10 35-45 35H94q-28-5-34-43Z"/>
 <path fill="none" stroke="#ffdb60" stroke-width="12" d="M25 239q52 1 96 41h72q16 0 37-37 29-44 49-11"/>
 ${star(152, 310, 1.18)}</g>
 <g class="runner" stroke="#472537" stroke-width="6">
 ${leg(386, 272, 59, true)}${leg(481, 265, -63, true)}
 <path fill="#ffd8a1" d="M360 238q-39-35-45-11 1 51 55 46Z"/>
 <path d="M354 252q14-51 97-38l32-57 71 47q-31 94-58 101-92 21-130-4-22-16-12-49Z" fill="#df7b36"/>
 <path fill="#ffdaa3" stroke="none" d="M471 257q31-20 26-53l43 11q-22 90-66 90l-70-2q51-9 67-46Z"/>
 <g fill="#ffe3b2" stroke="none"><circle cx="379" cy="241" r="7"/><circle cx="404" cy="235" r="5"/><circle cx="397" cy="253" r="6"/></g>
 ${leg(390, 277, 36, false)}${leg(470, 274, -30, false)}
 <path fill="${color}" d="M482 211q-85-64-163-38l21 14-16 24q65-21 126 22Z"/>
 <path d="M493 210q-63-51-138-21l-13 23 42-6-10 22q41-21 100 8" fill="${color}"/>
 <path fill="${color}" d="M477 185q35 26 79 24l-6 31q-52 16-91-24Z"/>
 <circle cx="525" cy="245" r="17" fill="#ffca2a"/><path stroke-width="4" d="M524 251v9"/><circle cx="525" cy="250" r="3"/>
 <g class="head">
 <g fill="none">${["#452338", "#ffc373"].map((c, j) => `<path stroke="${c}" stroke-width="${j ? 16 : 27}" d="M515 127Q419 75 457 13M451 68l-35-24m65 51 7-45M561 112Q603 71 576 21M585 67l34-32m-47 50-24-26"/>`).join("")}</g>
 <path fill="#e58b41" d="M505 132q-88-67-90-29-1 61 77 67ZM569 115q45-46 70-27 14 25-49 55Z"/>
 <path fill="#fe9d88" stroke="none" d="M479 142q-35-35-49-32 9 34 49 32Z"/>
 <path fill="#e88c41" d="M478 152q14-62 80-58 47 0 64 58 46-5 43 30-6 37-75 44-62 6-91-17-34-24-21-57Z"/>
 <path fill="#ffe2af" stroke="none" d="M494 195q34 14 63-7 35-33 66-33 57 7 22 47-64 35-125 13Z"/>
 <path d="M491 128q0-30 30-42l-3 14q17-22 46-14l-14 13" fill="#f5a64c"/>
 <ellipse cx="555" cy="150" rx="22" ry="29" fill="white"/><ellipse cx="562" cy="151" rx="13" ry="21" fill="#351e34" stroke="none"/>
 <circle cx="566" cy="142" r="6" fill="white" stroke="none"/><path d="M529 115q13-11 26-7" fill="none"/>
 <ellipse cx="523" cy="178" rx="16" ry="9" fill="#fe8872" stroke="none"/>
 <path d="M575 188q20 7 41-4-17 39-41 4Z" fill="#ff7079" stroke-width="4"/>
 <ellipse cx="641" cy="158" rx="32" ry="25" fill="#e72d3f"/>
 <ellipse cx="640" cy="151" rx="24" ry="16" fill="#ff534d" stroke="none"/><ellipse cx="635" cy="145" rx="11" ry="6" fill="white" stroke="none"/>
 </g></g></g></svg>`;
}
