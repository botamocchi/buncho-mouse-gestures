// ジェスチャーの一覧。ここを書き換えると、動きと「ジェスチャー一覧」の両方が変わる。
// L=左 R=右 U=上 D=下（例: DR は、下に動かしてから右）
const GESTURES = {
  L: { action: 'back', label: '戻る' },
  R: { action: 'forward', label: '進む' },
  U: { scroll: 'up', label: '上へスクロール' },
  D: { scroll: 'down', label: '下へスクロール' },
  DU: { scroll: 'top', label: 'ページのいちばん上へ' },
  UD: { scroll: 'bottom', label: 'ページのいちばん下へ' },
  UL: { action: 'prevTab', label: '左のタブへ' },
  UR: { action: 'nextTab', label: '右のタブへ' },
  RU: { action: 'newTab', label: '新しいタブ' },
  DR: { action: 'close', label: 'タブを閉じる' },
  LU: { action: 'reopen', label: '閉じたタブを開き直す' },
  RD: { action: 'reload', label: '再読み込み' },
  LR: { action: 'showList', label: 'この一覧を出す' },
};

const toArrows = (path) => path.replace(/[LRUD]/g, (d) => ({ L: '←', R: '→', U: '↑', D: '↓' })[d]);

function fillList(tbody) {
  for (const [path, { label }] of Object.entries(GESTURES)) {
    const row = tbody.insertRow();
    const move = document.createElement('th');
    move.scope = 'row';
    move.textContent = toArrows(path);
    row.append(move);
    row.insertCell().textContent = label;
  }
}
