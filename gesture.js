(() => {
  const TRAIL_COLOR = '#e5484d'; // 軌跡の色
  const TRAIL_WIDTH = 4; // 軌跡の太さ（px）
  const STEP = 30; // この距離（px）動いたら、1つの向きとして数える
  const DOUBLE_CLICK_MS = 500;
  // Mac は右ボタンを押した瞬間にメニューが出るので、1回目は止めて、右ダブルクリックで出す
  const IS_MAC = navigator.platform.startsWith('Mac');

  let track = null; // 右ボタンを押している間だけ入る
  let lastClick = null; // 動かさずに離した、直前の右クリック
  let blockMenu = false;
  let hint = null;
  let trail = null;
  let listPanel = null;

  function showHint(text) {
    if (!text) {
      hint?.remove();
      hint = null;
      return;
    }
    if (!hint) {
      hint = document.createElement('div');
      hint.style.cssText =
        'all:initial;position:fixed;left:50%;bottom:48px;transform:translateX(-50%);z-index:2147483647;' +
        'padding:10px 18px;border-radius:8px;background:#222;color:#fff;font:16px/1.4 sans-serif;pointer-events:none';
      document.documentElement.append(hint);
    }
    hint.textContent = text;
  }

  // どんな色のページでも見えるように、白いふちを付けた線を描く
  function drawTrail(x, y) {
    track.points.push(`${x},${y}`);
    if (!trail) {
      const ns = 'http://www.w3.org/2000/svg';
      trail = document.createElementNS(ns, 'svg');
      trail.style.cssText =
        'all:initial;position:fixed;inset:0;width:100%;height:100%;z-index:2147483646;pointer-events:none';
      for (const [color, width] of [['#fff', TRAIL_WIDTH + 3], [TRAIL_COLOR, TRAIL_WIDTH]]) {
        const line = document.createElementNS(ns, 'polyline');
        line.style.cssText =
          `fill:none;stroke:${color};stroke-width:${width}px;stroke-linecap:round;stroke-linejoin:round`;
        trail.append(line);
      }
      document.documentElement.append(trail);
    }
    for (const line of trail.children) line.setAttribute('points', track.points.join(' '));
  }

  // ジェスチャーを始めた場所を含む、縦に動かせる部分を探す
  function findScroller(node) {
    for (let el = node; el instanceof Element; el = el.parentElement ?? el.getRootNode().host) {
      if (
        el !== document.body &&
        el !== document.documentElement &&
        el.scrollHeight > el.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(el).overflowY)
      ) return el;
    }
    return document.scrollingElement ?? document.documentElement;
  }

  function scroll(to, node) {
    const el = findScroller(node);
    const top = {
      up: el.scrollTop - el.clientHeight * 0.9,
      down: el.scrollTop + el.clientHeight * 0.9,
      top: 0,
      bottom: el.scrollHeight,
    }[to];
    el.scrollTo({ top, behavior: 'smooth' });
  }

  function closeList() {
    listPanel?.remove();
    listPanel = null;
  }

  function toggleList() {
    if (listPanel) return closeList();
    listPanel = document.createElement('div');
    listPanel.style.cssText =
      'all:initial;position:fixed;inset:0;z-index:2147483645;color-scheme:light dark;background:rgba(0,0,0,.4)';
    // ページの見た目の指定と混ざらないように、切り離した場所に作る
    const root = listPanel.attachShadow({ mode: 'closed' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      section { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
        box-sizing: border-box; width: 320px; max-width: 92vw; max-height: 92vh; overflow: auto; padding: 20px;
        border-radius: 8px; background: light-dark(#fff, #222); color: light-dark(#222, #eee); font: 14px/1.5 sans-serif; }
      h1 { margin: 0 0 10px; font-size: 16px; }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 6px 0; border-top: 1px solid #8884; text-align: left; font-weight: normal; }
      th { width: 64px; font-size: 18px; line-height: 1.2; color: light-dark(#c22f35, #ff8b8f); }
      p { margin: 10px 0 0; font-size: 12px; opacity: .75; }
    `);
    root.adoptedStyleSheets = [sheet];
    const section = document.createElement('section');
    const title = document.createElement('h1');
    title.textContent = 'ジェスチャー一覧';
    const table = document.createElement('table');
    fillList(table.createTBody());
    const note = document.createElement('p');
    note.textContent = 'クリックか esc で閉じます。';
    section.append(title, table, note);
    root.append(section);
    listPanel.addEventListener('click', (e) => {
      e.stopPropagation();
      closeList();
    });
    document.documentElement.append(listPanel);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.show === 'list') toggleList();
  });

  addEventListener('keydown', (e) => {
    if (!listPanel || e.key !== 'Escape') return;
    e.stopImmediatePropagation();
    closeList();
  }, true);

  function reset() {
    track = null;
    showHint('');
    trail?.remove();
    trail = null;
  }

  addEventListener('mousedown', (e) => {
    if (!e.isTrusted) return;
    reset();
    blockMenu = false;
    if (e.button !== 2) return;
    const isDouble =
      lastClick &&
      e.timeStamp - lastClick.time < DOUBLE_CLICK_MS &&
      Math.hypot(e.screenX - lastClick.x, e.screenY - lastClick.y) < 10;
    lastClick = null;
    if (IS_MAC && isDouble) return; // 右ダブルクリックは、ふつうのメニューを出す
    blockMenu = IS_MAC;
    track = {
      x: e.screenX,
      y: e.screenY,
      path: '',
      node: e.composedPath()[0],
      points: [`${e.clientX},${e.clientY}`],
    };
  }, true);

  addEventListener('mousemove', (e) => {
    if (!track || !e.isTrusted) return;
    if (!(e.buttons & 2)) return reset();
    const dx = e.screenX - track.x;
    const dy = e.screenY - track.y;
    if (trail || Math.hypot(dx, dy) > 5) drawTrail(e.clientX, e.clientY);
    if (Math.hypot(dx, dy) < STEP) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : (dy < 0 ? 'U' : 'D');
    if (!track.path.endsWith(dir)) track.path += dir;
    track.x = e.screenX;
    track.y = e.screenY;
    blockMenu = true;
    const gesture = GESTURES[track.path];
    showHint(gesture && `${toArrows(track.path)} ${gesture.label}`);
  }, true);

  addEventListener('mouseup', (e) => {
    if (e.button !== 2 || !track || !e.isTrusted) return;
    const { path, node } = track;
    reset();
    if (!path) {
      lastClick = { x: e.screenX, y: e.screenY, time: e.timeStamp };
      return;
    }
    const gesture = GESTURES[path];
    if (!gesture) return;
    if (gesture.scroll) return scroll(gesture.scroll, node);
    try {
      chrome.runtime.sendMessage({ action: gesture.action });
    } catch {
      // 拡張機能を更新した直後の古いページ。読み込み直せば動く
    }
  }, true);

  addEventListener('contextmenu', (e) => {
    if (!blockMenu || e.button !== 2) return; // control＋クリックのメニューはそのまま
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  addEventListener('blur', reset);
})();
