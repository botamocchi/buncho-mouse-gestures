// gesture.js から届いた操作の名前だけを受け取り、そのタブに対して実行する。
async function switchTab(tab, step) {
  const tabs = await chrome.tabs.query({ windowId: tab.windowId });
  const next = tabs[(tab.index + step + tabs.length) % tabs.length]; // 端まで来たら反対側へ
  await chrome.tabs.update(next.id, { active: true });
}

const ACTIONS = {
  back: (tab) => chrome.tabs.goBack(tab.id),
  forward: (tab) => chrome.tabs.goForward(tab.id),
  close: (tab) => chrome.tabs.remove(tab.id),
  reload: (tab) => chrome.tabs.reload(tab.id),
  newTab: (tab) => chrome.tabs.create({ windowId: tab.windowId }),
  reopen: () => chrome.sessions.restore(),
  prevTab: (tab) => switchTab(tab, -1),
  nextTab: (tab) => switchTab(tab, 1),
  // 埋め込み枠の中で動かしても、ページ全体の中央に出す
  showList: (tab) => chrome.tabs.sendMessage(tab.id, { show: 'list' }, { frameId: 0 }),
};

chrome.runtime.onMessage.addListener((message, sender) => {
  const action = Object.hasOwn(ACTIONS, message?.action) && ACTIONS[message.action];
  if (!action || !sender.tab) return;
  action(sender.tab).catch(() => {}); // 戻る先や、開き直すタブがないときは何もしない
});
