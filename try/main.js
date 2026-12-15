(() => {
'use strict';

// ================= Tauri ブリッジ =================
// Tauri 上では Rust コマンド、ブラウザ検証時は localStorage にフォールバック
const TAURI = window.__TAURI__ || null;
// Web 体験版(web-demo/demo.js)が本体の読み込み前に立てるフラグ。無いとき(アプリ版)は何も変えない
const DEMO = window.BW_DEMO || null;
// このウィンドウ(Tauri)。ウィンドウ宛てのイベント(menu / close-requested)はここで聞く
const winApi = TAURI ? (TAURI.webviewWindow?.getCurrentWebviewWindow?.() ?? null) : null;
const persist = TAURI ? {
  load: () => TAURI.core.invoke('load_state'),
  save: (data) => TAURI.core.invoke('save_state', { data }),
} : {
  load: async () => localStorage.getItem('birdwriter-data'),
  save: async (data) => { localStorage.setItem('birdwriter-data', data); },
};

// バックアップ世代の一覧/読み出し(ブラウザ検証時は localStorage の1世代のみ)
const backupApi = TAURI ? {
  list: () => TAURI.core.invoke('list_backups'),
  read: (name) => TAURI.core.invoke('read_backup', { name }),
} : {
  list: async () => {
    const s = localStorage.getItem('birdwriter-data-backup');
    return s ? [{ name: 'birdwriter-data-backup', ts: 0, size: s.length }] : [];
  },
  read: async (name) => {
    const v = localStorage.getItem(name);
    if (v == null) throw new Error('backup not found');
    return v;
  },
};

// ⌘ / Ctrl の表記分け(ショートカット一覧の表示用)
const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent);
const MODK = IS_MAC ? '⌘' : 'Ctrl+';

// ================= 言語 =================
const STR = {
  ja: {
    fit: '全体', fitT: 'すべてのボックスを表示',
    setT: '設定', addBoardT: 'ボードを追加',
    zoomInT: '拡大', zoomOutT: '縮小',
    total: n => `このボード <b>${n}</b> 字`, chars: ' 字',
    vert: '縦', vtT: '縦書き / 横書き',
    connect: '接続', connectT: '別のボックスと接続',
    link: 'リンク', linkT: '他のボードへリンク',
    focus: '集中', focusT: '全画面で集中執筆',
    del: '削除', delT: '削除（2回押しで確定）',
    selCount: n => `${n}個選択`,
    merge: '結合', mergeT: '選択したテキストボックスを1つに結合（読み順・空行区切り）',
    merged: n => `${n}個のボックスを結合しました`,
    arrange: '整列', arrangeT: '読み順に整列（横書き=縦一列 / 縦書き=横一行）',
    arranged: n => `${n}個のボックスを整列しました`,
    copied: n => `${n}個のボックスをコピーしました`,
    cutDone: n => `${n}個のボックスを切り取りました`,
    kbCopy: 'ボックスのコピー / 切り取り / 貼り付け（選択中）',
    splitHere: 'ここで分割', menuCut: '切り取り', menuCopy: 'コピー',
    focusHere: '集中モードで開く', openLibrary: 'ライブラリを開く', libraryT: 'ライブラリへ', kbLibrary: 'ライブラリ（ホーム）を開く',
    mergeNext: '次と結合', mergeNextT: '読み順で次の箱と結合（空行で区切ってつなげる）', mergeNextNone: '読み順で次の箱がありません',
    kbCtxKey: '右クリック', kbCtx: '箱: ツールバーを手元に出す / 接続の線: 削除 / 編集中: ここで分割・集中モードで開く',
    connRemove: '接続を削除',
    splitCaretNone: 'カーソル位置の前後にテキストがないため分割できません',
    kbSplitCaret: 'カーソル位置で分割（テキスト編集中）',
    toVert: '縦書きへ', toHorz: '横書きへ',
    vtAllVert: '縦', vtAllVertT: '選択したテキストボックスをすべて縦書きに',
    vtAllHorz: '横', vtAllHorzT: '選択したテキストボックスをすべて横書きに',
    vtAllDone: (n, v) => `${n}個のボックスを${v ? '縦書き' : '横書き'}にしました（重なりは「整列」で整えられます）`,
    boardVert: 'このボードをすべて縦書き', boardHorz: 'このボードをすべて横書き',
    boardVtDone: (n, v) => `${n}個のボックスを${v ? '縦書き' : '横書き'}にしました`,
    boardVtNone: v => `このボードはすでにすべて${v ? '縦書き' : '横書き'}です`,
    close: '✕ 閉じる', closeT: 'キャンバスに戻る（Esc）',
    insertImage: '画像を挿入…',
    imgErr: '画像を読み込めませんでした',
    imgAdded: n => `画像を${n}枚追加しました`,
    gridShow: '格子を表示',
    headShow: '縮小しても先頭を表示',
    themeLabel: 'テーマ', themeLight: 'ライト', themeDark: 'ダーク', themeSystem: 'システム連動',
    langLabel: '言語 / Language',
    noTarget: 'リンク先がありません（＋でボード追加）',
    unlink: 'リンクを解除',
    linkedTo: n => `「${n}」へのリンクを設定しました`,
    connected: '接続しました（線をダブルクリックでジャンプ / 右クリックで削除）',
    connCancel: '接続をキャンセルしました', connDel: '接続を削除しました',
    pickTarget: '接続先のボックスをクリック（Esc でキャンセル）',
    delAgain: 'もう一度押すと削除します',
    boardN: n => `ボード ${n}`,
    notFound: 'リンク先のボードが見つかりません',
    notFoundBox: 'リンク先のボックスが見つかりません（ボードへ移動します）',
    welcome: 'ダブルクリックで新規ボックス / ピンチ or ⌘+スクロールでズーム',
    saveErr: '保存に失敗しました — データの場所を確認してください',
    saveWarn: '保存できていません',
    saveWarnT: '保存に失敗し続けています。空き容量・書き込み権限を確認してください（クリックで再試行）',
    closeFailTitle: '変更を保存できていません',
    closeFailBody: '最後の変更の保存に失敗しました。このまま終了すると未保存の変更は失われます。空き容量や書き込み権限を確認してからキャンセルし、右上の「保存できていません」から再試行してください。',
    closeFailBtn: '保存せずに終了',
    nothingUndo: 'これ以上戻れません', nothingRedo: 'これ以上やり直せません',
    backT: '前のボードへ戻る（⌘[）',
    searchMenu: '検索…', searchPh: '全ボードを検索（⌘F）',
    searchNone: '見つかりません', searchHits: n => `${n} 件`,
    exportMenu: '書き出し…', exportTitle: 'テキスト書き出し',
    scopeLabel: '対象', scopeBoard: 'このボード全体', scopeBox: '選択中のボックスのみ',
    orderLabel: '結合順', orderTB: '上から下', orderLR: '左から右', orderRL: '右から左',
    orderManual: '手動（下のリストで並べ替え）',
    sepBlank: 'ボックス間に空行を入れる',
    exportRun: '書き出す', cancel: 'キャンセル',
    exportDone: n => `書き出しました: ${n}`, exportErr: '書き出しに失敗しました',
    exportEmpty: '書き出せるテキストがありません（空のボックスは対象外）',
    emptyBox: '（空）', moveUp: '上へ', moveDown: '下へ',
    tabRename: '名前を変更', tabDup: '複製',
    tabMoveL: '左へ移動', tabMoveR: '右へ移動', tabDel: '削除',
    copySuffix: ' のコピー',
    boardDelTitle: 'ボードを削除',
    boardDelBody: (n, c) => `「${n}」を削除します。ボックス ${c} 個も削除され、他のボードからこのボードへのリンクは解除されます。この操作はアンドゥできません（直前の状態は自動バックアップへ保存されます）。`,
    boardDelBtn: '削除する',
    projSave: 'プロジェクトを保存', projSaveAs: '別名で保存…', projOpen: 'プロジェクトを開く…',
    projNew: '新規プロジェクト…',
    projNewConfirmTitle: '新規プロジェクト',
    projNewConfirmBody: 'いまの作品を .bwt に保存してから、新しいプロジェクトを作ります。',
    projNewConfirmBtn: '保存して続ける',
    projNewDone: n => `新しいプロジェクトを作成しました: ${n}`,
    projNewBoard: '無題',
    projOpenElsewhere: 'そのファイルは別のウィンドウで開いています',
    bindingLost: '前回のファイルにアクセスできません（移動・削除されたか、権限が切れています）。⚙ →「プロジェクトを開く…」で選び直してください',
    extChangedTitle: 'ファイルが外部で変更されました',
    extChangedBody: n => `「${n}」がこのウィンドウの外で変更されています（AI アシスタントや別のアプリ）。再読み込みすると、このウィンドウで直前に書いてまだ保存されていない分は失われます。再読み込みしない場合は、次の保存で外部の変更が上書きされます。`,
    extReloadBtn: '再読み込み',
    extReloaded: 'ファイルを読み直しました',
    recentLabel: '最近使ったプロジェクト',
    projDefaultName: n => `プロジェクト ${n}`,
    projSaved: n => `保存しました: ${n}`,
    projOpenConfirmTitle: 'プロジェクトを開く',
    projOpenConfirmBody: n => `「${n}」を開きます。現在のボードはすべてこのファイルの内容に置き換わります。直前の状態は自動バックアップへ保存されます。`,
    projOpenBtn: '置き換えて開く',
    projOpened: n => `開きました: ${n}`,
    projOpenErr: 'ファイルを読み込めませんでした（形式が違うか破損しています）',
    docRenameT: '作品の名前を変更（クリックで入力）',
    nameInvalid: '名前に / \\ : * ? " < > | は使えません',
    nameExists: '同じ名前の作品がすでにあります',
    renameErr: '名前を変更できませんでした',
    guardErr: '中止しました — 現在のデータの保存またはバックアップに失敗したため',
    loadErr: '保存データを読み込めませんでした — 元の内容を退避し、新規で開始します',
    loadErrKeep: '保存データを読み込めませんでした — 退避にも失敗したため、編集するまで上書きしません',
    linkToBox: 'ボックスへリンク…',
    pickBoxTarget: 'リンク先のボックスをクリック（上のタブでボード切替 / Esc でキャンセル）',
    pickCancel: 'リンク設定をキャンセルしました',
    boxLinkSet: n => `「${n}」のボックスへリンクしました`,
    replacePh: '置換後のテキスト',
    replaceAll: 'すべて置換',
    replaceTitle: '一括置換',
    replaceBody: (q, r, n, bx) => `「${q}」を${r ? `「${r}」` : '空文字（削除）'}に置き換えます：${n} 件（${bx} ボックス）。取り消し（アンドゥ）1回で元に戻せます。`,
    replaceBtn: '置換する',
    replaceDone: n => `${n} 件を置換しました`,
    restoreMenu: 'バックアップから復元…',
    restoreTitle: 'バックアップから復元',
    restoreBody: '戻したい時点を選んでください。現在の内容は、復元の直前に自動バックアップへ保存されます。',
    restoreEmpty: 'バックアップはまだありません',
    restoreBtn: '復元する',
    restoreDone: '復元しました（直前の状態もバックアップに保存済み）',
    restoreErr: '復元できませんでした（バックアップを読み込めません）',
    relNow: 'たった今', relMin: n => `${n}分前`, relHour: n => `${n}時間前`, relDay: n => `${n}日前`,
    fontLabel: '文字サイズ', fontS: '小', fontM: '標準', fontL: '大', fontXL: '特大',
    aiGuideMenu: 'AI用の説明をコピー',
    aiGuideDone: 'コピーしました — AIアシスタントに貼り付けてください',
    aiGuideTitle: 'AI用の説明',
    aiGuideBody: '下のテキストをすべてコピーして、AIアシスタント（Claude や ChatGPT など）に貼り付けてください。そのあとに .bwt ファイルを渡すと、原稿の構造を理解した上で手伝ってもらえます。',
    aiGuideCopyBtn: 'コピー',
    kbMenu: 'キーボードショートカット…',
    kbTitle: 'キーボードショートカット',
    kbCloseBtn: '閉じる',
    kbNew: '新しいボックス（選択中はその続きに / 集中モード中は次のボックスへ）',
    kbEdit: '選択中のボックスを編集（Esc で終了）',
    kbTab: '次・前のボックスへ（読み順）',
    kbArrows: '隣のボックスを選択',
    kbFocus: '集中モードを開始 / 終了',
    kbSearch: '検索と置換',
    kbSave: 'プロジェクトを保存',
    kbSaveAs: '別名で保存',
    kbNewProj: '新規プロジェクト（いまの作品を保存してから）',
    kbOpen: 'プロジェクトを開く',
    demoNoOpen: '体験版では開けません。アプリ版でどうぞ',
    kbExport: 'テキスト書き出し',
    kbUndo: '取り消し / やり直し',
    kbBack: '前のボードへ戻る',
    kbBoards: 'ボードを切り替え',
    kbDelete: '選択中のボックスを削除',
    kbMultiKey: 'Shift+クリック / ドラッグ',
    kbMulti: '複数選択',
    kbDblKey: 'ダブルクリック',
    kbDbl: '新しいボックス（何もない場所で）',
    kbZoomKey: m => `${m}スクロール / ピンチ`,
    kbZoom: 'ズーム',
    kbImgKey: m => `${m}V / ドラッグ&ドロップ`,
    kbImg: '画像を貼り付け / 落とした位置に挿入（自動で縮小）',
    kbHelp: 'このショートカット一覧を開く / 閉じる',
    searchDragT: 'ドラッグで移動（ダブルクリックで元の位置へ）',
  },
  en: {
    fit: 'Fit', fitT: 'Show all boxes',
    setT: 'Settings', addBoardT: 'Add board',
    zoomInT: 'Zoom in', zoomOutT: 'Zoom out',
    total: n => `This board: <b>${n}</b> words`, chars: ' words',
    vert: '縦', vtT: 'Vertical / horizontal writing',
    connect: 'Connect', connectT: 'Connect to another box',
    link: 'Link', linkT: 'Link to another board',
    focus: 'Focus', focusT: 'Focus mode (fullscreen)',
    del: 'Delete', delT: 'Delete (press twice)',
    selCount: n => `${n} selected`,
    merge: 'Merge', mergeT: 'Merge selected text boxes into one (reading order, blank-line separated)',
    merged: n => `Merged ${n} boxes`,
    arrange: 'Tidy', arrangeT: 'Arrange in reading order (column for horizontal, row for vertical)',
    arranged: n => `Tidied ${n} boxes`,
    copied: n => `Copied ${n} box(es)`,
    cutDone: n => `Cut ${n} box(es)`,
    kbCopy: 'Copy / cut / paste boxes (while selected)',
    splitHere: 'Split Here', menuCut: 'Cut', menuCopy: 'Copy',
    focusHere: 'Open in Focus Mode', openLibrary: 'Open Library', libraryT: 'Library', kbLibrary: 'Open the library (home)',
    mergeNext: 'Merge Next', mergeNextT: 'Merge with the next box in reading order (joined with a blank line)', mergeNextNone: 'No box after this one in reading order',
    kbCtxKey: 'Right-click', kbCtx: 'Box: show the toolbar at the pointer / connection line: delete / while editing: split here, open in focus mode',
    connRemove: 'Delete Connection',
    splitCaretNone: 'Nothing on one side of the cursor to split',
    kbSplitCaret: 'Split at cursor (while editing)',
    toVert: 'Vertical', toHorz: 'Horizontal',
    vtAllVert: 'Vert', vtAllVertT: 'Make all selected text boxes vertical',
    vtAllHorz: 'Horiz', vtAllHorzT: 'Make all selected text boxes horizontal',
    vtAllDone: (n, v) => `Made ${n} box(es) ${v ? 'vertical' : 'horizontal'} (use Tidy to fix overlaps)`,
    boardVert: 'Make this board all vertical', boardHorz: 'Make this board all horizontal',
    showVertical: 'Show vertical writing',
    boardVtDone: (n, v) => `Made ${n} box(es) ${v ? 'vertical' : 'horizontal'}`,
    boardVtNone: v => `All boxes on this board are already ${v ? 'vertical' : 'horizontal'}`,
    close: '✕ Close', closeT: 'Back to canvas (Esc)',
    insertImage: 'Insert image…',
    imgErr: 'Could not read the image',
    imgAdded: n => `Added ${n} images`,
    gridShow: 'Show grid',
    headShow: 'Show first line when zoomed out',
    themeLabel: 'Theme', themeLight: 'Light', themeDark: 'Dark', themeSystem: 'System',
    langLabel: '言語 / Language',
    noTarget: 'No other boards yet (add one with +)',
    unlink: 'Remove link',
    linkedTo: n => `Linked to “${n}”`,
    connected: 'Connected (double-click line to jump / right-click to remove)',
    connCancel: 'Connection cancelled', connDel: 'Connection removed',
    pickTarget: 'Click a box to connect (Esc to cancel)',
    delAgain: 'Press again to delete',
    boardN: n => `Board ${n}`,
    notFound: 'Linked board not found',
    notFoundBox: 'Linked box not found (jumping to its board)',
    welcome: 'Double-click to add a box / pinch or ⌘+scroll to zoom',
    saveErr: 'Saving failed — check the data location',
    saveWarn: 'Not saved',
    saveWarnT: 'Saving keeps failing. Check free disk space and write permissions (click to retry)',
    closeFailTitle: 'Changes not saved',
    closeFailBody: 'The latest changes could not be saved. Quitting now will lose them. Check free disk space and write permissions, then cancel and retry via “Not saved” in the top bar.',
    closeFailBtn: 'Quit without saving',
    nothingUndo: 'Nothing to undo', nothingRedo: 'Nothing to redo',
    backT: 'Back to previous board (⌘[)',
    searchMenu: 'Search…', searchPh: 'Search all boards (⌘F)',
    searchNone: 'No results', searchHits: n => `${n} hit${n === 1 ? '' : 's'}`,
    exportMenu: 'Export…', exportTitle: 'Export text',
    scopeLabel: 'Scope', scopeBoard: 'Whole board', scopeBox: 'Selected box only',
    orderLabel: 'Merge order', orderTB: 'Top to bottom', orderLR: 'Left to right', orderRL: 'Right to left',
    orderManual: 'Manual (reorder below)',
    sepBlank: 'Blank line between boxes',
    exportRun: 'Export', cancel: 'Cancel',
    exportDone: n => `Exported: ${n}`, exportErr: 'Export failed',
    exportEmpty: 'Nothing to export (empty boxes are skipped)',
    emptyBox: '(empty)', moveUp: 'Move up', moveDown: 'Move down',
    tabRename: 'Rename', tabDup: 'Duplicate',
    tabMoveL: 'Move left', tabMoveR: 'Move right', tabDel: 'Delete',
    copySuffix: ' copy',
    boardDelTitle: 'Delete board',
    boardDelBody: (n, c) => `Delete “${n}”? Its ${c} box(es) will be removed, and links to this board will be cleared. This cannot be undone (the current state is saved to backups first).`,
    boardDelBtn: 'Delete',
    projSave: 'Save Project', projSaveAs: 'Save As…', projOpen: 'Open project…',
    projNew: 'New Project…',
    projNewConfirmTitle: 'New project',
    projNewConfirmBody: 'The current work will be saved to a .bwt file first, then a new project is created.',
    projNewConfirmBtn: 'Save & continue',
    projNewDone: n => `Created a new project: ${n}`,
    projNewBoard: 'Untitled',
    projOpenElsewhere: 'That file is open in another window',
    bindingLost: 'The previous file is no longer accessible (moved, deleted, or permission lost). Choose it again with ⚙ → Open project…',
    extChangedTitle: 'File changed outside Bird Writer',
    extChangedBody: n => `“${n}” was modified outside this window (an AI assistant or another app). Reloading discards what you typed here that is not saved yet; if you don't reload, the next save will overwrite the external changes.`,
    extReloadBtn: 'Reload',
    extReloaded: 'Reloaded from file',
    recentLabel: 'Recent Projects',
    projDefaultName: n => `Project ${n}`,
    projSaved: n => `Saved: ${n}`,
    projOpenConfirmTitle: 'Open project',
    projOpenConfirmBody: n => `Opening “${n}” will replace all current boards with the file's contents. The current state is saved to automatic backups first.`,
    projOpenBtn: 'Replace & open',
    projOpened: n => `Opened: ${n}`,
    projOpenErr: 'Could not read the file (wrong format or corrupted)',
    docRenameT: 'Rename the project (click to edit)',
    nameInvalid: 'A name cannot contain / \\ : * ? " < > |',
    nameExists: 'A work with that name already exists',
    renameErr: 'Could not rename the project',
    guardErr: 'Cancelled — could not save or back up the current data first',
    loadErr: 'Could not read saved data — the original was set aside; starting fresh',
    loadErrKeep: 'Could not read saved data — preserving it also failed; nothing will be overwritten until you edit',
    linkToBox: 'Link to a box…',
    pickBoxTarget: 'Click the target box (switch boards with the tabs / Esc to cancel)',
    pickCancel: 'Link cancelled',
    boxLinkSet: n => `Linked to box “${n}”`,
    replacePh: 'Replace with',
    replaceAll: 'Replace all',
    replaceTitle: 'Replace all',
    replaceBody: (q, r, n, bx) => `Replace ${n} occurrence(s) of “${q}” across ${bx} box(es) with ${r ? `“${r}”` : 'nothing (delete)'}. A single undo restores everything.`,
    replaceBtn: 'Replace',
    replaceDone: n => `Replaced ${n} occurrence(s)`,
    restoreMenu: 'Restore from backup…',
    restoreTitle: 'Restore from backup',
    restoreBody: 'Choose a point to go back to. The current state is saved to automatic backups right before restoring.',
    restoreEmpty: 'No backups yet',
    restoreBtn: 'Restore',
    restoreDone: 'Restored (the previous state was backed up first)',
    restoreErr: 'Could not restore (the backup is unreadable)',
    relNow: 'just now', relMin: n => `${n} min ago`, relHour: n => `${n} h ago`, relDay: n => `${n} d ago`,
    fontLabel: 'Text size', fontS: 'Small', fontM: 'Standard', fontL: 'Large', fontXL: 'X-Large',
    aiGuideMenu: 'Copy Guide for AI',
    aiGuideDone: 'Copied — paste it into your AI assistant',
    aiGuideTitle: 'Guide for AI',
    aiGuideBody: 'Copy all of the text below and paste it into your AI assistant (Claude, ChatGPT, …). Then hand over your .bwt file, and it can help with your manuscript knowing how it is structured.',
    aiGuideCopyBtn: 'Copy',
    kbMenu: 'Keyboard Shortcuts…',
    kbTitle: 'Keyboard Shortcuts',
    kbCloseBtn: 'Close',
    kbNew: 'New box (after the selected box / next box in focus mode)',
    kbEdit: 'Edit the selected box (Esc to finish)',
    kbTab: 'Next / previous box (reading order)',
    kbArrows: 'Select a neighboring box',
    kbFocus: 'Enter / leave focus mode',
    kbSearch: 'Search & replace',
    kbSave: 'Save project',
    kbSaveAs: 'Save as…',
    kbNewProj: 'New project (saves the current work first)',
    kbOpen: 'Open project',
    demoNoOpen: 'Not available in the trial. Please use the app.',
    kbExport: 'Export text',
    kbUndo: 'Undo / redo',
    kbBack: 'Back to previous board',
    kbBoards: 'Switch boards',
    kbDelete: 'Delete selected box(es)',
    kbMultiKey: 'Shift+click / drag',
    kbMulti: 'Multi-select',
    kbDblKey: 'Double-click',
    kbDbl: 'New box (on empty canvas)',
    kbZoomKey: m => `${m}scroll / pinch`,
    kbZoom: 'Zoom',
    kbImgKey: m => `${m}V / drag & drop`,
    kbImg: 'Paste / drop images (auto-resized)',
    kbHelp: 'Open / close this shortcut list',
    searchDragT: 'Drag to move (double-click to reset position)',
  }
};
let lang = 'ja';
const t = (k, ...a) => {
  const v = STR[lang][k];
  return typeof v === 'function' ? v(...a) : v;
};

// ================= データ =================
// 箱の印(模様・色のラベル)は 2026-11 に廃止。表示も操作もしないが、ファイルの color の値は消さずに読み書きする(既存の作品を壊さない / 戻せるように)
const COLORS = ['none', 'sky', 'coral', 'mint', 'lemon'];
const COLOR_MIGRATE = { ai: 'sky', shu: 'coral', matsuba: 'mint', yamabuki: 'lemon' };

let uid = 1, bid = 1;
const newBoard = (name) => ({ id: bid++, name, boxes: [], conns: [], view: { x: 60, y: 80, s: 1 } });
let boards = [];
let cur = 0;
const FONT_SIZES = [13, 15, 17, 19]; // 小 / 標準 / 大 / 特大
let settings = { lang: 'ja', theme: 'system', grid: true, fontSize: 15, headOnZoomOut: true, showVertical: false };
// このウィンドウが関連付いている .bwt のパス(Tauri: 起動時に window_binding で受け取る)。
// 関連付いたウィンドウの自動保存はその .bwt 自体に書く。Tauri では常に関連付いている(作品はライブラリから開く。
// 未関連付けの main ウィンドウは PR-A/B までの名残で、今は作らない)。
// ブラウザ検証では常に null(保存は localStorage、.bwt はダウンロード)
let projPath = null;
// 最近使ったプロジェクト(.bwt のパス、新しい順・最大8件)。全ウィンドウで共有(Tauri: recent.json)。
// .bwt には書かない(原稿ファイルにローカルパスを漏らさない)
let recentProjects = [];
const RECENT_MAX = 8;
const normalizeRecent = (r) => (Array.isArray(r) ? r.filter(x => typeof x === 'string' && x).slice(0, RECENT_MAX) : []);
function noteRecent(p) {
  if (!p) return;
  recentProjects = [p, ...recentProjects.filter(x => x !== p)].slice(0, RECENT_MAX);
  saveRecent();
}
// 最近使った項目を共有ストアへ(他のウィンドウには recent-changed で届く)。ブラウザ検証では状態に埋め込む
async function saveRecent() {
  if (!TAURI) { markDirty(); return; }
  try { await TAURI.core.invoke('save_recent', { data: JSON.stringify(recentProjects) }); }
  catch (e) { console.error('recent save failed', e); }
}
const baseName = p => p.split(/[\\/]/).pop(); // Windows のパス区切り(\)にも対応
const board = () => boards[cur];
const boardById = (id) => boards.find(b => b.id === id);
const boxById = (bd, id) => bd.boxes.find(b => b.id === id);

const clampScale = s => Math.min(3, Math.max(0.05, s));

// 保存する JSON(.bwt / data.json / localStorage は同じ形式)。
// Tauri では settings / recent は共有ストアに移ったので状態にパス情報は埋め込まない(settings は形式維持のため埋め込む)。
// ブラウザ検証(TAURI 無し)は従来どおり localStorage に projPath / recent も同居させる。forProject=true は .bwt 書き出し用
const serialize = (forProject = false) => {
  if (forProject || TAURI) return JSON.stringify({ version: 1, settings, cur, boards });
  const d = { version: 1, settings, cur, boards };
  if (projPath != null) d.projPath = projPath;
  if (recentProjects.length) d.recent = recentProjects;
  return JSON.stringify(d);
};

// 設定の形を整える(不正値は既定に)
const normalizeSettings = (s) => {
  s = s || {};
  return {
    lang: s.lang === 'en' ? 'en' : 'ja',
    theme: ['light', 'dark', 'system'].includes(s.theme) ? s.theme : 'system',
    grid: s.grid !== false,
    fontSize: FONT_SIZES.includes(+s.fontSize) ? +s.fontSize : 15,
    headOnZoomOut: s.headOnZoomOut !== false, // 縮小したとき本文の先頭を読める大きさで出す（既定=オン）
    showVertical: s.showVertical === true, // 英語 UI でも縦書きの操作を出す（既定=オフ。日本語 UI では常に出るので無関係）
  };
};

// 「題」(title) は廃止(1.2)。旧ファイルの題は本文の 1 行目に差し込んで引き継ぐ(1 行目がすでに同じなら差し込まない)。
// 以後 title は空文字で保存する(キーは互換のため残す)。戻り値 = 差し込んだか(あれば開いた直後に一度だけ保存する)
let migratedTitles = false;
function foldTitle(b) {
  const title = String(b.title ?? '').replace(/\s+/g, ' ').trim();
  const text = String(b.text ?? '');
  if (!title) return text;
  migratedTitles = true;
  const first = text.split('\n')[0].trim();
  return first === title ? text : (text ? title + '\n' + text : title);
}

function hydrate(json) {
  const d = JSON.parse(json);
  if (!d || !Array.isArray(d.boards) || !d.boards.length) throw new Error('empty state');
  migratedTitles = false;
  boards = d.boards.map(bd => ({
    id: bd.id,
    name: String(bd.name ?? ''),
    boxes: (bd.boxes || []).map(b => ({
      id: b.id,
      type: b.type === 'image' ? 'image' : 'text',
      x: +b.x || 0, y: +b.y || 0,
      w: Math.max(80, +b.w || 260), h: Math.max(60, +b.h || 180),
      text: foldTitle(b), // 画像ボックスに題が付いていた場合もデータは失わない(表示はしない)
      title: '',
      src: typeof b.src === 'string' ? b.src : undefined,
      vert: !!b.vert,
      color: COLOR_MIGRATE[b.color] || (COLORS.includes(b.color) ? b.color : 'none'),
      // link: ボードID(number) または {board, box}(ボックス単位リンク)
      link: (() => {
        const l = b.link;
        if (l == null) return null;
        if (typeof l === 'object') return (l.board != null && l.box != null) ? { board: l.board, box: l.box } : null;
        return l;
      })(),
    })),
    conns: (bd.conns || []).filter(c => c && c.a != null && c.b != null).map(c => ({ a: c.a, b: c.b })),
    view: {
      x: Number.isFinite(+bd.view?.x) ? +bd.view.x : 60,
      y: Number.isFinite(+bd.view?.y) ? +bd.view.y : 80,
      s: clampScale(Number.isFinite(+bd.view?.s) ? +bd.view.s : 1),
    },
  }));
  cur = Math.min(Math.max(0, d.cur | 0), boards.length - 1);
  if (!TAURI) {
    // ブラウザ検証: 従来どおり状態に同居した関連付けと最近使った項目を読む(Tauri では共有ストアが正)
    projPath = typeof d.projPath === 'string' && d.projPath ? d.projPath : null;
    recentProjects = normalizeRecent(d.recent);
  }
  settings = normalizeSettings(d.settings);
  uid = boards.flatMap(b => b.boxes).reduce((m, b) => Math.max(m, b.id | 0), 0) + 1;
  bid = boards.reduce((m, b) => Math.max(m, b.id | 0), 0) + 1;
}

// ================= 自動保存 (P0-1) =================
// dirty = 保存していない変更がある(中身 or 見ている場所) / contentDirty = そのうち中身の変更がある
let dirty = false, contentDirty = false, saveTimer = null, dirtySince = 0, saveFailed = false, saveInFlight = null, saveRetryTimer = null;
// 読めなかった既存データを退避できなかった起動: 中身を編集するまで、画面を動かしても何も書かない(boot が立てる)
let holdViewSave = false;
// 最後に読み込んだ / 書いた状態(serialize の結果)。同じなら書かない: 開いただけで .bwt の mtime と inode が変わらない
// (外部変更の誤検知や同期ソフトの無駄な反応を避け、security-scoped bookmark も作り直さずに済む)
let lastSaved = null;
// 中身が変わった(文字 / 箱 / 接続 / ボード / 設定): 止めて 1.2 秒後、連続編集中も最長 4 秒ごとに保存する
function markDirty() {
  dirty = true; contentDirty = true; holdViewSave = false;
  const now = Date.now();
  if (!dirtySince) dirtySince = now;
  clearTimeout(saveTimer);
  if (now - dirtySince >= 4000) { flushSave(); return; } // 連続編集中も最長4秒ごとに保存
  saveTimer = setTimeout(flushSave, 1200);
}
// 見ている場所だけが変わった(表示位置 / 倍率 / 開いているボード): 中身のようには急がない。
// 動かしている間は書かず、次の保存(中身の変更 / ウィンドウを離れる・隠す・閉じる / 終了)に相乗りする。
// 画面を動かすたびに文書全体を書き直さないため(同期フォルダへの送り直し、更新時刻、バックアップ世代の消費を減らす)。
// 保険として、手を止めて VIEW_SAVE_IDLE たったら書く: 異常終了や電源断では保存の合図(close-requested)が来ないので、
// 何も書かずにいると開き直したときに場所が戻らない。
// (終了・Dock からの終了・ログアウト・再起動は、1.4 から Rust 側が保存の確定を待ってから終了する)
// 中身の変更は必ず markDirty を呼ぶこと(ここを通るだけだと保存が遅れる)
const VIEW_SAVE_IDLE = 5000;
let viewSaveTimer = null;
function markViewDirty() {
  if (holdViewSave) return;
  dirty = true;
  clearTimeout(viewSaveTimer); // 動かし続けている間は延び続ける(その間は書かない)
  viewSaveTimer = setTimeout(flushSave, VIEW_SAVE_IDLE);
}
// 関連付いた .bwt がこのウィンドウの外で変わっているか(Rust が mtime を最後に読み書きしたときと比べる)。確かめられなければ false
async function changedOutside() {
  try { return !!(await TAURI.core.invoke('check_external_change')); }
  catch (e) { return false; }
}
// 保存失敗が続く間はトップバーに常設インジケータを表示する (#1)
function updateSaveWarn() {
  $('saveWarn').hidden = !saveFailed;
}
// 保存は常に単一実行(並走すると古いスナップショットが後勝ちで上書きしうるため)。
// 戻り値: すべて永続化できたら true(破壊的操作の事前保証に使う)
// true でも、見ている場所だけの変更は未保存で残ることがある(外部の変更を避けて見送ったとき / 保存中に画面を動かしたとき)。中身は必ず書けている。
// 保存中に動かした分は viewSaveTimer が拾う。見送った分は、確認の画面への答えか次の保存の合図まで待つ
async function flushSave() {
  while (saveInFlight) await saveInFlight.catch(() => {});
  if (!dirty) return true;
  clearTimeout(saveTimer);
  clearTimeout(viewSaveTimer);
  clearTimeout(saveRetryTimer);
  const viewOnly = !contentDirty;
  dirty = false; contentDirty = false; dirtySince = 0;
  const data = serialize();
  if (data === lastSaved) return true; // 変更が無ければ書かない
  let skipped = false, failed = false;
  // 見ている場所だけの保存で、外部の変更(AI アシスタントや別のアプリ)を上書きしない。
  // どうするかは確認の画面(前面に戻ったとき / 15 秒おき)で本人が決める。
  // 関連付いた .bwt だけが対象。それ以外(ブラウザを含む)は確認を挟まず、呼ばれたその場で書き始める(beforeunload に間に合わせる)
  const guard = viewOnly && !!TAURI && projPath != null;
  // 外部変更の確認も「保存中」に含める(待たずに並走した flushSave が、書く前に「保存済み」と答えないように)
  saveInFlight = (async () => {
    if (guard && await changedOutside()) { skipped = true; return; }
    await persist.save(data);
  })();
  try {
    await saveInFlight;
    if (skipped) {
      dirty = true; // 表示位置は未保存のまま(再読み込みすれば捨てられ、しなければ次の保存で書く)
    } else {
      lastSaved = data;
      if (saveFailed) { saveFailed = false; updateSaveWarn(); }
    }
  } catch (e) {
    failed = true;
    dirty = true;
    if (!viewOnly) contentDirty = true;
    if (!saveFailed) { saveFailed = true; hint(t('saveErr'), 4000); updateSaveWarn(); }
    console.error('save failed', e);
    // 編集が止まっていても自動で回復を試みる(障害解消後、成功すればインジケータが消える)
    clearTimeout(saveRetryTimer);
    saveRetryTimer = setTimeout(flushSave, 20000);
  } finally {
    saveInFlight = null;
  }
  if (failed) return false;
  // 保存中に入った中身の変更を追いフラッシュ。見ている場所だけなら急がない(次の保存に相乗り)
  if (contentDirty) return flushSave();
  return true;
}

// 破壊的操作(全置換・ボード削除)の前に「保存+強制バックアップ」を保証する。
// 保証できなければ false を返し、呼び出し側は操作自体を中止する。
async function guardDestructive() {
  if (!(await flushSave())) return false;
  if (TAURI) {
    try { await TAURI.core.invoke('backup_now'); }
    catch (e) { console.error('backup_now failed', e); return false; }
  } else {
    try { localStorage.setItem('birdwriter-data-backup', serialize()); }
    catch (e) { console.error('fallback backup failed', e); return false; }
  }
  return true;
}

// ================= 参照 =================
const $ = id => document.getElementById(id);
const viewport = $('viewport'), stage = $('stage'), world = $('world'), wires = $('wires');
const tabsEl = $('tabs'), zoomLabel = $('zoomLabel'), totalEl = $('totalCount'), hintEl = $('hint');
const tb = $('toolbar');

let selected = null, editing = null, connectFrom = null, hintTimer = null, zTop = 10;
let dragging = false;
let linkPick = null; // ボックス単位リンクの対象選択中: { board, box } = リンク元

// mouseup 取りこぼし対策 (#6): ドラッグ/リサイズ/パン/矩形選択は window の mouseup 頼みのため、
// ネイティブメニューや OS のフォーカス奪取で mouseup を失うと張り付いたままになる。
// アクティブなジェスチャの終了処理(mouseup 相当)を1つだけ保持し、
// 新しいジェスチャの開始時と window の blur 時に必ず呼んで自己回復させる。
let activeGestureUp = null;
function endActiveGesture() {
  if (!activeGestureUp) return;
  const f = activeGestureUp;
  activeGestureUp = null;
  f();
}
function startGesture(up) {
  endActiveGesture();
  activeGestureUp = up;
}
function clearGesture() { activeGestureUp = null; }
const multiSel = new Set(); // 選択中の全ボックス id。selected は単独選択時のみ非 null(ツールバー対象)

const hint = (msg, ms = 2600) => {
  hintEl.textContent = msg;
  hintEl.classList.add('show');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.remove('show'), ms);
};

// ================= アンドゥ / リドゥ (P0-2) =================
// テキスト編集は OS 標準のアンドゥに委ね、キャンバス操作のみ記録する
const undoStack = [], redoStack = [];
const clone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

function pushOp(op) {
  undoStack.push(op);
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
}

function connsOf(bd, id) {
  return bd.conns.filter(c => c.a === id || c.b === id).map(c => ({ ...c }));
}
function removeBoxData(bd, id) {
  bd.boxes = bd.boxes.filter(x => x.id !== id);
  bd.conns = bd.conns.filter(c => c.a !== id && c.b !== id);
}
function restoreBoxData(bd, box, conns) {
  if (!boxById(bd, box.id)) bd.boxes.push(clone(box));
  (conns || []).forEach(c => {
    if (!bd.conns.some(x => (x.a === c.a && x.b === c.b) || (x.a === c.b && x.b === c.a)))
      bd.conns.push({ ...c });
  });
}

function applyOp(op, dir) { // dir: 1 = 順方向(redo), -1 = 逆方向(undo)
  // 一括置換: 複数ボード横断のテキスト変更。ボード切替はせず現在の表示だけ更新する
  if (op.t === 'textmulti') {
    op.items.forEach(it => {
      const b0 = boardById(it.board);
      const b = b0 && boxById(b0, it.id);
      if (b) b.text = dir > 0 ? it.to : it.from;
    });
    renderBoard();
    markDirty();
    return;
  }
  const bd = boardById(op.board);
  if (!bd) return;
  const i = boards.indexOf(bd);
  if (i !== cur) switchBoard(i, { silent: true });

  const T = op.t;
  if (T === 'move' || T === 'resize') {
    const b = boxById(bd, op.id);
    if (b) {
      const v = dir > 0 ? op.to : op.from;
      if (T === 'move') {
        b.x = v.x; b.y = v.y;
      } else {
        b.w = v.w; b.h = v.h;
        if (v.x != null) { b.x = v.x; b.y = v.y; } // 縦書きの自動幅は x も動くため(旧opは w/h のみ)
      }
    }
  } else if (T === 'movemulti') {
    op.items.forEach(it => {
      const b = boxById(bd, it.id);
      if (b) {
        const v = dir > 0 ? it.to : it.from;
        b.x = v.x; b.y = v.y;
      }
    });
  } else if (T === 'vertmulti') { // 縦横の一括切替(複数選択 / ボード全体)。再計測は renderBoard の fitAllBoxes に任せる
    op.items.forEach(it => {
      const b = boxById(bd, it.id);
      if (b) b.vert = dir > 0 ? it.to : it.from;
    });
  } else if (T === 'vert' || T === 'link') {
    const b = boxById(bd, op.id);
    if (b) {
      const v = dir > 0 ? op.to : op.from;
      if (T === 'vert') b.vert = v;
      else b.link = v;
    }
  } else if (T === 'add') {
    if (dir > 0) restoreBoxData(bd, op.box, op.conns);
    else {
      const b = boxById(bd, op.box.id);
      if (b) { op.box = clone(b); op.conns = connsOf(bd, b.id); } // 最新状態を捕捉してリドゥで戻せるように
      removeBoxData(bd, op.box.id);
    }
  } else if (T === 'del') {
    if (dir > 0) {
      const b = boxById(bd, op.box.id);
      if (b) { op.box = clone(b); op.conns = connsOf(bd, b.id); }
      removeBoxData(bd, op.box.id);
    } else restoreBoxData(bd, op.box, op.conns);
  } else if (T === 'delmulti') {
    if (dir > 0) {
      op.items.forEach(it => {
        const b = boxById(bd, it.box.id);
        if (b) { it.box = clone(b); it.conns = connsOf(bd, b.id); } // 最新状態を捕捉してアンドゥで戻せるように
        removeBoxData(bd, it.box.id);
      });
    } else {
      op.items.forEach(it => restoreBoxData(bd, it.box, it.conns));
    }
  } else if (T === 'addmulti') { // 貼り付けの逆再生(delmulti の鏡像)
    if (dir > 0) {
      op.items.forEach(it => restoreBoxData(bd, it.box, it.conns));
    } else {
      op.items.forEach(it => {
        const b = boxById(bd, it.box.id);
        if (b) { it.box = clone(b); it.conns = connsOf(bd, b.id); } // リドゥ用に最新状態を捕捉
        removeBoxData(bd, it.box.id);
      });
    }
  } else if (T === 'merge') {
    const tb = boxById(bd, op.targetId);
    if (dir > 0) {
      op.absorbed.forEach(it => {
        const b = boxById(bd, it.box.id);
        if (b) { it.box = clone(b); it.conns = connsOf(bd, b.id); }
        removeBoxData(bd, it.box.id);
      });
      if (tb) tb.text = op.resultText;
      op.addedConns.forEach(c => {
        if (!bd.conns.some(x => (x.a === c.a && x.b === c.b) || (x.a === c.b && x.b === c.a)))
          bd.conns.push({ ...c });
      });
    } else {
      op.addedConns.forEach(c => {
        bd.conns = bd.conns.filter(x => !((x.a === c.a && x.b === c.b) || (x.a === c.b && x.b === c.a)));
      });
      if (tb) tb.text = op.fromText;
      op.absorbed.forEach(it => restoreBoxData(bd, it.box, it.conns));
    }
  } else if (T === 'split') {
    const b = boxById(bd, op.id);
    if (dir > 0) {
      if (b) b.text = op.firstText;
      op.created.forEach(cb => {
        if (!boxById(bd, cb.id)) bd.boxes.push(clone(cb));
      });
    } else {
      op.created = op.created.map(cb => {
        const live = boxById(bd, cb.id);
        return live ? clone(live) : cb; // 最新状態を捕捉してリドゥで戻せるように
      });
      op.created.forEach(cb => removeBoxData(bd, cb.id));
      if (b) b.text = op.fromText;
    }
  } else if (T === 'connadd' || T === 'conndel') {
    const add = (T === 'connadd') === (dir > 0);
    if (add) {
      if (!bd.conns.some(c => (c.a === op.a && c.b === op.b) || (c.a === op.b && c.b === op.a)))
        bd.conns.push({ a: op.a, b: op.b });
    } else {
      bd.conns = bd.conns.filter(c => !((c.a === op.a && c.b === op.b) || (c.a === op.b && c.b === op.a)));
    }
  }

  multiSel.clear();
  if (T === 'movemulti' || T === 'vertmulti') {
    op.items.forEach(it => { if (boxById(bd, it.id)) multiSel.add(it.id); });
  } else if (T === 'delmulti' || T === 'addmulti') {
    op.items.forEach(it => { if (boxById(bd, it.box.id)) multiSel.add(it.box.id); });
  } else if (T === 'merge') {
    if (boxById(bd, op.targetId)) multiSel.add(op.targetId);
    if (dir < 0) op.absorbed.forEach(it => { if (boxById(bd, it.box.id)) multiSel.add(it.box.id); });
  } else if (T === 'split') {
    if (boxById(bd, op.id)) multiSel.add(op.id);
    if (dir > 0) op.created.forEach(cb => { if (boxById(bd, cb.id)) multiSel.add(cb.id); });
  } else {
    const affected = op.id ?? op.box?.id ?? null;
    if (affected != null && boxById(bd, affected)) multiSel.add(affected);
  }
  syncPrimary();
  renderBoard();
  markDirty();
}

// テキスト編集中の ⌘Z: 文字レベルで戻すものが残っていなければ(編集を始めてから本文が変わっていない)、
// 編集を抜けて直前のキャンバス操作(分割・新規ボックスなど)を戻す。分割を戻したときは元の箱の分割位置で編集を続ける。
// 文字を打ったあとは OS 標準の取り消しに任せ、打った分が戻りきったら次の ⌘Z でキャンバス操作が戻る
function editUndoExhausted() {
  if (focusTarget || editing == null) return false;
  const content = $('box' + editing)?.querySelector('.content');
  if (!content || document.activeElement !== content) return false;
  return editStartText != null && content.innerText === editStartText;
}
function undoWhileEditing() {
  const op = undoStack[undoStack.length - 1];
  if (!op) { hint(t('nothingUndo'), 1400); return; } // 戻すものが無ければ編集はそのまま
  const content = $('box' + editing)?.querySelector('.content');
  content?.blur(); // blur で本文を確定し editing を外す
  if (editing != null) return;
  undo();
  if (op && op.t === 'split' && op.board === board().id) {
    const b = boxById(board(), op.id);
    const bel = $('box' + op.id);
    if (b && bel) startEdit(b, bel, { caret: Math.min(op.firstText.length, b.text.length) });
  }
}
function undo() {
  if (dragging || editing != null) return;
  const op = undoStack.pop();
  if (!op) { hint(t('nothingUndo'), 1400); return; }
  applyOp(op, -1);
  redoStack.push(op);
}
function redo() {
  if (dragging || editing != null) return;
  const op = redoStack.pop();
  if (!op) { hint(t('nothingRedo'), 1400); return; }
  applyOp(op, 1);
  undoStack.push(op);
}

// ================= 座標変換 =================
const TOP = 46;
// 表示は二段で持つ(2026-11、動かすたびに文字を描き直していて縮小表示がカクついたため):
//   #stage(外側) = 平行移動 +「描いてある倍率からのずれ」。GPU の合成レイヤーなので、動かしても中身は描き直さない
//   #world(内側) = 確定済みの倍率 paintScale。この倍率で描いてあるので、止まっているときの文字は鮮明
// 拡大縮小が止まって COMMIT_DELAY 経つか、描いてある倍率から RESCALE の範囲を超えて離れたら、その倍率で描き直す(commitScale)。
let paintScale = 1;
let tbAnchor = null; // 右クリックでツールバーをポインタのそばに出しているときの位置 { x, y, key }(positionToolbar を参照)
let commitTimer = 0, animTimer = 0;
const COMMIT_DELAY = 140;
const RESCALE_MIN = 0.7, RESCALE_MAX = 1.5;
// 平行移動は画面の画素に合わせる(合成レイヤーが半端な位置に置かれると、止まっているときの文字がにじむ)
const snapPx = (n) => { const d = window.devicePixelRatio || 1; return Math.round(n * d) / d; };
const setStage = (v, g) => {
  stage.style.transform = `translate(${snapPx(v.x)}px, ${snapPx(v.y)}px)` + (g === 1 ? '' : ` scale(${g})`);
};
function commitScale() {
  clearTimeout(commitTimer); commitTimer = 0;
  const v = board().view;
  paintScale = v.s;
  world.style.transform = `scale(${v.s})`;
  // タイトルは「構造レイヤー」: ズームに関係なく画面上でほぼ一定の大きさを保つ(逆スケール)
  world.style.setProperty('--inv', String(Math.min(8, 1 / v.s)));
  // 本文が読めなくなる 45% から先頭を出す(35〜45% でフェード)。先頭の大きさは --inv で補正
  world.style.setProperty('--lod', headOpacity(v.s).toFixed(2));
  setStage(v, 1);
}
// commit: すぐその倍率で描く(ボードの切替・読み込み)。hold: アニメーション中は描き直さない(終わってから animateTo が確定する)
const applyView = ({ commit = false, hold = false } = {}) => {
  const v = board().view;
  const g = v.s / paintScale;
  if (commit || (!hold && g !== 1 && (g < RESCALE_MIN || g > RESCALE_MAX))) commitScale();
  else {
    setStage(v, g);
    if (g !== 1 && !hold) { clearTimeout(commitTimer); commitTimer = setTimeout(commitScale, COMMIT_DELAY); }
  }
  zoomLabel.textContent = Math.round(v.s * 100) + '%';
  tbAnchor = null;
  positionToolbar();
  markViewDirty(); // 表示位置だけ。保存は急がない
};
const toWorld = (sx, sy) => {
  const v = board().view;
  return { x: (sx - v.x) / v.s, y: (sy - v.y - TOP) / v.s };
};
const zoomAt = (sx, sy, factor) => {
  const v = board().view;
  const p = toWorld(sx, sy);
  v.s = clampScale(v.s * factor);
  v.x = sx - p.x * v.s;
  v.y = (sy - TOP) - p.y * v.s;
  applyView();
};
const animateTo = (x, y, s) => {
  const v = board().view;
  v.x = x; v.y = y; v.s = s;
  clearTimeout(commitTimer); commitTimer = 0;
  stage.classList.add('animated');
  applyView({ hold: true });
  // 動いている間は今の描画を GPU で動かし、終わってから行き先の倍率で描き直す。続けて呼ばれたら最後の 1 回に合わせる
  clearTimeout(animTimer);
  animTimer = setTimeout(() => { animTimer = 0; stage.classList.remove('animated'); if (board().view.s !== paintScale) commitScale(); }, 480);
};
const fitAll = () => {
  const bs = board().boxes;
  if (!bs.length) return;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  bs.forEach(b => {
    minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
  });
  const vw = viewport.clientWidth, vh = viewport.clientHeight, pad = 60;
  const s = clampScale(Math.min((vw - pad * 2) / (maxX - minX), (vh - pad * 2) / (maxY - minY), 1.5));
  animateTo(vw / 2 - (minX + maxX) / 2 * s, vh / 2 - (minY + maxY) / 2 * s, s);
};
const focusBoxView = (b) => {
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  const s = Math.max(board().view.s, 0.9);
  animateTo(vw / 2 - (b.x + b.w / 2) * s, vh / 2 - (b.y + b.h / 2) * s, s);
};

// ================= 文字数 / 語数 =================
// UTF-16 コード単位ではなくコードポイントで数える(絵文字・非BMP漢字も1字)
const countChars = txt => {
  const s = txt.replace(/\s/g, '');
  return s.length - (s.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length ?? 0);
};
// 英語UIでは語数(words)で数える。Intl.Segmenter の語分割(未対応環境は空白区切り)
const wordSeg = (typeof Intl !== 'undefined' && Intl.Segmenter)
  ? new Intl.Segmenter('en', { granularity: 'word' })
  : null;
function countWords(txt) {
  if (!txt) return 0;
  if (!wordSeg) return txt.trim().split(/\s+/).filter(Boolean).length;
  let n = 0;
  for (const s of wordSeg.segment(txt)) {
    if (s.isWordLike) n++;
  }
  return n;
}
// 表示用カウント: 日本語UI = 字数 / 英語UI = 語数
const countMetric = txt => (lang === 'en' ? countWords(txt) : countChars(txt));
// ボックス単位のキャッシュ(語分割は字数より重いので、テキストが変わらない限り再計算しない。
// box オブジェクトの同一性がキーなので保存データには何も混ざらない)
const countCache = new WeakMap();
function countMetricBox(b) {
  const c = countCache.get(b);
  if (c && c.text === b.text && c.lang === lang) return c.n;
  const n = countMetric(b.text);
  countCache.set(b, { text: b.text, lang, n });
  return n;
}
const snippet = (s, n = 14) => {
  s = (s || '').replace(/\s+/g, ' ').trim();
  if (!s) return t('emptyBox');
  const cps = [...s]; // コードポイント単位で切り詰め(サロゲートペア分断の「�」を防ぐ)
  return cps.length > n ? cps.slice(0, n).join('') + '…' : s;
};
const updateCounts = () => {
  let total = 0;
  board().boxes.forEach(b => {
    if (b.type === 'image') return;
    const n = countMetricBox(b);
    total += n;
    const el = $('box' + b.id);
    if (el) el.querySelector('.count').textContent = n + t('chars');
  });
  totalEl.innerHTML = t('total', total.toLocaleString());
};
// 入力中の再カウントは少し遅らせる(語数分割は大きなボックスだと字数より重いため)
let countsTimer = null;
const scheduleCounts = () => {
  clearTimeout(countsTimer);
  countsTimer = setTimeout(updateCounts, 200);
};

// ================= 接続線 =================
// 中心同士を結ぶ線分がボックス境界を出る点をアンカーにする（モック準拠の端点ドット表示のため）
function anchorPoint(box, target) {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const dx = target.x - cx, dy = target.y - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const tx = dx > 0 ? (box.x + box.w - cx) / dx : dx < 0 ? (box.x - cx) / dx : Infinity;
  const ty = dy > 0 ? (box.y + box.h - cy) / dy : dy < 0 ? (box.y - cy) / dy : Infinity;
  const tt = Math.min(tx, ty);
  if (!isFinite(tt) || tt < 0 || tt > 1) return { x: cx, y: cy };
  return { x: cx + dx * tt, y: cy + dy * tt };
}

const SVGNS = 'http://www.w3.org/2000/svg';
function drawWires() {
  wires.innerHTML = '';
  const bd = board();
  bd.conns.forEach(c => {
    const a = boxById(bd, c.a), b = boxById(bd, c.b);
    if (!a || !b) return;
    const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    const cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const pa = anchorPoint(a, cb), pb = anchorPoint(b, ca);
    const g = document.createElementNS(SVGNS, 'g');
    const mkLine = (cls) => {
      const l = document.createElementNS(SVGNS, 'line');
      l.setAttribute('x1', pa.x); l.setAttribute('y1', pa.y);
      l.setAttribute('x2', pb.x); l.setAttribute('y2', pb.y);
      l.setAttribute('class', cls);
      return l;
    };
    g.appendChild(mkLine('vis'));
    if ((pa.x - pb.x) ** 2 + (pa.y - pb.y) ** 2 > 100) {
      [pa, pb].forEach(p => {
        const dot = document.createElementNS(SVGNS, 'circle');
        dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y);
        dot.setAttribute('r', 3); dot.setAttribute('class', 'end');
        g.appendChild(dot);
      });
    }
    const hit = mkLine('hit');
    hit.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const v = bd.view;
      const cx = (viewport.clientWidth / 2 - v.x) / v.s;
      const cy = (viewport.clientHeight / 2 - v.y) / v.s;
      const dA = (a.x + a.w / 2 - cx) ** 2 + (a.y + a.h / 2 - cy) ** 2;
      const dB = (b.x + b.w / 2 - cx) ** 2 + (b.y + b.h / 2 - cy) ** 2;
      focusBoxView(dA > dB ? a : b);
    });
    // 右クリックですぐには消さない: 「接続を削除」を出し、押されたら消す(取り消し可)
    hit.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation();
      showMenu(e.clientX, e.clientY, [{ label: t('connRemove'), cls: 'off', action: () => {
        if (board() !== bd || !bd.conns.includes(c)) return;
        pushOp({ t: 'conndel', board: bd.id, a: c.a, b: c.b });
        bd.conns = bd.conns.filter(x => x !== c);
        drawWires();
        markDirty();
        hint(t('connDel'));
      } }]);
    });
    g.appendChild(hit);
    wires.appendChild(g);
  });
}

// ================= メニュー（汎用） =================
const menuEl = $('menu');
const closeMenu = () => { menuEl.style.display = 'none'; };
let menuKeepFocus = false; // 編集中の右クリックメニュー: 項目を押しても contenteditable のフォーカスを奪わない
menuEl.addEventListener('mousedown', (e) => { if (menuKeepFocus) e.preventDefault(); });
function showMenu(x, y, items, opts = {}) {
  menuKeepFocus = !!opts.keepFocus;
  menuEl.innerHTML = '';
  items.forEach(it => {
    const d = document.createElement('div');
    if (it.header !== undefined) {
      d.className = 'mlabel';
      d.textContent = it.header;
    } else {
      d.className = 'mi' + (it.cls ? ' ' + it.cls : '');
      const label = document.createElement('span');
      label.textContent = it.label;
      d.appendChild(label);
      if (it.check) {
        const c = document.createElement('span');
        c.className = 'check'; c.textContent = '✓';
        d.appendChild(c);
      }
      if (it.action) d.addEventListener('click', () => { closeMenu(); it.action(); });
    }
    menuEl.appendChild(d);
  });
  menuEl.style.display = 'block';
  let left = opts.alignRight ? x - menuEl.offsetWidth : x;
  left = Math.max(8, Math.min(left, innerWidth - menuEl.offsetWidth - 8));
  const top = Math.max(8, Math.min(y, innerHeight - menuEl.offsetHeight - 8));
  menuEl.style.left = left + 'px';
  menuEl.style.top = top + 'px';
}
addEventListener('mousedown', (e) => { if (!menuEl.contains(e.target)) closeMenu(); });

// ================= ボックス =================
// contenteditable への貼り付けは常にプレーンテキスト化する
// (リッチテキストの HTML 構造が innerText 平坦化で余計な改行/タブとして保存を汚すため)
function plainPaste(e) {
  e.preventDefault();
  const txt = e.clipboardData?.getData('text/plain') ?? '';
  if (txt) document.execCommand('insertText', false, txt);
}

function applyBoxAppearance(el, b) {
  el.classList.toggle('vertical', !!b.vert);
  scheduleVCaret();
}

// ================= 自動サイズ(全文表示) =================
// テキストボックスは書字方向の軸が常に内容にフィットする:
// 横書き = 幅だけ手動・高さ自動 / 縦書き = 高さだけ手動・幅自動(右端=読み始め固定)。
// 画像ボックスは従来どおり両軸手動。
const FLOW_GAP = 24;       // 押し出し時に確保する間隔(分割・⌘N と同じ)
const MIN_AUTO_H = 96;     // 空ボックスでもクリックしやすい最低サイズ
const MIN_AUTO_W = 120;

// 1ボックスを内容に合わせる。戻り値 = 自動軸の伸縮量(px、0なら変化なし。正=伸びた)
function fitBox(b, el = $('box' + b.id)) {
  if (!el || b.type === 'image') return 0;
  if (b.vert) {
    el.style.width = 'auto'; // absolute 配置なので shrink-to-fit = 列数ぶんの幅
    const w = Math.max(MIN_AUTO_W, Math.ceil(el.offsetWidth));
    el.style.width = w + 'px';
    if (Math.abs(w - b.w) < 1) return 0;
    const d = w - b.w;
    b.x -= d; // 右端(読み始め)固定で左へ伸縮
    b.w = w;
    el.style.left = b.x + 'px';
    return d;
  }
  el.style.height = 'auto';
  const h = Math.max(MIN_AUTO_H, Math.ceil(el.offsetHeight));
  el.style.height = h + 'px';
  if (Math.abs(h - b.h) < 1) return 0;
  const d = h - b.h;
  b.h = h;
  return d;
}

// 伸びたボックスと重なった箱を書字方向(横=下 / 縦=左)へ最小限押し出す。
// 押された箱も連鎖して押す。移動は単調(下 or 左のみ)なので必ず停止する。
// 「どちらが下流か」は押し出し前の位置で固定する(連鎖の途中で順序が壊れないように)。
// 逆方向にある箱(意図的な重なり等)には触れない。アンドゥ対象にはしない(リフロー扱い)
function pushNeighbors(bd, mover) {
  const down = !mover.vert;
  // 下流判定の基準は「伸びても動かない辺」= 横書きは上端 / 縦書きは右端
  const orig = new Map(bd.boxes.map(b => [b.id, down ? b.y : b.x + b.w]));
  const ahead = (a, b) => {
    const pa = orig.get(a.id), pb = orig.get(b.id);
    if (pa === pb) return false; // 同位置は上下関係が決められないので触れない
    return down ? pb > pa : pb < pa;
  };
  const queue = [mover];
  let guard = 0;
  while (queue.length && guard++ < 500) {
    const a = queue.shift();
    for (const b of bd.boxes) {
      if (b === a || b === mover) continue;
      if (!(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)) continue;
      if (!ahead(a, b)) continue;
      if (down) b.y = a.y + a.h + FLOW_GAP;
      else b.x = a.x - b.w - FLOW_GAP;
      const el = $('box' + b.id);
      if (el) { el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; }
      queue.push(b);
    }
  }
}

// 編集中のボックスの成長を反映する(入力ハンドラ・集中モード終了時などから呼ぶ)。
// 押し出しは伸びたときだけ(縮みでは隣に触れない)
function refitAfterEdit(b, el) {
  const d = fitBox(b, el);
  if (!d) return;
  if (d > 0) pushNeighbors(board(), b);
  drawWires();
  positionToolbar();
}

// ボード上の全テキストボックスを内容にフィットさせる(描画直後・フォント読込後・設定変更後)。
// スタイルの auto 化→一括読み取り→確定の2パスでリフローを2回に抑える
function fitAllBoxes() {
  const bd = board();
  const items = bd.boxes
    .filter(b => b.type !== 'image')
    .map(b => ({ b, el: $('box' + b.id) }))
    .filter(x => x.el);
  if (!items.length) return;
  items.forEach(({ b, el }) => {
    if (b.vert) el.style.width = 'auto'; else el.style.height = 'auto';
  });
  const sizes = items.map(({ b, el }) => (b.vert ? el.offsetWidth : el.offsetHeight));
  const changed = [];
  const grown = [];
  items.forEach(({ b, el }, i) => {
    if (b.vert) {
      const w = Math.max(MIN_AUTO_W, Math.ceil(sizes[i]));
      el.style.width = w + 'px';
      if (Math.abs(w - b.w) >= 1) {
        if (w > b.w) grown.push(b);
        b.x += b.w - w;
        b.w = w;
        el.style.left = b.x + 'px';
        changed.push(b);
      }
    } else {
      const h = Math.max(MIN_AUTO_H, Math.ceil(sizes[i]));
      el.style.height = h + 'px';
      if (Math.abs(h - b.h) >= 1) {
        if (h > b.h) grown.push(b);
        b.h = h;
        changed.push(b);
      }
    }
  });
  if (changed.length) {
    // 押し出しは伸びた箱だけが起こす。読み順の上流から処理すると連鎖が一方向に落ち着く
    grown.sort((a, b2) => {
      if (a.vert !== b2.vert) return a.vert ? 1 : -1;
      return a.vert ? (b2.x + b2.w) - (a.x + a.w) : a.y - b2.y;
    });
    grown.forEach(b => pushNeighbors(bd, b));
    drawWires();
    positionToolbar();
    markDirty();
  }
}

// link 値(ボードID or {board, box})を解決する。boxLink=true ならボックス単位リンク
function linkTarget(b) {
  if (b.link == null) return null;
  if (typeof b.link === 'object') {
    const bd = boardById(b.link.board);
    if (!bd) return null;
    return { bd, bx: boxById(bd, b.link.box) || null, boxLink: true };
  }
  const bd = boardById(b.link);
  return bd ? { bd, bx: null, boxLink: false } : null;
}

function updateBadge(el, b) {
  const badge = el.querySelector('.badge');
  const tg = linkTarget(b);
  if (tg) { badge.textContent = '⧉ ' + tg.bd.name + (tg.boxLink ? ' ›' : ''); badge.hidden = false; }
  else badge.hidden = true;
}

// 「集中モードで開く」ボタンの印(斜めに広がる矢印)。フォントに頼らず SVG で描く
const FOCUS_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/></svg>';

// 大きさの変更(角のつまみ / 箱の端から共通)。mode = 'both'(角) | 'w'(右端) | 'h'(下端)。
// テキストは手動軸だけ(横書き=幅 / 縦書き=高さ)でもう一方は内容に追従、画像は mode の軸。select → ドラッグ → fitBox → undo の resize op → markDirty
function startResize(b, el, e, mode) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  endActiveGesture(); // (#6)
  select(b.id);
  const v = board().view;
  const ow = b.w, oh = b.h, ox = b.x, oy = b.y, sx = e.clientX, sy = e.clientY;
  const doW = mode !== 'h', doH = mode !== 'w';
  const move = (ev) => {
    const dx = (ev.clientX - sx) / v.s, dy = (ev.clientY - sy) / v.s;
    if (b.type === 'image') {
      if (doW) { b.w = Math.max(80, ow + dx); el.style.width = b.w + 'px'; }
      if (doH) { b.h = Math.max(60, oh + dy); el.style.height = b.h + 'px'; }
    } else if (b.vert) {
      b.h = Math.max(60, oh + dy);
      el.style.height = b.h + 'px';
      fitBox(b, el); // 幅は自動追従(右端固定)
    } else {
      b.w = Math.max(80, ow + dx);
      el.style.width = b.w + 'px';
      fitBox(b, el); // 高さは自動追従
    }
    drawWires();
    positionToolbar();
  };
  const up = () => {
    dragging = false;
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    if (b.w !== ow || b.h !== oh || b.x !== ox || b.y !== oy) {
      pushNeighbors(board(), b);
      drawWires();
      pushOp({
        t: 'resize', board: board().id, id: b.id,
        from: { x: ox, y: oy, w: ow, h: oh },
        to: { x: b.x, y: b.y, w: b.w, h: b.h },
      });
      markDirty();
    }
    clearGesture();
  };
  startGesture(up);
  dragging = true;
  addEventListener('mousemove', move); addEventListener('mouseup', up);
}

function createBoxEl(b) {
  const isImg = b.type === 'image';
  const el = document.createElement('div');
  el.className = 'box' + (isImg ? ' image' : '');
  el.id = 'box' + b.id;
  applyBoxAppearance(el, b);
  el.style.left = b.x + 'px'; el.style.top = b.y + 'px';
  el.style.width = b.w + 'px'; el.style.height = b.h + 'px';

  el.innerHTML = `
    ${isImg
      ? `<img class="imgc" draggable="false" alt="">`
      : `<div class="head" hidden></div><div class="content" contenteditable="false" spellcheck="false"></div><span class="count"></span><button class="focusbtn" type="button" tabindex="-1"></button>`}
    <div class="edge edge-r"></div>
    <div class="edge edge-b"></div>
    <div class="grip"></div>
    <button class="badge" hidden></button>`;
  if (isImg) el.querySelector('.imgc').src = b.src;
  else el.querySelector('.content').innerText = b.text;
  // 編集中だけ見える「集中モードで開く」(⤢)。mousedown を止めて本文のフォーカスとカーソル位置を保ち、箱のドラッグも始めない
  const fbtn = el.querySelector('.focusbtn');
  if (fbtn) {
    fbtn.innerHTML = FOCUS_ICON;
    fbtn.title = t('focusHere');
    fbtn.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    fbtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (editing !== b.id) return;
      focusFromEdit(b, el, caretOffsetIn(el.querySelector('.content')));
    });
  }
  updateBadge(el, b);
  updateHead(el, b);

  // 右クリック(編集中でないとき): 箱を選び、ツールバーをポインタのそばに出す。中身は左クリックで出るものと同じ(箱の操作の置き場所は
  // ツールバー 1 か所)。上下が画面の外まで伸びた長い箱でも手元で操作できる。編集中は content 側のメニュー(切り取り / ここで分割 など)に任せる
  el.addEventListener('contextmenu', (e) => {
    if (editing === b.id || e.target.closest('button')) return;
    e.preventDefault();
    if (linkPick || connectFrom !== null || !overlayEl.hidden) return;
    if (!multiSel.has(b.id)) select(b.id);
    anchorToolbar(e.clientX, e.clientY);
  });

  // --- 選択 / リンク先選択 / 接続確定 / ドラッグ移動 ---
  el.addEventListener('mousedown', (e) => {
    endActiveGesture(); // 取りこぼしで残ったジェスチャがあれば確定してから (#6)
    if (linkPick) {
      e.stopPropagation();
      if (!(linkPick.board === board().id && linkPick.box === b.id)) completeLinkPick(b);
      return;
    }
    if (connectFrom !== null && connectFrom !== b.id) {
      e.stopPropagation();
      const bd = board();
      if (!bd.conns.some(c => (c.a === connectFrom && c.b === b.id) || (c.a === b.id && c.b === connectFrom))) {
        bd.conns.push({ a: connectFrom, b: b.id });
        pushOp({ t: 'connadd', board: bd.id, a: connectFrom, b: b.id });
        markDirty();
      }
      endConnect();
      drawWires();
      hint(t('connected'), 3500);
      return;
    }
    // 別ボックス編集中にこのボックスを掴んだ場合、preventDefault で blur が発火しないため明示的に終了
    if (editing != null && editing !== b.id) document.activeElement?.blur();

    // Shift+クリック = 選択トグル(複数選択)。ドラッグは開始しない
    if (e.shiftKey && editing !== b.id) {
      e.preventDefault();
      toggleSel(b.id);
      return;
    }

    const wasMultiMember = multiSel.size > 1 && multiSel.has(b.id);
    if (!multiSel.has(b.id)) select(b.id); // 未選択なら単独選択に置き換え(選択済みメンバーなら維持して一括ドラッグ)
    // 右ボタン: 選択だけ行い、ドラッグと「動かさず離した → 単独選択に収束」はしない(複数選択のまま contextmenu のメニューを出すため)
    if (e.button !== 0) { e.preventDefault(); return; }

    if (e.target.closest('button')) return; // badge など
    if (e.target.classList.contains('grip') || e.target.classList.contains('edge')) return;
    const content = el.querySelector('.content');
    if (content && content.contentEditable === 'true') return; // 編集中はテキスト操作を優先
    e.preventDefault();
    const v = board().view;
    const sx = e.clientX, sy = e.clientY;
    // 選択メンバー全員を一括移動
    const targets = [...multiSel]
      .map(id => boxById(board(), id))
      .filter(Boolean)
      .map(t => ({ t, ox: t.x, oy: t.y, el: $('box' + t.id) }));
    let movedAny = false;
    const move = (ev) => {
      const dx = (ev.clientX - sx) / v.s, dy = (ev.clientY - sy) / v.s;
      movedAny = true;
      targets.forEach(s => {
        s.t.x = s.ox + dx; s.t.y = s.oy + dy;
        if (s.el) { s.el.style.left = s.t.x + 'px'; s.el.style.top = s.t.y + 'px'; }
      });
      drawWires();
      positionToolbar();
    };
    const up = () => {
      dragging = false;
      removeEventListener('mousemove', move); removeEventListener('mouseup', up);
      const changed = targets.filter(s => s.t.x !== s.ox || s.t.y !== s.oy);
      if (changed.length) {
        pushOp({
          t: 'movemulti', board: board().id,
          items: changed.map(s => ({ id: s.t.id, from: { x: s.ox, y: s.oy }, to: { x: s.t.x, y: s.t.y } })),
        });
        markDirty();
      } else if (!movedAny && wasMultiMember) {
        select(b.id); // 動かさず離した → 単独選択に収束
      }
      clearGesture();
    };
    startGesture(up);
    dragging = true;
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });

  // --- リサイズ ---
  // 自動サイズ導入後: テキストは手動軸のみ(横書き=幅 / 縦書き=高さ)、もう一方は内容に追従。
  // 画像は従来どおり両軸。角のつまみ(grip)に加えて、箱の端(右端 = 幅 / 下端 = 高さ。本文の padding の外側)でも同じ処理
  el.querySelector('.grip').addEventListener('mousedown', (e) => startResize(b, el, e, 'both'));
  el.querySelector('.edge-r').addEventListener('mousedown', (e) => startResize(b, el, e, 'w'));
  el.querySelector('.edge-b').addEventListener('mousedown', (e) => startResize(b, el, e, 'h'));

  // --- 編集（テキストのみ） ---
  if (!isImg) {
    const content = el.querySelector('.content');
    content.addEventListener('paste', plainPaste);
    content.addEventListener('dblclick', () => startEdit(b, el));
    content.addEventListener('blur', () => {
      content.contentEditable = 'false';
      b.text = content.innerText;
      if (editing === b.id) editing = null;
      el.classList.remove('editing');
      updateHead(el, b);
      updateToolbar();
      markDirty();
    });
    // 編集中の右クリック: 切り取り / コピー / 貼り付け + 「ここで分割」。編集中でなければ今までどおり
    content.addEventListener('contextmenu', (e) => {
      if (editing !== b.id || document.activeElement !== content) return;
      e.preventDefault();
      const sel = getSelection();
      const hasRange = sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed && content.contains(sel.getRangeAt(0).commonAncestorContainer);
      if (!hasRange) caretFromPoint(content, e.clientX, e.clientY); // 選択があればその先頭、無ければクリックした点
      pendingSplit = { id: b.id, idx: caretOffsetIn(content) };
      if (TAURI) {
        TAURI.core.invoke('popup_edit_menu', { x: e.clientX, y: e.clientY }).catch(err => console.error('popup failed', err));
      } else {
        showMenu(e.clientX, e.clientY, [
          { label: t('menuCut'), action: () => document.execCommand('cut') },
          { label: t('menuCopy'), action: () => document.execCommand('copy') },
          { label: t('splitHere'), action: () => splitPending() },
          { label: t('focusHere'), action: () => focusPending() },
        ], { keepFocus: true });
      }
    });
    content.addEventListener('input', () => {
      b.text = content.innerText;
      scheduleCounts();
      scheduleHead(el, b);
      refitAfterEdit(b, el); // 書きながら箱が育つ(重なった隣は書字方向へ押し出し)
      markDirty();
    });
  }

  // --- ボードリンクバッジ ---
  const badge = el.querySelector('.badge');
  badge.addEventListener('mousedown', (e) => e.stopPropagation());
  badge.addEventListener('click', (e) => {
    e.stopPropagation();
    if (linkPick || connectFrom !== null) return;
    const tg = linkTarget(b);
    if (!tg) { b.link = null; updateBadge(el, b); markDirty(); hint(t('notFound')); return; }
    if (tg.boxLink && !tg.bx) {
      // リンク先ボックスが消えている → ボードリンクに降格して移動
      b.link = tg.bd.id;
      updateBadge(el, b);
      markDirty();
      hint(t('notFoundBox'));
    }
    pushNav();
    const i = boards.findIndex(x => x.id === tg.bd.id);
    if (i !== cur) switchBoard(i);
    if (tg.bx) { focusBoxView(tg.bx); select(tg.bx.id); }
  });

  return el;
}

// ================= 先頭(縮小したとき本文の冒頭を読める大きさで出す) =================
// 「題」の後継。本文の先頭行(最初の改行まで)を 20 字で切り、切れたら「…」。先頭の空白は除く。本文から都度作るので保存形式は変えない。
// 大きさは --inv(1/ズーム)で補正、表示は --lod(45% 以上 0 / 35% 以下 1 / 間は線形)。編集中・集中モード・設定オフでは出さない(CSS)
// 文字数ではなく幅で切る: 全角(CJK・全角記号・絵文字)= 1、それ以外(ラテン文字・数字・半角記号・空白)= 0.7。
// 日本語は 20 字、英語の行は 28 字程度("Welcome to Bird Writer" は切れない)、混在は比例
const HEAD_WIDTH = 20;
const WIDE_RE = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]|[\u{1F000}-\u{1FAFF}]|[\u{20000}-\u{3FFFD}]/u;
const charWidth = c => (WIDE_RE.test(c) ? 1 : 0.7);
function headText(text) {
  const line = String(text ?? '').replace(/^\s+/u, '').split('\n')[0].replace(/\s+$/u, '');
  if (!line) return '';
  let w = 0, out = '';
  for (const c of line) {
    w += charWidth(c);
    if (w > HEAD_WIDTH + 1e-6) return out + '…';
    out += c;
  }
  return line;
}
const headOpacity = s => (s >= 0.45 ? 0 : s <= 0.35 ? 1 : (0.45 - s) / 0.10);
function updateHead(el, b) {
  const h = el.querySelector('.head');
  if (!h) return;
  const s = b.type === 'image' ? '' : headText(b.text);
  if (h.textContent !== s) h.textContent = s;
  h.hidden = !s;
}
// 入力のたびに作り直すのは無駄なので少し待つ(blur で確定時にも更新する)
function scheduleHead(el, b) {
  clearTimeout(el._headTimer);
  el._headTimer = setTimeout(() => updateHead(el, b), 150);
}
function applyHead() {
  viewport.classList.toggle('noheads', !settings.headOnZoomOut);
}

let editStartText = null; // 編集を始めたときの本文(⌘Z で「文字の取り消しが残っていない」判定に使う)
function startEdit(b, el, { atStart = false, caret = null } = {}) {
  const content = el.querySelector('.content');
  if (!content) return;
  editing = b.id;
  editStartText = content.innerText;
  el.classList.add('editing');
  content.contentEditable = 'true';
  content.focus();
  if (caret != null) {
    placeCaretAt(content, caret);
  } else {
    const r = document.createRange(); r.selectNodeContents(content); r.collapse(atStart);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  updateToolbar();
}

function syncSelClasses() {
  document.querySelectorAll('.box.selected').forEach(x => {
    if (!multiSel.has(+x.id.slice(3))) x.classList.remove('selected');
  });
  multiSel.forEach(id => $('box' + id)?.classList.add('selected'));
}
function syncPrimary() {
  selected = multiSel.size === 1 ? [...multiSel][0] : null;
}
function select(id) {
  multiSel.clear();
  multiSel.add(id);
  selected = id;
  syncSelClasses();
  const el = $('box' + id);
  if (el) el.style.zIndex = ++zTop;
  updateToolbar();
}
function toggleSel(id) {
  if (multiSel.has(id)) multiSel.delete(id);
  else multiSel.add(id);
  syncPrimary();
  syncSelClasses();
  updateToolbar();
}
function deselect() {
  multiSel.clear();
  selected = null;
  syncSelClasses();
  updateToolbar();
}

function startConnect(id) {
  endLinkPick(true);
  connectFrom = id;
  viewport.classList.add('connecting');
  $('box' + id)?.classList.add('connect-from');
  updateToolbar();
  hint(t('pickTarget'), 6000);
}
function endConnect() {
  document.querySelectorAll('.connect-from').forEach(x => x.classList.remove('connect-from'));
  connectFrom = null;
  if (!linkPick) viewport.classList.remove('connecting'); // ボード切替時もリンク先選択の十字カーソルは維持
  updateToolbar();
}

// --- ボックス単位リンク: 対象選択モード ---
function startLinkPick(b) {
  endConnect();
  linkPick = { board: board().id, box: b.id };
  viewport.classList.add('connecting');
  updateToolbar();
  hint(t('pickBoxTarget'), 8000);
}
function endLinkPick(silent = false) {
  if (!linkPick) return;
  linkPick = null;
  if (connectFrom === null) viewport.classList.remove('connecting');
  updateToolbar();
  if (!silent) hint(t('pickCancel'));
}
function completeLinkPick(target) {
  const src = linkPick;
  linkPick = null;
  viewport.classList.remove('connecting');
  const srcBoard = boardById(src.board);
  const srcBox = srcBoard ? boxById(srcBoard, src.box) : null;
  if (!srcBox) { updateToolbar(); return; }
  const to = { board: board().id, box: target.id };
  const from = (srcBox.link && typeof srcBox.link === 'object') ? { ...srcBox.link } : srcBox.link;
  pushOp({ t: 'link', board: src.board, id: srcBox.id, from, to: { ...to } });
  srcBox.link = to;
  markDirty();
  // リンク元のボードへ戻ってバッジを見せる
  const i = boards.findIndex(x => x.id === src.board);
  if (i >= 0 && i !== cur) switchBoard(i);
  else {
    const el = $('box' + srcBox.id);
    if (el) updateBadge(el, srcBox);
  }
  select(srcBox.id);
  hint(t('boxLinkSet', snippet(target.text, 10)));
}

function addBox(wx, wy, { edit = true, w = 260, h = 180, vert = false } = {}) {
  const b = { id: uid++, type: 'text', x: wx, y: wy, w, h, text: '', title: '', vert, color: 'none', link: null };
  board().boxes.push(b);
  const el = createBoxEl(b);
  world.appendChild(el);
  fitBox(b, el); // 空ボックスも最初から自動サイズ(書き始めで飛ばないように)
  pushOp({ t: 'add', board: board().id, box: clone(b), conns: [] });
  select(b.id);
  updateCounts();
  markDirty();
  if (edit) startEdit(b, el);
  return b;
}

function deleteBox(b) {
  const bd = board();
  pushOp({ t: 'del', board: bd.id, box: clone(b), conns: connsOf(bd, b.id) });
  removeBoxData(bd, b.id);
  $('box' + b.id)?.remove();
  multiSel.delete(b.id);
  syncPrimary();
  drawWires();
  updateCounts();
  updateToolbar();
  markDirty();
}

// 選択中の全ボックスを削除する。複数選択は1つのアンドゥ単位(delmulti)で戻せる (#2)
function deleteSelection() {
  const bd = board();
  const targets = [...multiSel].map(id => boxById(bd, id)).filter(Boolean);
  if (!targets.length) return;
  if (targets.length === 1) { deleteBox(targets[0]); return; }
  pushOp({
    t: 'delmulti', board: bd.id,
    items: targets.map(b => ({ box: clone(b), conns: connsOf(bd, b.id) })),
  });
  targets.forEach(b => {
    removeBoxData(bd, b.id);
    $('box' + b.id)?.remove();
  });
  multiSel.clear();
  syncPrimary();
  drawWires();
  updateCounts();
  updateToolbar();
  markDirty();
}

// 複数のテキストボックスの向きをまとめて切り替える(1アンドゥ単位 = vertmulti)。すでにその向きの箱と画像は含めない。
// 位置は動かさず(作者の配置を尊重)、形が変わって生じる重なりは fitAllBoxes の押し出しに任せる。戻り値 = 変えた個数
function setVertMulti(targets, to) {
  const bd = board();
  const items = targets
    .filter(b => b && b.type === 'text' && !!b.vert !== to)
    .map(b => ({ id: b.id, from: !!b.vert, to }));
  if (!items.length) return 0;
  pushOp({ t: 'vertmulti', board: bd.id, items });
  items.forEach(it => {
    const b = boxById(bd, it.id);
    b.vert = to;
    const el = $('box' + b.id);
    if (el) applyBoxAppearance(el, b);
  });
  fitAllBoxes(); // 向きが変わると自動軸も変わるので、ボード全体を再計測(伸びた箱は隣を押し出す)
  updateToolbar();
  markDirty();
  return items.length;
}

// 複数選択の縦横切替: 選択中のテキストボックスが全部縦書きなら横へ、それ以外(全部横 / 混在)は縦へ
function toggleVertSelection() {
  const bd = board();
  const texts = [...multiSel].map(id => boxById(bd, id)).filter(b => b?.type === 'text');
  if (!texts.length) return;
  const to = !texts.every(b => b.vert);
  const n = setVertMulti(texts, to);
  if (n) hint(t('vtAllDone', n, to), 3500);
}

// ⚙: 現在のボードのテキストボックスをすべて縦書き / 横書きに(1アンドゥ単位)。編集中・集中モード中なら確定してから
function setBoardVert(to) {
  closeMenu();
  if (focusTarget) closeFocus({ resume: false });
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  const n = setVertMulti(board().boxes, to);
  hint(n ? t('boardVtDone', n, to) : t('boardVtNone', to), 3500);
}

// 選択中のボックスを読み順に整列する(1アンドゥ単位=movemulti)。
// 横書き: 左端を揃えて上→下の縦一列 / 全部縦書き: 上端を揃えて右→左の横一行。間隔は FLOW_GAP。
// 整列後の列が選択外の箱に重なった場合は、通常の成長時と同じ押し出しで逃がす
function arrangeSelection() {
  const bd = board();
  const targets = [...multiSel].map(id => boxById(bd, id)).filter(Boolean);
  if (targets.length < 2) return;
  const texts = targets.filter(b => b.type === 'text');
  const allVert = texts.length > 0 && texts.every(b => b.vert);
  const items = [];
  if (allVert) {
    const sorted = [...targets].sort((a, b) => ((b.x + b.w) - (a.x + a.w)) || (a.y - b.y));
    const top = Math.min(...targets.map(b => b.y));
    let right = Math.max(...targets.map(b => b.x + b.w));
    sorted.forEach(b => {
      const nx = right - b.w;
      if (nx !== b.x || top !== b.y) items.push({ id: b.id, from: { x: b.x, y: b.y }, to: { x: nx, y: top } });
      b.x = nx; b.y = top;
      right = nx - FLOW_GAP;
    });
  } else {
    const sorted = [...targets].sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const left = Math.min(...targets.map(b => b.x));
    let top = Math.min(...targets.map(b => b.y));
    sorted.forEach(b => {
      if (left !== b.x || top !== b.y) items.push({ id: b.id, from: { x: b.x, y: b.y }, to: { x: left, y: top } });
      b.x = left; b.y = top;
      top = b.y + b.h + FLOW_GAP;
    });
  }
  if (!items.length) return;
  pushOp({ t: 'movemulti', board: bd.id, items });
  targets.forEach(b => {
    const el = $('box' + b.id);
    if (el) { el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; }
  });
  targets.forEach(b => pushNeighbors(bd, b)); // 選択内は整列済みで重ならないため、押されるのは選択外のみ
  drawWires();
  positionToolbar();
  markDirty();
  hint(t('arranged', targets.length));
}

// ================= ボックスのコピー / 切り取り / 貼り付け =================
// アプリ内クリップボード(選択ボックス+選択内で完結する接続線)。
// 本文テキストは OS のクリップボードにも書くので、他アプリへ文章として貼れる
let boxClipboard = null; // { boxes, conns, srcBoard, pasteCount }
function copySelection(cut = false) {
  const bd = board();
  const targets = [...multiSel].map(id => boxById(bd, id)).filter(Boolean);
  if (!targets.length) return;
  const ids = new Set(targets.map(b => b.id));
  const order = readingOrder(targets);
  boxClipboard = {
    boxes: order.map(b => clone(b)),
    conns: bd.conns.filter(c => ids.has(c.a) && ids.has(c.b)).map(c => ({ ...c })),
    srcBoard: bd.id,
    pasteCount: 0,
  };
  const text = order
    .filter(b => b.type === 'text' && b.text.trim())
    .map(b => b.text.replace(/\s+$/u, ''))
    .join('\n\n');
  if (text) {
    try { navigator.clipboard?.writeText?.(text)?.catch?.(() => {}); } catch (e) { /* 権限なしでも本体機能は動く */ }
  }
  if (cut) {
    deleteSelection();
    hint(t('cutDone', targets.length));
  } else {
    hint(t('copied', targets.length));
  }
}

function pasteClipboard() {
  if (!boxClipboard || !boxClipboard.boxes.length) return;
  const bd = board();
  const cb = boxClipboard;
  cb.pasteCount++;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  cb.boxes.forEach(b => {
    minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
  });
  // 同じボード = 元の位置から右下へ(連打で少しずつずれる) / 別ボード = 画面中央へ
  let dx, dy;
  if (bd.id === cb.srcBoard) {
    dx = FLOW_GAP * cb.pasteCount;
    dy = FLOW_GAP * cb.pasteCount;
  } else {
    const c = toWorld(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP);
    dx = c.x - (minX + maxX) / 2 + FLOW_GAP * (cb.pasteCount - 1);
    dy = c.y - (minY + maxY) / 2 + FLOW_GAP * (cb.pasteCount - 1);
  }
  const idMap = new Map();
  const newBoxes = cb.boxes.map(src => {
    const nb = clone(src);
    idMap.set(src.id, uid);
    nb.id = uid++;
    nb.x += dx;
    nb.y += dy;
    return nb;
  });
  // 選択内で完結するボックスリンクは複製先へ付け替え(外への参照は元の対象のまま)
  newBoxes.forEach(nb => {
    if (nb.link && typeof nb.link === 'object' && nb.link.board === cb.srcBoard && idMap.has(nb.link.box)) {
      nb.link = { board: bd.id, box: idMap.get(nb.link.box) };
    }
  });
  const newConns = cb.conns.map(c => ({ a: idMap.get(c.a), b: idMap.get(c.b) }));
  newBoxes.forEach(b => bd.boxes.push(b));
  newConns.forEach(c => bd.conns.push(c));
  pushOp({
    t: 'addmulti', board: bd.id,
    items: newBoxes.map(b => ({
      box: clone(b),
      conns: newConns.filter(c => c.a === b.id || c.b === b.id).map(c => ({ ...c })),
    })),
  });
  multiSel.clear();
  newBoxes.forEach(b => multiSel.add(b.id));
  syncPrimary();
  renderBoard();
  markDirty();
  if (newBoxes.length === 1) ensureVisible(newBoxes[0]);
}

// 選択中のテキストボックスを読み順で1つに結合する(空行区切り・1アンドゥ単位)。
// 読み順: 全て縦書きなら右→左、それ以外は上→下。先頭のボックスに集約し id を保つ。
// 吸収されるボックスの外部への接続線は結合先へ付け替える(重複・自己接続は除く)
function mergeSelection() {
  const bd = board();
  const targets = [...multiSel].map(id => boxById(bd, id)).filter(b => b && b.type === 'text');
  if (targets.length < 2) return;
  const allVert = targets.every(b => b.vert);
  targets.sort(allVert
    ? (a, b) => ((b.x + b.w) - (a.x + a.w)) || (a.y - b.y)
    : (a, b) => (a.y - b.y) || (a.x - b.x));
  const target = targets[0];
  const absorbed = targets.slice(1);
  const absorbedIds = new Set(absorbed.map(b => b.id));
  const addedConns = [];
  bd.conns.forEach(c => {
    if (!absorbedIds.has(c.a) && !absorbedIds.has(c.b)) return;
    const other = absorbedIds.has(c.a) ? c.b : c.a;
    if (other === target.id || absorbedIds.has(other)) return; // 結合内部の線は消す
    if (bd.conns.some(x => (x.a === target.id && x.b === other) || (x.a === other && x.b === target.id))) return;
    if (addedConns.some(x => x.b === other)) return;
    addedConns.push({ a: target.id, b: other });
  });
  const op = {
    t: 'merge', board: bd.id, targetId: target.id,
    fromText: target.text,
    resultText: targets.map(b => b.text.replace(/\s+$/u, '')).filter(s => s.trim()).join('\n\n'),
    absorbed: absorbed.map(b => ({ box: clone(b), conns: connsOf(bd, b.id) })),
    addedConns,
  };
  pushOp(op);
  applyOp(op, 1);
  hint(t('merged', targets.length));
}
// 読み順(Tab と同じ)で次のテキストボックス。無ければ null
function nextTextBox(b) {
  const list = readingOrder(board().boxes).filter(x => x.type === 'text');
  const i = list.findIndex(x => x.id === b.id);
  return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
}
// ツールバーの「次と結合」: この箱と読み順で次の箱を選んで結合する(並び・接続・取り消しの規則は mergeSelection と同じ)
function mergeWithNext(b) {
  const nx = nextTextBox(b);
  if (!nx) { hint(t('mergeNextNone'), 3000); return; }
  multiSel.clear(); multiSel.add(b.id); multiSel.add(nx.id);
  selected = b.id;
  syncSelClasses();
  mergeSelection();
}

// 分割は「カーソル位置で 2 つに」だけ(1.2 で空行ごとに分ける「分割」ボタンは廃止)。
// ⌘K: 編集中のボックスをカーソル位置で2つに分割する(Scrivener の Split at Selection と同じ作法)。
// カーソル前は元の箱に残し(タイトル・接続・リンク保持)、後ろは新しい箱へ。
// 分割後はそのまま新しい箱の先頭で編集を続行する。1アンドゥ(既存の split op)で元に戻る
// contenteditable 内のキャレット位置を innerText 上のオフセットとして返す(取れなければ null)。
// <br> や <div> の改行を数えるより、マーカーを挿して実際に innerText へ写る位置を測る方が確実
const CARET_MARK = '\uE000';
function caretOffsetIn(content) {
  if (!content || document.activeElement !== content) return null;
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0).cloneRange();
  r.collapse(true);
  const markerNode = document.createTextNode(CARET_MARK);
  r.insertNode(markerNode);
  const idx = content.innerText.indexOf(CARET_MARK);
  markerNode.remove();
  return idx < 0 ? null : idx;
}
// innerText 上のオフセットへキャレットを置く(null や末尾超えは末尾)。
// innerText を代入した直後の DOM(テキストノードと <br> だけ)を前提にする
function placeCaretAt(content, offset) {
  const r = document.createRange();
  let rest = offset, placed = false;
  const walk = (node) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === Node.TEXT_NODE) {
        if (rest <= ch.length) { r.setStart(ch, rest); placed = true; return; }
        rest -= ch.length;
      } else if (ch.nodeName === 'BR') {
        if (rest <= 0) { r.setStartBefore(ch); placed = true; return; }
        rest -= 1;
      } else {
        walk(ch);
        if (placed) return;
      }
    }
  };
  if (offset != null) walk(content);
  if (placed) r.collapse(true); else { r.selectNodeContents(content); r.collapse(false); }
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}

function splitBoxAtCaret() {
  if (editing == null) return;
  const b = boxById(board(), editing);
  const el = $('box' + editing);
  const content = el?.querySelector('.content');
  if (!b || !content || document.activeElement !== content) return;
  splitBoxAt(b, el, caretOffsetIn(content)); // カーソル位置(innerText 上のオフセット)。選択があればその先頭
}

// 右クリック「ここで分割」: 右クリックの時点の位置(innerText 上のオフセット)を取っておき、メニューの選択後にそこで分ける。
// Tauri はネイティブのメニュー(Rust の popup_edit_menu → menu イベント "split-here")、ブラウザ版は自前のメニュー
let pendingSplit = null; // { id, idx }
function splitPending() {
  const p = pendingSplit;
  pendingSplit = null;
  if (!p) return;
  const b = boxById(board(), p.id);
  const el = $('box' + p.id);
  if (!b || !el) return;
  splitBoxAt(b, el, p.idx);
}
// 編集中の箱から集中モードへ(右上の ⤢ / 右クリック「集中モードで開く」。⌘Enter と同じ振る舞い)。
// caret は本文内の文字位置。閉じたら同じ位置で編集を再開する(openFocus の resume)
function focusFromEdit(b, el, caret) {
  if (!b || !el || b.type === 'image') return;
  if (focusTarget || !overlayEl.hidden || linkPick || connectFrom !== null) return;
  if (editing === b.id) document.activeElement?.blur(); // 本文を確定して編集を終える(blur ハンドラ)
  if (!searchEl.hidden) closeSearch();
  openFocus(b, el, { caret, resume: true });
}
// 右クリックメニューの「集中モードで開く」(pendingSplit に右クリック時のカーソル位置が入っている)
function focusPending() {
  const p = pendingSplit;
  pendingSplit = null;
  if (!p) return;
  focusFromEdit(boxById(board(), p.id), $('box' + p.id), p.idx);
}
// クリックした点にキャレットを置く(選択が無いとき。ブラウザによっては右クリックで動かないため)
function caretFromPoint(content, x, y) {
  let r = null;
  if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
  else if (document.caretPositionFromPoint) {
    const cp = document.caretPositionFromPoint(x, y);
    if (cp) { r = document.createRange(); r.setStart(cp.offsetNode, cp.offset); }
  }
  if (!r || !content.contains(r.startContainer)) return false;
  r.collapse(true);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  return true;
}

// 箱 b を innerText 上のオフセット idx で 2 つに分ける(⌘K と右クリック「ここで分割」の共通部分)。
// カーソル前は元の箱に残し(接続・リンク保持)、後ろは新しい箱へ。分割後は新しい箱の先頭で編集を続行。1 アンドゥ(split op)で戻る
function splitBoxAt(b, el, idx) {
  const content = el?.querySelector('.content');
  if (!b || b.type !== 'text' || !content || idx == null) return false;
  const full = content.innerText;
  const before = full.slice(0, idx).replace(/\s+$/u, '');
  const after = full.slice(idx).replace(/^\s+/u, '');
  if (!before || !after) { hint(t('splitCaretNone'), 3200); return false; }
  b.text = full; // 最新のDOM内容をデータへ確定してから割る
  if (document.activeElement === content) document.activeElement.blur();
  const gap = 24;
  const created = [{
    id: uid++, type: 'text',
    x: b.vert ? b.x - b.w - gap : b.x,
    y: b.vert ? b.y : b.y + b.h + gap,
    w: b.w, h: b.h,
    text: after, title: '', vert: b.vert, color: b.color, link: null,
  }];
  const op = {
    t: 'split', board: board().id, id: b.id,
    fromText: full, firstText: before,
    created,
  };
  pushOp(op);
  applyOp(op, 1);
  // 新しい箱の先頭で編集を続ける(切った直後の場面をそのまま書き続けられる)
  const nb = boxById(board(), created[0].id);
  const nel = $('box' + created[0].id);
  if (nb && nel) {
    select(nb.id);
    ensureVisible(nb);
    startEdit(nb, nel, { atStart: true });
  }
  return true;
}

// ================= キーボード操作(移動・新規・集中) =================
// 読み順(結合と同じ規則): 全テキストボックスが縦書きなら右→左、それ以外は上→下
function readingOrder(boxes) {
  const texts = boxes.filter(b => b.type === 'text');
  const allVert = texts.length > 0 && texts.every(b => b.vert);
  return [...boxes].sort(allVert
    ? (a, b) => ((b.x + b.w) - (a.x + a.w)) || (a.y - b.y)
    : (a, b) => (a.y - b.y) || (a.x - b.x));
}

// ボックスが画面内に収まるよう、ズームは変えず最小限だけパンする
function ensureVisible(b) {
  const v = board().view, m = 46;
  const x1 = b.x * v.s + v.x, y1 = b.y * v.s + v.y;
  const x2 = (b.x + b.w) * v.s + v.x, y2 = (b.y + b.h) * v.s + v.y;
  const vw = viewport.clientWidth, vh = viewport.clientHeight;
  let dx = 0, dy = 0;
  if (x2 - x1 > vw - m * 2) dx = b.vert ? vw - m - x2 : m - x1; // 幅が収まらない場合は読み始め側
  else if (x1 < m) dx = m - x1;
  else if (x2 > vw - m) dx = vw - m - x2;
  if (y2 - y1 > vh - m * 2) dy = m - y1;
  else if (y1 < m) dy = m - y1;
  else if (y2 > vh - m) dy = vh - m - y2;
  if (dx || dy) animateTo(v.x + dx, v.y + dy, v.s);
}

// Tab / Shift+Tab: 読み順で次・前のボックスへ
function navReadingOrder(dir) {
  const list = readingOrder(board().boxes);
  if (!list.length) return;
  let next;
  if (multiSel.size === 1) {
    const i = list.findIndex(b => b.id === selected);
    next = list[(i + dir + list.length) % list.length];
  } else {
    next = dir > 0 ? list[0] : list[list.length - 1];
  }
  select(next.id);
  ensureVisible(next);
}

// 矢印キー: 方向で隣のボックスへ。未選択なら画面中央にいちばん近いボックスから
const NAV_VEC = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function navSpatial(key) {
  const bs = board().boxes;
  if (!bs.length) return;
  const cx = b => b.x + b.w / 2, cy = b => b.y + b.h / 2;
  const from = multiSel.size === 1 ? boxById(board(), selected) : null;
  if (!from) {
    const c = toWorld(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP);
    let best = null, bestD = Infinity;
    bs.forEach(b => {
      const d = (cx(b) - c.x) ** 2 + (cy(b) - c.y) ** 2;
      if (d < bestD) { bestD = d; best = b; }
    });
    if (best) { select(best.id); ensureVisible(best); }
    return;
  }
  const [vx, vy] = NAV_VEC[key];
  let best = null, bestScore = Infinity;
  bs.forEach(b => {
    if (b.id === from.id) return;
    const dx = cx(b) - cx(from), dy = cy(b) - cy(from);
    const fwd = dx * vx + dy * vy;                       // 進行方向の距離
    if (fwd <= 1) return;                                // その方向に無い
    const side = Math.abs(dx * vy) + Math.abs(dy * vx);  // 直交方向のずれ
    const score = fwd + side * 2;
    if (score < bestScore) { bestScore = score; best = b; }
  });
  if (best) { select(best.id); ensureVisible(best); }
}

// ⌘N: 新しいボックスを作って書き始める。
// 選択中はその続き(横書き=下 / 縦書き=左)に同じ寸法・同じ書字方向で、未選択なら画面中央に。
// 集中モード中は現在の内容を確定し、次のボックスで集中モードを続ける
let lastNewBox = 0;
function newBoxShortcut() {
  const now = Date.now();
  if (now - lastNewBox < 250) return; // メニューとキー入力の二重発火対策
  lastNewBox = now;
  if (!overlayEl.hidden || linkPick || connectFrom !== null) return;
  if (!searchEl.hidden) closeSearch();
  const after = (prev, edit) => {
    const gap = 24;
    const isText = prev.type === 'text';
    const w = isText ? prev.w : 260, h = isText ? prev.h : 180;
    const vert = isText && prev.vert;
    return addBox(
      vert ? prev.x - w - gap : prev.x,
      vert ? prev.y : prev.y + prev.h + gap,
      { edit, w, h, vert });
  };
  if (focusTarget) {
    const prev = focusTarget.b;
    closeFocus({ resume: false });
    const nb = after(prev, false);
    openFocus(nb, $('box' + nb.id));
    return;
  }
  if (editing != null) document.activeElement?.blur();
  const sel = selected != null ? boxById(board(), selected) : null;
  let nb;
  if (sel) {
    nb = after(sel, true);
  } else {
    const p = toWorld(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP);
    nb = addBox(p.x - 130, p.y - 90);
  }
  ensureVisible(nb);
}

// ⌘Enter: 集中モードの開始/終了(編集中または選択中のテキストボックスが対象)
function toggleFocusShortcut() {
  if (focusTarget) { closeFocus(); return; }
  if (!overlayEl.hidden || linkPick || connectFrom !== null) return;
  const id = editing != null ? editing : selected;
  if (id == null) return;
  const b = boxById(board(), id);
  if (!b || b.type === 'image') return;
  // 編集の途中なら、そのカーソル位置を集中モードへ持ち込む(戻るときも同じ位置で編集を再開する)
  let caret = null, resume = false;
  if (editing != null) {
    caret = caretOffsetIn($('box' + b.id)?.querySelector('.content'));
    resume = true;
    document.activeElement?.blur();
  }
  if (!searchEl.hidden) closeSearch();
  openFocus(b, $('box' + b.id), { caret, resume });
}

// ================= フローティングツールバー =================
const tbVert = $('tbVert'), tbVertAll = $('tbVertAll'), tbDel = $('tbDel');
let delArmed = 0, delArmedKey = null; // アームは選択集合に紐づける(選択が変わったら無効)

const selKey = () => [...multiSel].sort((a, b) => a - b).join(',');

function disarmDelete() {
  delArmed = 0;
  delArmedKey = null;
  tbDel.classList.remove('armed');
}

// 縦書きの操作(ツールバーの「縦」/ 複数選択の一括切替 / ⚙ のボード全体 / 集中モードの切替)を隠すか:
// 英語で書く人には不要なので、英語 UI では settings.showVertical がオンのときだけ出す。日本語 UI では常に出す。
// 表示そのものは変えない(縦書きの箱は英語 UI でも縦書きのまま。保存・読み込みも不変)
const vertHidden = () => lang === 'en' && !settings.showVertical;
function applyVertical() {
  updateToolbar();
  if (focusTarget) focusRefresh();
}

function updateToolbar() {
  const multi = multiSel.size > 1; // 複数選択時は「N個選択 + 削除」のみ表示 (#2)
  const b = !multi && selected != null ? boxById(board(), selected) : null;
  if ((!b && !multi) || editing != null || connectFrom != null || linkPick || focusTarget) {
    tb.hidden = true;
    tbAnchor = null;
    disarmDelete();
    return;
  }
  if (delArmedKey !== null && delArmedKey !== selKey()) disarmDelete();
  tb.classList.toggle('multi', multi);
  if (multi) {
    $('tbCount').textContent = t('selCount', multiSel.size);
    const texts = [...multiSel].map(id => boxById(board(), id)).filter(b => b?.type === 'text');
    // 結合はテキストボックスが2つ以上選ばれているときだけ
    $('tbMerge').hidden = texts.length < 2;
    // 縦横の一括切替はテキストボックスがあるときだけ。ラベルは「これから適用する向き」(全部縦書きなら横へ、それ以外は縦へ)
    tbVertAll.hidden = !texts.length || vertHidden();
    const toVert = !texts.every(b => b.vert);
    tbVertAll.textContent = t(toVert ? 'vtAllVert' : 'vtAllHorz');
    tbVertAll.title = t(toVert ? 'vtAllVertT' : 'vtAllHorzT');
  } else {
    const isImg = b.type === 'image';
    tbVert.hidden = isImg || vertHidden();
    $('sepVert').hidden = isImg || vertHidden();
    $('tbFocus').hidden = isImg;
    tbVert.classList.toggle('active', !!b.vert);
    // 次と結合: テキストボックスだけ。読み順で次の箱が無いときは押せない
    const nx = !isImg && nextTextBox(b);
    $('tbMergeNext').hidden = isImg; $('sepMergeNext').hidden = isImg;
    $('tbMergeNext').disabled = !nx;
    $('tbMergeNext').title = t(nx ? 'mergeNextT' : 'mergeNextNone');
  }
  tb.hidden = false;
  positionToolbar();
}

// ツールバーの置き場所。ふだんは選択の下(収まらなければ上、上下とも画面の外なら画面の下端)。
// 右クリックで呼んだときはポインタのそば(tbAnchor)。選択が変わる・表示を動かす・ほかを左クリックする、で元の置き場所に戻る
function anchorToolbar(x, y) {
  tbAnchor = { x, y, key: selKey() };
  positionToolbar();
}
addEventListener('mousedown', (e) => {
  if (tbAnchor && e.button === 0 && !tb.contains(e.target)) { tbAnchor = null; positionToolbar(); }
}, true);
// 選択集合全体のバウンディングボックス基準で配置(単独選択も同じ式に含まれる)
function positionToolbar() {
  if (tb.hidden || !multiSel.size) return;
  if (tbAnchor && tbAnchor.key !== selKey()) tbAnchor = null;
  if (tbAnchor) {
    const w = tb.offsetWidth, h = tb.offsetHeight;
    let top = tbAnchor.y + 14;                                  // ポインタのすぐ下
    if (top + h > innerHeight - 10) top = tbAnchor.y - 10 - h;  // 収まらなければポインタの上
    tb.style.left = Math.max(10 + w / 2, Math.min(innerWidth - 10 - w / 2, tbAnchor.x)) + 'px';
    tb.style.top = Math.max(TOP + 6, top) + 'px';
    return;
  }
  const bd = board();
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, found = false;
  multiSel.forEach(id => {
    const b = boxById(bd, id);
    if (!b) return;
    found = true;
    minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
  });
  if (!found) return;
  const v = bd.view;
  const w = tb.offsetWidth, h = tb.offsetHeight;
  let left = (minX + maxX) / 2 * v.s + v.x;
  const boxTop = minY * v.s + v.y + TOP, boxBottom = maxY * v.s + v.y + TOP;
  let top = boxBottom + 12;
  if (top + h > innerHeight - 10) {
    const above = boxTop - 12 - h; // 下に収まらなければ上に反転
    // 上にも収まらない(箱が画面の上下に突き抜けている)ときは、画面の下端に寄せて見えるようにする。箱が画面に無いときは追いかけない
    top = above >= TOP + 6 ? above : (boxTop < innerHeight && boxBottom > TOP ? innerHeight - 10 - h : above);
  }
  left = Math.max(10 + w / 2, Math.min(innerWidth - 10 - w / 2, left));
  tb.style.left = left + 'px';
  tb.style.top = top + 'px';
}

tb.addEventListener('mousedown', (e) => e.preventDefault()); // 選択解除やフォーカス移動を防ぐ

tbVert.addEventListener('click', () => {
  const b = boxById(board(), selected); if (!b) return;
  pushOp({ t: 'vert', board: board().id, id: b.id, from: b.vert, to: !b.vert });
  b.vert = !b.vert;
  applyBoxAppearance($('box' + b.id), b);
  updateToolbar();
  markDirty();
});

$('tbConn').addEventListener('click', () => { if (selected != null) startConnect(selected); });

$('tbLink').addEventListener('click', (e) => {
  const b = boxById(board(), selected); if (!b) return;
  const el = $('box' + b.id);
  const items = boards.filter((_, i) => i !== cur).map(bd => ({
    label: '⧉ ' + bd.name,
    check: b.link === bd.id,
    action: () => {
      if (b.link === bd.id) return;
      pushOp({ t: 'link', board: board().id, id: b.id, from: b.link, to: bd.id });
      b.link = bd.id;
      updateBadge(el, b);
      markDirty();
      hint(t('linkedTo', bd.name));
    }
  }));
  if (!items.length) items.push({ label: t('noTarget'), cls: 'muted' });
  items.push({ label: t('linkToBox'), action: () => startLinkPick(b) });
  if (b.link !== null) items.push({
    label: t('unlink'), cls: 'off',
    action: () => {
      pushOp({ t: 'link', board: board().id, id: b.id, from: b.link, to: null });
      b.link = null;
      updateBadge(el, b);
      markDirty();
    }
  });
  const r = e.currentTarget.getBoundingClientRect();
  showMenu(r.left, r.bottom + 8, items);
});

$('tbFocus').addEventListener('click', () => {
  const b = boxById(board(), selected); if (!b || b.type === 'image') return;
  openFocus(b, $('box' + b.id));
});

$('tbMerge').addEventListener('click', () => mergeSelection());
$('tbMergeNext').addEventListener('click', () => { const b = boxById(board(), selected); if (b) mergeWithNext(b); });

$('tbArrange').addEventListener('click', () => arrangeSelection());
tbVertAll.addEventListener('click', () => toggleVertSelection());

tbDel.addEventListener('click', () => {
  const bd = board();
  const targets = [...multiSel].map(id => boxById(bd, id)).filter(Boolean);
  if (!targets.length) return;
  const hasContent = targets.some(x => x.type === 'image' || x.text.trim());
  const key = selKey();
  if (hasContent && (delArmedKey !== key || Date.now() - delArmed > 2500)) {
    delArmed = Date.now();
    delArmedKey = key;
    tbDel.classList.add('armed');
    hint(t('delAgain'));
    setTimeout(() => { if (Date.now() - delArmed >= 2400) disarmDelete(); }, 2600);
    return;
  }
  disarmDelete();
  deleteSelection();
});

// ================= 画像挿入 =================
// 画像は data URI として原稿(data.json / .bwt)に埋め込まれる。原寸のまま入れると
// 「保存のたびに全体を書き直す」「5分ごとに30世代コピーする」設計と噛み合わず肥大化するため、
// 取り込み時に長辺 1600px・JPEG 85% 相当まで整える(写真1枚 ≒ 1.5MB → 約220KB)。
// 執筆の資料写真としては十分な解像度で、20枚程度なら体感の劣化はない。
const MAX_IMG_SIDE = 1600;
const IMG_QUALITY = 0.85;
const KEEP_AS_IS_BYTES = 300 * 1024; // 元から小さい画像は再エンコードしない(スクショの劣化を防ぐ)

const readAsDataURL = (file) => new Promise((resolve, reject) => {
  const rd = new FileReader();
  rd.onerror = () => reject(new Error('read failed'));
  rd.onload = () => resolve(rd.result);
  rd.readAsDataURL(file);
});

// デコードした画像を得る。createImageBitmap は base64 を経由しないぶん速いが、
// 対応形式が狭い環境もあるので <img> 経由にフォールバックする
async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file); }
    catch (e) { /* フォールバックへ */ }
  }
  const src = await readAsDataURL(file);
  return await new Promise((resolve, reject) => {
    const im = new Image();
    im.onerror = () => reject(new Error('decode failed'));
    im.onload = () => resolve(im);
    im.src = src;
  });
}

// 画像ファイルを表示用に整えて { src, w, h } を返す
async function normalizeImage(file) {
  // 元から小さい画像は一切加工しない(スクリーンショットの劣化を防ぐ)
  if (file.size <= KEEP_AS_IS_BYTES) {
    const src = await readAsDataURL(file);
    const dim = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onerror = () => reject(new Error('decode failed'));
      im.onload = () => resolve({ w: im.width, h: im.height });
      im.src = src;
    });
    if (Math.max(dim.w, dim.h) <= MAX_IMG_SIDE) return { src, ...dim };
  }
  const im = await decodeImage(file);
  const side = Math.max(im.width, im.height);
  const sc = Math.min(1, MAX_IMG_SIDE / side);
  const cw = Math.max(1, Math.round(im.width * sc));
  const ch = Math.max(1, Math.round(im.height * sc));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0, cw, ch);
  im.close?.(); // ImageBitmap は明示的に解放する
  // 元が JPEG なら写真確定 = 透過なし・PNG が小さくなる余地もないので、判定と PNG 化を省く
  // (大きな写真では PNG エンコードだけで数百 ms かかるため)
  const isPhoto = file.type === 'image/jpeg';
  let hasAlpha = false;
  if (!isPhoto) {
    try {
      const px = g.getImageData(0, 0, cw, ch).data;
      for (let i = 3; i < px.length; i += 4) { if (px[i] < 255) { hasAlpha = true; break; } }
    } catch (e) { hasAlpha = true; } // 判定できないときは安全側(可逆)に倒す
  }
  let out;
  if (hasAlpha) {
    out = c.toDataURL('image/png');
  } else if (isPhoto) {
    out = c.toDataURL('image/jpeg', IMG_QUALITY);
  } else {
    // JPEG 以外(スクリーンショットや図)は文字がにじまない PNG を優先する。
    // ただし PNG で極端に膨らむ場合(実質は写真)は JPEG に落とす
    const jpg = c.toDataURL('image/jpeg', IMG_QUALITY);
    const png = c.toDataURL('image/png');
    out = png.length <= jpg.length * 2 ? png : jpg;
  }
  return { src: out, w: cw, h: ch };
}

// 画像ファイル群を指定のワールド座標に挿入する(複数可・1アンドゥ単位)
async function insertImageFiles(files, at) {
  const list = [...files].filter(f => f.type.startsWith('image/'));
  if (!list.length) return;
  const results = [];
  let failed = 0;
  for (const f of list) {
    try { results.push(await normalizeImage(f)); }
    catch (e) { console.error('image insert failed', f.name, e); failed++; }
  }
  if (failed) hint(t('imgErr'), 3500);
  if (!results.length) return;
  const bd = board(); // 変換を待つ間にボードが変わりうるので、確定後の現在ボードへ入れる
  // 表示サイズを先に決めて、複数枚は重ならないよう左から順に並べる
  const sized = results.map(r => {
    const sc = Math.min(1, 380 / r.w, 380 / r.h);
    return { src: r.src, w: Math.max(80, Math.round(r.w * sc)), h: Math.max(60, Math.round(r.h * sc)) };
  });
  const totalW = sized.reduce((s, r) => s + r.w, 0) + FLOW_GAP * (sized.length - 1);
  let x = at.x - totalW / 2; // 全体が挿入位置の中心にくるように
  const added = [];
  sized.forEach(r => {
    const b = {
      id: uid++, type: 'image', src: r.src,
      x, y: at.y - r.h / 2, w: r.w, h: r.h,
      text: '', title: '', vert: false, color: 'none', link: null,
    };
    x += r.w + FLOW_GAP;
    bd.boxes.push(b);
    if (board() === bd) world.appendChild(createBoxEl(b));
    added.push(b);
  });
  if (added.length === 1) {
    pushOp({ t: 'add', board: bd.id, box: clone(added[0]), conns: [] });
  } else {
    pushOp({ t: 'addmulti', board: bd.id, items: added.map(b => ({ box: clone(b), conns: [] })) });
    hint(t('imgAdded', added.length));
  }
  if (board() === bd) {
    multiSel.clear();
    added.forEach(b => multiSel.add(b.id));
    syncPrimary();
    syncSelClasses();
    updateToolbar();
  }
  markDirty();
}

const imgInput = $('imgInput');
imgInput.addEventListener('change', () => {
  const files = [...imgInput.files];
  imgInput.value = '';
  if (files.length) insertImageFiles(files, toWorld(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP));
});

// クリップボードからの貼り付け(キャンバス操作中のみ。テキスト編集中は文字の貼り付けを優先)
addEventListener('paste', (e) => {
  if (isEditingContext() || editing != null || focusTarget) return;
  if (!overlayEl.hidden || linkPick || connectFrom !== null) return;
  const files = [...(e.clipboardData?.files ?? [])].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  insertImageFiles(files, toWorld(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP));
});

// ドラッグ&ドロップ(落とした位置に挿入)。
// ドロップ先の点線(.dropping)は、箱の上を通ってウィンドウの外へ抜けると dragleave の target が箱になって消えず残っていた(2026-10-12)。
// → dragenter / dragleave の出入りを数えて 0 で消す。ドラッグ中は mousemove が来ないので、通常のマウス移動が来たら保険で消す
let dropDepth = 0;
const endDropping = () => { dropDepth = 0; viewport.classList.remove('dropping'); };
viewport.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  dropDepth++;
  viewport.classList.add('dropping');
});
viewport.addEventListener('dragover', (e) => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  viewport.classList.add('dropping');
});
viewport.addEventListener('dragleave', () => {
  if (!viewport.classList.contains('dropping')) return;
  dropDepth = Math.max(0, dropDepth - 1);
  if (dropDepth === 0) viewport.classList.remove('dropping');
});
viewport.addEventListener('mousemove', () => { if (viewport.classList.contains('dropping')) endDropping(); });
viewport.addEventListener('drop', (e) => {
  endDropping();
  const files = [...(e.dataTransfer?.files ?? [])].filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  insertImageFiles(files, toWorld(e.clientX, e.clientY));
});

// ================= ボード =================
// タブのドラッグ並べ替え: つかんで横に動かすと差し込み位置の縦線が出て、離すと並べ替わる(moveBoard と同じく順序を保存)。
// クリック(切替)・ダブルクリック(名前変更)・右クリックは従来どおり。4px 動くまではドラッグにしない。
// 4px 以上動いても、並びが変わらない位置で離したらクリックと同じ(そのタブへ切替)。押す手が少しぶれただけで切替が効かなくなるのを防ぐ
let tabDrop = null; // 差し込み位置の縦線
let tabDragJustEnded = false; // ドラッグ直後の click で切り替えないため
function tabDropLine() {
  if (!tabDrop) {
    tabDrop = document.createElement('div');
    tabDrop.id = 'tabDrop';
    document.body.appendChild(tabDrop);
  }
  return tabDrop;
}
function startTabDrag(tab, i, e) {
  if (e.button !== 0 || tab.contentEditable === 'true') return;
  const sx = e.clientX, sy = e.clientY;
  let active = false, target = i; // target = 並べ替え後の位置
  const tabs = () => [...tabsEl.querySelectorAll('.tab')];
  const move = (ev) => {
    if (!active) {
      if (Math.abs(ev.clientX - sx) < 4 && Math.abs(ev.clientY - sy) < 4) return;
      active = true;
      tab.classList.add('dragging');
      document.body.classList.add('tab-dragging');
    }
    // 差し込み位置: ポインタより中心が右にある最初のタブの前(無ければ末尾)。自分を除いた並びで数える
    const others = tabs().filter(t => t !== tab);
    let k = others.length;
    for (let n = 0; n < others.length; n++) {
      const r = others[n].getBoundingClientRect();
      if (ev.clientX < r.left + r.width / 2) { k = n; break; }
    }
    target = k;
    const line = tabDropLine();
    const ref = others[k] || others[others.length - 1];
    const rr = ref ? ref.getBoundingClientRect() : tab.getBoundingClientRect();
    const x = others[k] ? rr.left - 2 : rr.right + 1;
    line.style.left = x + 'px';
    line.style.top = rr.top + 'px';
    line.style.height = rr.height + 'px';
    line.style.display = 'block';
  };
  const up = () => {
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    if (!active) return;
    tab.classList.remove('dragging');
    document.body.classList.remove('tab-dragging');
    if (tabDrop) tabDrop.style.display = 'none';
    tabDragJustEnded = true;
    setTimeout(() => { tabDragJustEnded = false; }, 0);
    if (target === i) { if (i !== cur) switchBoard(i); return; } // 動かさずに離した = クリック扱い(直後の click は上のフラグで捨てるのでここで切り替える)
    const curBoard = boards[cur];
    const [bd] = boards.splice(i, 1);
    boards.splice(target, 0, bd);
    cur = boards.indexOf(curBoard);
    renderTabs();
    markDirty();
  };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
}

function renderTabs() {
  tabsEl.innerHTML = '';
  boards.forEach((bd, i) => {
    const tab = document.createElement('div');
    tab.className = 'tab' + (i === cur ? ' active' : '');
    tab.textContent = bd.name;
    tab.addEventListener('paste', plainPaste); // リネーム中の貼り付けもプレーンテキスト化
    tab.addEventListener('click', () => { if (tabDragJustEnded) return; if (i !== cur && tab.contentEditable !== 'true') switchBoard(i); });
    tab.addEventListener('mousedown', (e) => startTabDrag(tab, i, e));
    const rename = (e) => {
      e.preventDefault();
      if (tab.contentEditable === 'true') return;
      tab.contentEditable = 'true';
      tab.focus();
      const r = document.createRange(); r.selectNodeContents(tab);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      const finish = () => {
        tab.contentEditable = 'false';
        const n = tab.textContent.trim();
        if (n && n !== bd.name) { bd.name = n; markDirty(); }
        renderTabs(); renderBoard();
      };
      tab.addEventListener('blur', finish, { once: true });
      tab.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); tab.blur(); }
      });
    };
    tab.addEventListener('dblclick', rename);
    tab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (tab.contentEditable === 'true') return;
      const items = [
        { label: t('tabRename'), action: () => rename(e) },
        { label: t('tabDup'), action: () => duplicateBoard(i) },
        i > 0
          ? { label: t('tabMoveL'), action: () => moveBoard(i, -1) }
          : { label: t('tabMoveL'), cls: 'muted' },
        i < boards.length - 1
          ? { label: t('tabMoveR'), action: () => moveBoard(i, 1) }
          : { label: t('tabMoveR'), cls: 'muted' },
        boards.length > 1
          ? { label: t('tabDel'), cls: 'off', action: () => deleteBoardFlow(i) }
          : { label: t('tabDel'), cls: 'muted' },
      ];
      showMenu(e.clientX, e.clientY + 6, items);
    });
    tabsEl.appendChild(tab);
  });
}

// ================= ボード操作 (P2-8) =================
function moveBoard(i, d) {
  const j = i + d;
  if (j < 0 || j >= boards.length) return;
  [boards[i], boards[j]] = [boards[j], boards[i]];
  if (cur === i) cur = j;
  else if (cur === j) cur = i;
  renderTabs();
  markDirty();
}

function duplicateBoard(i) {
  const src = boards[i];
  const newId = bid++;
  const idMap = new Map();
  const boxes = src.boxes.map(b => {
    const nb = clone(b);
    idMap.set(b.id, uid);
    nb.id = uid++;
    return nb;
  });
  // 同一ボード内ボックスへのリンクは複製側のボックスへ付け替える
  boxes.forEach(nb => {
    if (nb.link && typeof nb.link === 'object' && nb.link.board === src.id && idMap.has(nb.link.box)) {
      nb.link = { board: newId, box: idMap.get(nb.link.box) };
    }
  });
  const conns = src.conns
    .map(c => ({ a: idMap.get(c.a), b: idMap.get(c.b) }))
    .filter(c => c.a != null && c.b != null);
  boards.splice(i + 1, 0, { id: newId, name: src.name + t('copySuffix'), boxes, conns, view: { ...src.view } });
  switchBoard(i + 1);
  markDirty();
}

// 削除ボードを参照するアンドゥ/戻る履歴を除去する
function filterStacksForBoard(boardId) {
  for (const stack of [undoStack, redoStack]) {
    const kept = stack.filter(op => op.board !== boardId);
    stack.length = 0;
    stack.push(...kept);
  }
  const keptNav = navStack.filter(n => n.board !== boardId);
  navStack.length = 0;
  navStack.push(...keptNav);
  updateBackBtn();
}

async function deleteBoardFlow(i) {
  if (boards.length <= 1) return;
  const bd = boards[i];
  if (bd.boxes.length) {
    const go = await showConfirm(t('boardDelTitle'), t('boardDelBody', bd.name, bd.boxes.length), t('boardDelBtn'));
    if (!go) return;
  }
  // 削除前に現在の状態を保存+強制バックアップ(ボード削除はアンドゥ対象外のため)。
  // 確認文で「バックアップへ保存されます」と約束している以上、保証できなければ削除しない
  if (!(await guardDestructive())) { hint(t('guardErr'), 5000); return; }
  const deletedId = bd.id;
  const oldCur = cur;
  boards.splice(i, 1);
  // リンク切れの扱い: 削除ボードへのボードリンク/ボックスリンクはすべて解除
  boards.forEach(x => x.boxes.forEach(b => {
    if (b.link === deletedId || (b.link && typeof b.link === 'object' && b.link.board === deletedId)) {
      b.link = null;
    }
  }));
  filterStacksForBoard(deletedId);
  let target = oldCur;
  if (i < oldCur) target = oldCur - 1;
  else if (i === oldCur) target = Math.min(i, boards.length - 1);
  switchBoard(target);
  markDirty();
}

function renderBoard() {
  world.querySelectorAll('.box').forEach(x => x.remove());
  board().boxes.forEach(b => world.appendChild(createBoxEl(b)));
  [...multiSel].forEach(id => { if (!boxById(board(), id)) multiSel.delete(id); });
  syncPrimary();
  syncSelClasses();
  if (selected != null) {
    const el = $('box' + selected);
    if (el) el.style.zIndex = ++zTop;
  }
  drawWires();
  applyView({ commit: true });
  fitAllBoxes(); // 全文表示: 描画のたびに内容へフィット(アンドゥ/リドゥ/置換後も一貫)
  updateCounts();
  updateToolbar();
  updateSearchHighlights(); // ボード切替や再描画でも検索中の着色を維持
}

function switchBoard(i, { silent = false } = {}) {
  endConnect();
  closeMenu();
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  multiSel.clear();
  selected = null;
  cur = i;
  renderTabs();
  renderBoard();
  if (!silent) markViewDirty(); // 開いているボードが変わっただけ。保存は急がない(ボードを足す・消す側は自分で markDirty する)
}

$('addBoard').addEventListener('click', () => {
  boards.push(newBoard(t('boardN', boards.length + 1)));
  switchBoard(boards.length - 1);
  markDirty();
});

// ================= ナビゲーション履歴 (P1-5) =================
// リンク/検索でジャンプする直前の「ボード+表示位置」を積み、⌘[ か ← で戻る
const navStack = [];
function updateBackBtn() { $('backBtn').hidden = !navStack.length; }
function pushNav() {
  const v = board().view;
  navStack.push({ board: board().id, view: { x: v.x, y: v.y, s: v.s } });
  if (navStack.length > 50) navStack.shift();
  updateBackBtn();
}
function goBack() {
  while (navStack.length) {
    const n = navStack.pop();
    const i = boards.findIndex(x => x.id === n.board);
    if (i < 0) continue; // ボードが消えていたらさらに前へ
    updateBackBtn();
    if (i !== cur) switchBoard(i);
    animateTo(n.view.x, n.view.y, n.view.s);
    return;
  }
  updateBackBtn();
}
$('backBtn').addEventListener('click', goBack);

// ================= 集中モード =================
const focusEl = $('focus'), focusContent = $('focusContent');
const focusCountEl = $('focusCount'), focusVt = $('focusVt');
let focusTarget = null;

function focusRefresh() {
  focusCountEl.textContent = countMetric(focusTarget.b.text) + t('chars');
  focusVt.textContent = focusTarget.b.vert ? t('toHorz') : t('toVert');
  focusVt.hidden = vertHidden();
  focusEl.classList.toggle('vertical', focusTarget.b.vert);
  scheduleVCaret();
}
// caret: 集中モード側で最初に置くキャレット位置(innerText オフセット。null なら末尾)
// resume: 閉じたときに元のボックスで編集を再開するか(編集の途中から入った場合に true)
function openFocus(b, boxEl, { caret = null, resume = false } = {}) {
  focusTarget = { b, boxEl, resume };
  focusContent.innerText = b.text;
  focusEl.classList.add('open');
  viewport.classList.add('focusing');
  focusRefresh();
  updateToolbar();
  focusContent.focus();
  placeCaretAt(focusContent, caret);
}
// resume=false は「別の箱へ移る」「プロジェクトを置き換える」など、編集再開が不適切な閉じ方
function closeFocus({ resume = true } = {}) {
  if (!focusTarget) return;
  const { b, boxEl, resume: fromEdit } = focusTarget;
  const back = fromEdit && resume;
  const caret = back ? caretOffsetIn(focusContent) : null; // 内容を確定する前に位置を測る
  b.text = focusContent.innerText;
  const content = boxEl.querySelector('.content');
  if (content) content.innerText = b.text;
  updateHead(boxEl, b);
  focusEl.classList.remove('open');
  viewport.classList.remove('focusing');
  focusTarget = null;
  refitAfterEdit(b, boxEl); // 集中モードで増減した分を反映
  updateCounts();
  updateToolbar();
  markDirty();
  // 編集の途中から入った集中モードなら、同じ位置で編集を再開する(⌘Enter で行って戻ってこられる)
  if (back && boxEl.isConnected) startEdit(b, boxEl, { caret });
}
focusContent.addEventListener('paste', plainPaste);
let focusCountTimer = null;
focusContent.addEventListener('input', () => {
  if (!focusTarget) return;
  focusTarget.b.text = focusContent.innerText;
  clearTimeout(focusCountTimer);
  focusCountTimer = setTimeout(() => {
    if (focusTarget) focusCountEl.textContent = countMetric(focusTarget.b.text) + t('chars');
  }, 200);
  markDirty();
});
focusVt.addEventListener('click', () => {
  if (!focusTarget) return;
  const { b, boxEl } = focusTarget;
  pushOp({ t: 'vert', board: board().id, id: b.id, from: b.vert, to: !b.vert });
  b.vert = !b.vert;
  applyBoxAppearance(boxEl, b);
  focusRefresh();
  markDirty();
  focusContent.focus();
});
$('focusClose').addEventListener('click', closeFocus);

// ================= 縦書きのクリック位置の補正 =================
// WebKit は行と行のあいだの余白を、すべて「次の行」(縦書きでは左隣の行)の当たり判定にする。文字の少し左を押すと
// 隣の行へカーソルが飛び、段落の最後の行なら左の空行の先頭へ飛ぶ。行間の広い集中モードで特に目立つ。
// そこで、クリック点にいちばん近い行を選び直す: 余白の半分だけ左右にずらした点でも当たり判定を取り、
// 行までの距離が短い候補があればそちらを返す(無ければ null = WebKit の結果のまま)。
function nearestLineCaret(el, x, y) {
  const cs = getComputedStyle(el);
  if (!cs.writingMode.startsWith('vertical')) return null;
  const scale = el.offsetHeight ? el.getBoundingClientRect().height / el.offsetHeight : 1; // キャンバスの箱は拡大縮小されている
  const pitch = parseFloat(cs.lineHeight) * scale;
  const r = document.createRange();
  const charRect = (n, o) => { r.setStart(n, o); r.setEnd(n, o + 1); const q = r.getBoundingClientRect(); return q.width ? q : null; };
  // カーソル位置が画面のどこに当たるか。折り返しの境目は「前の行の末尾」と「次の行の先頭」の 2 通りある(up = 前の行の末尾)
  const spots = (c) => {
    const n = c.startContainer, o = c.startOffset, out = [];
    if (n.nodeType === Node.TEXT_NODE) {
      if (o < n.length) { const q = charRect(n, o); if (q) out.push({ l: q.left, r: q.right, cy: q.top, up: false }); }
      if (o > 0) { const q = charRect(n, o - 1); if (q) out.push({ l: q.left, r: q.right, cy: q.bottom, up: true }); }
    } else {
      const next = n.childNodes[o], ch = next || n.childNodes[o - 1]; // 空行(<br>)や末尾
      if (ch) {
        const q = ch.nodeType === Node.TEXT_NODE ? (ch.length ? charRect(ch, next ? 0 : ch.length - 1) : null) : ch.getBoundingClientRect();
        if (q) out.push({ l: q.left, r: q.right, cy: (ch.nodeType === Node.TEXT_NODE && !next) ? q.bottom : q.top, up: false });
      }
    }
    return out;
  };
  const probe = (px) => {
    const c = document.caretRangeFromPoint(px, y);
    if (!c || !el.contains(c.startContainer)) return null;
    const ss = spots(c);
    const wrap = ss.length === 2 && Math.abs(ss[0].l - ss[1].l) > 1; // 2 通りが別の行 = 折り返しの境目
    let best = null;
    for (const s of ss) {
      const dx = x < s.l ? s.l - x : x > s.r ? x - s.r : 0, dy = Math.abs(y - s.cy);
      if (!best || dx < best.dx - 0.5 || (Math.abs(dx - best.dx) <= 0.5 && dy < best.dy)) best = { dx, dy, s, c, atLineEnd: wrap && s.up };
    }
    return best;
  };
  const base = probe(x);
  if (!base) return null;
  const gap = pitch - (base.s.r - base.s.l); // 行間の余白(行送り − 文字の箱の幅)
  if (!(gap > 2)) return null;
  let best = base;
  for (const px of [x + gap / 2, x - gap / 2]) {
    const k = probe(px);
    if (k && (k.dx < best.dx - 1 || (Math.abs(k.dx - best.dx) <= 1 && k.dy < best.dy - 1))) best = k;
  }
  if (best === base) return null;
  // 行が決まったら、その行の真ん中で取り直す(行の端ぎりぎりの点は、行は合っていても行末を返すことがある)
  const mid = probe((best.s.l + best.s.r) / 2);
  return mid && mid.dx <= best.dx + 0.5 ? mid : best;
}
// 置き直し。WebKit がカーソルを置いたあとに呼ぶ。範囲選択になっていれば何もしない
function applyLineCaret(el, x, y) {
  const sel = getSelection();
  if (document.activeElement !== el || !sel.isCollapsed) return;
  const fix = nearestLineCaret(el, x, y);
  if (!fix) return;
  const n = fix.c.startContainer, o = fix.c.startOffset;
  if (fix.atLineEnd) {
    // 折り返しの境目: そのまま置くと次の行の先頭に出るので、1 字手前から「行末へ」動かして前の行の末尾に置く
    sel.collapse(n, o - 1);
    sel.modify('move', 'forward', 'lineboundary');
  } else {
    sel.collapse(n, o);
  }
}
// 折り返しの境目(同じ位置が「前の行の末尾」と「次の行の先頭」の 2 か所に当たる)に置かれたとき、クリックに近いほうを
// 自前のカーソル(updateVCaret)に伝える。WebKit もクリックした側の行にカーソルを出すが、どちら側かは JS から読めない
function markLineEnd(el, x) {
  const sel = getSelection(), n = sel.anchorNode, o = sel.anchorOffset;
  vcaretUp = null;
  if (document.activeElement === el && sel.isCollapsed && n && n.nodeType === Node.TEXT_NODE && o > 0 && o < n.length) {
    const r = document.createRange();
    const rect = (i) => { r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect(); };
    const a = rect(o - 1), b = rect(o);
    const d = (q) => (x < q.left ? q.left - x : x > q.right ? x - q.right : 0);
    if (a.width && b.width && Math.abs(a.left - b.left) > 1 && d(a) < d(b)) vcaretUp = { n, o };
  }
  scheduleVCaret();
}
// 本文(箱の編集中 / 集中モード)の単純なクリックだけが対象。ダブルクリックや Shift クリックには手を出さない。
// ボタンを押したときと離したときの 2 回見る: 押している間に手が 1〜2px 動くと WebKit が元の位置へ戻すため。
// ドラッグの範囲選択は WebKit のまま(始点は置き直さない)
let lineCaretEl = null;
addEventListener('mousedown', (e) => {
  lineCaretEl = null;
  if (e.button !== 0 || e.detail !== 1 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
  const el = e.target.closest?.('[contenteditable="true"]');
  if (!el || (el !== focusContent && !el.classList.contains('content'))) return;
  lineCaretEl = el;
  const { clientX: x, clientY: y } = e;
  setTimeout(() => { applyLineCaret(el, x, y); markLineEnd(el, x); }, 0);
});
addEventListener('mouseup', (e) => {
  const el = lineCaretEl;
  lineCaretEl = null;
  if (!el || e.button !== 0) return;
  const { clientX: x, clientY: y } = e;
  setTimeout(() => { applyLineCaret(el, x, y); markLineEnd(el, x); }, 0);
});

// ================= 縦書きのカーソルを自前で描く(WebKit) =================
// WebKit は縦書きの 2 行目以降で、点滅するカーソルを本来より下に描くことがある(その行が何行目かに比例した下限がかかる。
// 文字の入る位置は正しく、線の描画だけがずれる。WebKit Bug 283620 / 310592、macOS 26.6 で確認)。
// クリックした場所と線の出る場所が合わなくなるので、縦書きの本文では標準のカーソルを透明にし(styles.css の html.vcaret)、
// 選択位置の前後の文字の箱から求めた場所に自前の線を描く。線は本文と同じ入れ物(集中モードはスクロール領域、
// キャンバスは箱)に入れるので、スクロールや拡大縮小にはそのまま付いていく。
const VCARET = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)|Edg\//.test(navigator.userAgent);
const vcaretEl = document.createElement('div');
vcaretEl.id = 'vcaret';
let vcaretUp = null;   // 折り返しの境目を「前の行の末尾」に見せる位置 { n, o }(クリックの補正が置いたときだけ)
let vcaretKey = '', vcaretTimer = 0, vcaretTick = 0;
if (VCARET) document.documentElement.classList.add('vcaret');

// 選択位置(n, o)が画面のどこか。{ l, w, y } = 行の左端・行の幅・線の高さ(画面座標)
function vcaretSpot(el, n, o) {
  const r = document.createRange();
  const rect = (a, i) => { r.setStart(a, i); r.setEnd(a, i + 1); const q = r.getBoundingClientRect(); return q.width ? q : null; };
  const skip = (c, back) => { while (c && c.nodeType === Node.TEXT_NODE && !c.length) c = back ? c.previousSibling : c.nextSibling; return c; };
  for (let guard = 0; guard < 40; guard++) {
    if (n.nodeType === Node.TEXT_NODE) {
      const up = vcaretUp && vcaretUp.n === n && vcaretUp.o === o && o > 0;
      const next = o < n.length ? rect(n, o) : null, prev = o > 0 && n.data[o - 1] !== '\n' ? rect(n, o - 1) : null;
      if (next && !(up && prev)) return { l: next.left, w: next.width, y: next.top };
      if (prev) return { l: prev.left, w: prev.width, y: prev.bottom };
      if (n.length) return null;
      o = Array.prototype.indexOf.call(n.parentNode.childNodes, n); n = n.parentNode; // 空の文字ノード
      continue;
    }
    const next = skip(n.childNodes[o], false);
    if (next) {
      if (next.nodeName === 'BR') { const q = next.getBoundingClientRect(); return { l: q.left, w: q.width, y: q.top }; }
      n = next; o = 0; continue;
    }
    const prev = skip(n.childNodes[o - 1], true);
    if (prev) {
      if (prev.nodeName === 'BR') { const q = prev.getBoundingClientRect(); return { l: q.left, w: q.width, y: q.top }; }
      n = prev; o = prev.nodeType === Node.TEXT_NODE ? prev.length : prev.childNodes.length; continue;
    }
    // 中身のない本文: 1 行目の頭
    const q = n.getBoundingClientRect(), cs = getComputedStyle(n);
    const k = n.offsetHeight ? q.height / n.offsetHeight : 1;
    const w = parseFloat(cs.fontSize) * 1.42 * k, lh = (parseFloat(cs.lineHeight) || w / k) * k;
    return { l: q.right - (parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth)) * k - (lh + w) / 2, w, y: q.top + (parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth)) * k };
  }
  return null;
}
// いま縦書きの本文にカーソルがあるかを、アプリ本体に知らせる(macOS の日本語入力が変換候補の窓を縦書き用に置くため。
// WebKit はこれを日本語入力に伝えない。src-tauri の mac_vertical_input)
let vinputSent = null;
function tellVerticalInput(on) {
  if (!TAURI || !IS_MAC || on === vinputSent) return;
  vinputSent = on;
  TAURI.core.invoke('set_vertical_input', { vertical: on }).catch(() => {});
}
function updateVCaret() {
  vcaretTimer = 0;
  const hide = (keepTick) => { if (vcaretKey) { vcaretEl.style.display = 'none'; vcaretKey = ''; } if (!keepTick) { clearInterval(vcaretTick); vcaretTick = 0; } };
  const el = document.activeElement, sel = getSelection();
  if (!el || !el.isContentEditable || (el !== focusContent && !el.classList.contains('content')) || !document.hasFocus()) { tellVerticalInput(false); return hide(); }
  if (!vcaretTick) vcaretTick = setInterval(scheduleVCaret, 500); // 縦横の切り替えや字の大きさの変更など、合図のない変化を拾う
  const cs = getComputedStyle(el);
  const vertical = cs.writingMode.startsWith('vertical');
  tellVerticalInput(vertical);
  if (!vertical) return hide(true);
  if (!sel.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return hide(true);
  if (vcaretUp && (vcaretUp.n !== sel.anchorNode || vcaretUp.o !== sel.anchorOffset)) vcaretUp = null;
  const s = vcaretSpot(el, sel.anchorNode, sel.anchorOffset);
  const host = el === focusContent ? el.parentNode : el.closest('.box');
  if (!s || !host) return hide(true);
  const clip = el.getBoundingClientRect();
  if (s.y < clip.top - 1 || s.y > clip.bottom + 1 || s.l + s.w < clip.left || s.l > clip.right) return hide(true); // 箱の中でスクロールして隠れた位置
  const hr = host.getBoundingClientRect(), k = host.offsetWidth ? hr.width / host.offsetWidth : 1;
  const x = (s.l - hr.left) / k - host.clientLeft + host.scrollLeft, y = (s.y - hr.top) / k - host.clientTop + host.scrollTop;
  const key = [Math.round(x * 2), Math.round(y * 2), Math.round(s.w / k * 2), cs.color].join();
  if (key === vcaretKey && vcaretEl.parentNode === host) return;
  vcaretKey = key;
  if (vcaretEl.parentNode !== host) host.appendChild(vcaretEl);
  const st = vcaretEl.style;
  st.left = x + 'px'; st.top = (y - 1) + 'px'; st.width = (s.w / k) + 'px'; st.background = cs.color;
  st.display = 'block';
  st.animation = 'none'; void vcaretEl.offsetWidth; st.animation = ''; // 動かした直後は点けたままにして、そこから点滅を始める
}
function scheduleVCaret() {
  if (!VCARET || vcaretTimer) return;
  vcaretTimer = setTimeout(updateVCaret, 0);
}

// ================= 縦書きの矢印キー(WebKit) =================
// WebKit は縦書きでも矢印キーを横書きのまま解釈する(↓ で左隣の行へ、→ で行の中を下へ)。しかも行を移るとき、
// 行の中の高さを保たない(macOS 26.6 で確認)。見た目どおりに動かす: ↑↓ = 行の中を 1 字、←→ = 隣の行の同じ高さ。
// ⌥ は語 / 段落、⌘ は行の端 / 文書の端(横書きの対応を 90 度回したもの)。⇧ は範囲選択。変換中は日本語入力に任せる。
let varrowGoal = null; // 行を続けて移るあいだ保つ高さ { n, o, y }(画面座標)
// 位置(n, o)が出うる場所。折り返しの境目は「次の行の先頭」と「前の行の末尾」の 2 通り
function vcaretSpots(el, n, o) {
  const keep = vcaretUp;
  vcaretUp = null; const a = vcaretSpot(el, n, o);
  vcaretUp = { n, o }; const b = vcaretSpot(el, n, o);
  vcaretUp = keep;
  if (!a) return [];
  return b && Math.abs(b.l - a.l) > 1 ? [{ ...a, up: false }, { ...b, up: true }] : [{ ...a, up: false }];
}
// 集中モード: カーソルのある行が見えるところまで横にスクロールする
function revealVCaret(el, s) {
  if (el !== focusContent || !s) return 0;
  const sc = el.parentNode, q = sc.getBoundingClientRect(), m = 24;
  const d = s.l < q.left + m ? s.l - (q.left + m) : s.l + s.w > q.right - m ? s.l + s.w - (q.right - m) : 0;
  if (!d) return 0;
  const before = sc.scrollLeft;
  sc.scrollLeft += d;
  return sc.scrollLeft - before;
}
// 処理したら true
function verticalArrow(e) {
  const d = { ArrowDown: ['forward', false], ArrowUp: ['backward', false], ArrowLeft: ['forward', true], ArrowRight: ['backward', true] }[e.key];
  if (!d || e.isComposing || e.keyCode === 229 || e.ctrlKey) return false;
  const el = document.activeElement;
  if (!el || !el.isContentEditable || (el !== focusContent && !el.classList.contains('content'))) return false;
  if (!getComputedStyle(el).writingMode.startsWith('vertical')) return false;
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.focusNode)) return false;
  e.preventDefault();
  const [dir, line] = d, alter = e.shiftKey ? 'extend' : 'move';
  const goal = varrowGoal;
  varrowGoal = null;
  const from = vcaretSpot(el, sel.focusNode, sel.focusOffset); // vcaretUp を消す前に(いま見えている側の行)
  vcaretUp = null;
  // 折り返しの境目に置く。up = 前の行の末尾に見せる
  const place = (n, o, up) => {
    if (alter === 'extend') { sel.extend(n, o); return; }
    if (up && n.nodeType === Node.TEXT_NODE && o > 0) {
      sel.collapse(n, o - 1);
      sel.modify('move', 'forward', 'lineboundary');
      vcaretUp = { n: sel.focusNode, o: sel.focusOffset };
    } else sel.collapse(n, o);
  };
  if (!line) {
    sel.modify(alter, dir, e.metaKey ? 'lineboundary' : e.altKey ? 'word' : 'character');
    // ⌘↓ で折り返した行の末尾に来たら、次の行の先頭ではなく、その行の末尾に線を出す
    if (e.metaKey && dir === 'forward' && sel.isCollapsed && vcaretSpots(el, sel.focusNode, sel.focusOffset).length === 2) vcaretUp = { n: sel.focusNode, o: sel.focusOffset };
  } else if (e.metaKey) {
    sel.modify(alter, dir, 'documentboundary');
  } else if (e.altKey) {
    const n0 = sel.focusNode, o0 = sel.focusOffset;
    sel.modify(alter, dir, 'paragraphboundary');
    if (sel.focusNode === n0 && sel.focusOffset === o0) { sel.modify(alter, dir, 'character'); sel.modify(alter, dir, 'paragraphboundary'); }
  } else if (from) {
    // 隣の行へ。行は WebKit に選ばせ、行の中の高さは自前で合わせる
    const y = goal && goal.n === sel.focusNode && goal.o === sel.focusOffset ? goal.y : from.y;
    sel.modify(alter, dir, 'line');
    // 移った先の行(境目なら、元の行に近いほう)
    let to = null;
    for (const c of vcaretSpots(el, sel.focusNode, sel.focusOffset)) if (Math.abs(c.l - from.l) > 1 && (!to || Math.abs(c.l - from.l) < Math.abs(to.l - from.l))) to = c;
    if (to) {
      to.l -= revealVCaret(el, to);
      const k = el.offsetHeight ? el.getBoundingClientRect().height / el.offsetHeight : 1;
      const c = document.caretRangeFromPoint(to.l + to.w / 2, y + 2 * k);
      const hit = c && el.contains(c.startContainer) ? vcaretSpots(el, c.startContainer, c.startOffset).find(h => Math.abs(h.l - to.l) <= 1) : null;
      if (hit) place(c.startContainer, c.startOffset, hit.up);
      else if (to.up && alter === 'move') place(sel.focusNode, sel.focusOffset, true);
      varrowGoal = { n: sel.focusNode, o: sel.focusOffset, y };
    }
  } else {
    sel.modify(alter, dir, 'line');
  }
  if (sel.isCollapsed) revealVCaret(el, vcaretSpot(el, sel.focusNode, sel.focusOffset));
  scheduleVCaret();
  return true;
}

if (VCARET) {
  tellVerticalInput(false);
  document.addEventListener('selectionchange', scheduleVCaret);
  for (const t of ['input', 'focusin', 'focusout', 'scroll', 'compositionupdate', 'compositionend']) addEventListener(t, scheduleVCaret, true);
  for (const t of ['focus', 'blur', 'resize']) addEventListener(t, scheduleVCaret);
  addEventListener('mousedown', () => { vcaretUp = null; }, true);
  addEventListener('keydown', (e) => { if (verticalArrow(e)) return; if (!['Shift', 'Meta', 'Control', 'Alt', 'CapsLock'].includes(e.key)) { vcaretUp = null; varrowGoal = null; } }, true);
  addEventListener('mousedown', () => { varrowGoal = null; }, true);
}

// ================= 設定 =================
const themeMq = matchMedia('(prefers-color-scheme: dark)');
themeMq.addEventListener('change', () => { if (settings.theme === 'system') applyTheme(); });

function applyTheme() {
  const resolved = settings.theme === 'system' ? (themeMq.matches ? 'dark' : 'light') : settings.theme;
  document.documentElement.dataset.theme = resolved;
}
function applyGrid() {
  viewport.classList.toggle('nogrid', !settings.grid);
}
function applyFontSize() {
  document.documentElement.style.setProperty('--bw-font', settings.fontSize + 'px');
}
function applyLang() {
  lang = settings.lang;
  document.documentElement.lang = lang;
  $('fitBtn').textContent = t('fit'); $('fitBtn').title = t('fitT');
  $('saveWarn').textContent = t('saveWarn'); $('saveWarn').title = t('saveWarnT');
  $('setBtn').title = t('setT');
  $('addBoard').title = t('addBoardT');
  $('backBtn').title = t('backT');
  $('appicon').title = TAURI ? t('libraryT') : '';
  document.querySelectorAll('.box .focusbtn').forEach(x => { x.title = t('focusHere'); });
  searchInput.placeholder = t('searchPh');
  $('replaceInput').placeholder = t('replacePh');
  $('replaceAllBtn').textContent = t('replaceAll');
  $('searchDrag').title = t('searchDragT');
  $('zoomIn').title = t('zoomInT');
  $('zoomOut').title = t('zoomOutT');
  tbVert.textContent = t('vert'); tbVert.title = t('vtT');
  $('tbConn').textContent = t('connect'); $('tbConn').title = t('connectT');
  $('tbLink').textContent = t('link'); $('tbLink').title = t('linkT');
  $('tbFocus').textContent = t('focus'); $('tbFocus').title = t('focusT');
  $('tbMerge').textContent = t('merge'); $('tbMerge').title = t('mergeT');
  $('tbMergeNext').textContent = t('mergeNext');
  $('tbArrange').textContent = t('arrange'); $('tbArrange').title = t('arrangeT');
  tbDel.textContent = t('del'); tbDel.title = t('delT');
  $('focusClose').textContent = t('close'); $('focusClose').title = t('closeT');
  if (focusTarget) focusRefresh();
  else focusVt.textContent = t('toVert');
  applyVertical(); // 言語で縦書きの操作の有無が変わる
  updateCounts();
  if (TAURI) TAURI.core.invoke('set_menu_language', { lang }).catch(console.error);
}

// ライブラリ(ホーム)のウィンドウを前面に(左上の B / ⚙「ライブラリを開く」/ ウィンドウメニュー ⌘⇧L)
function openLibrary() {
  if (!TAURI) return;
  TAURI.core.invoke('show_library_window', { newProject: false }).catch(e => console.error('show library failed', e));
}
// 左上の B: ブラウザ版(体験版)にはライブラリが無いので押せない飾りのまま
if (TAURI) $('appicon').addEventListener('click', () => openLibrary());
else $('appicon').disabled = true;

$('setBtn').addEventListener('click', (e) => {
  const check = (cond) => !!cond;
  const items = [
    { label: t('searchMenu'), action: () => openSearch() },
    { label: t('exportMenu'), action: () => openExportDialog() },
    { label: t('projSave'), action: () => saveProject() },
    { label: t('projSaveAs'), action: () => saveProjectAs() },
    ...(DEMO?.noOpen ? [] : [{ label: t('projNew'), action: () => newProject() }]), // 体験版では「開く」と同様に出さない
    ...(DEMO?.noOpen ? [] : [{ label: t('projOpen'), action: () => openProjectDialog() }]), // 体験版では出さない
    ...(TAURI ? [{ label: t('openLibrary'), action: () => openLibrary() }] : []), // ライブラリ(ホーム)へ。ブラウザ版には無い
    ...(recentProjects.length && !DEMO?.noOpen ? [
      { header: t('recentLabel') },
      ...recentProjects.slice(0, 5).map(p => {
        const name = baseName(p).replace(/\.bwt$/i, '');
        const cps = [...name];
        return {
          label: cps.length > 24 ? cps.slice(0, 24).join('') + '…' : name,
          action: () => openRecent(p),
        };
      }),
    ] : []),
    { label: t('restoreMenu'), action: () => openRestoreDialog() },
    { label: t('insertImage'), action: () => imgInput.click() },
    { label: t('aiGuideMenu'), action: () => copyAiGuide() },
    { label: t('kbMenu'), action: () => openShortcutsDialog() },
    ...(vertHidden() ? [] : [
      { label: t('boardVert'), action: () => setBoardVert(true) },
      { label: t('boardHorz'), action: () => setBoardVert(false) },
    ]),
    { label: t('gridShow'), check: settings.grid, action: () => { settings.grid = !settings.grid; applyGrid(); saveSettings(); } },
    { label: t('headShow'), check: settings.headOnZoomOut, action: () => { settings.headOnZoomOut = !settings.headOnZoomOut; applyHead(); saveSettings(); } },
    // 英語 UI だけ: 縦書きの操作を出す(日本語 UI では常に出るので項目も出さない)
    ...(lang === 'en' ? [{ label: t('showVertical'), check: settings.showVertical, action: () => { settings.showVertical = !settings.showVertical; applyVertical(); saveSettings(); } }] : []),
    { header: t('fontLabel') },
    { label: t('fontS'), check: check(settings.fontSize === 13), action: () => setFontSize(13) },
    { label: t('fontM'), check: check(settings.fontSize === 15), action: () => setFontSize(15) },
    { label: t('fontL'), check: check(settings.fontSize === 17), action: () => setFontSize(17) },
    { label: t('fontXL'), check: check(settings.fontSize === 19), action: () => setFontSize(19) },
    { header: t('themeLabel') },
    { label: t('themeLight'), check: check(settings.theme === 'light'), action: () => setTheme('light') },
    { label: t('themeDark'), check: check(settings.theme === 'dark'), action: () => setTheme('dark') },
    { label: t('themeSystem'), check: check(settings.theme === 'system'), action: () => setTheme('system') },
    { header: t('langLabel') },
    { label: '日本語', check: check(settings.lang === 'ja'), action: () => setLang('ja') },
    { label: 'English', check: check(settings.lang === 'en'), action: () => setLang('en') },
  ];
  const r = e.currentTarget.getBoundingClientRect();
  showMenu(r.right, r.bottom + 8, items, { alignRight: true });
});
// 設定は全ウィンドウで共有(Tauri: settings.json。保存すると他のウィンドウにも settings-changed で届く)。
// 状態(.bwt / data.json)にも形式維持のため埋め込むので markDirty も行う
function saveSettings() {
  markDirty();
  if (!TAURI) return;
  TAURI.core.invoke('save_settings', { data: JSON.stringify(settings) }).catch(e => console.error('settings save failed', e));
}
function setTheme(v) { settings.theme = v; applyTheme(); saveSettings(); }
function setLang(l) { settings.lang = l; applyLang(); saveSettings(); }
function setFontSize(n) {
  settings.fontSize = n;
  applyFontSize();
  fitAllBoxes(); // 文字サイズが変わると必要な高さ/幅も変わる
  saveSettings();
}

// ================= 検索 (P1-4) =================
const searchEl = $('search'), searchInput = $('searchInput'),
      searchResults = $('searchResults'), searchMeta = $('searchMeta'),
      replaceInput = $('replaceInput'), replaceAllBtn = $('replaceAllBtn');
let searchHits = [], searchActive = 0, searchTotal = 0;

function toggleSearch() { searchEl.hidden ? openSearch() : closeSearch(); }

// パネルのドラッグ移動: 位置はアプリ起動中のみ記憶(null = 既定の上部中央)
let searchPos = null;
function applySearchPos() {
  if (searchPos) {
    const w = searchEl.offsetWidth;
    searchPos.x = Math.max(8, Math.min(searchPos.x, innerWidth - w - 8));
    searchPos.y = Math.max(50, Math.min(searchPos.y, innerHeight - 60));
    searchEl.classList.add('moved');
    searchEl.style.left = searchPos.x + 'px';
    searchEl.style.top = searchPos.y + 'px';
  } else {
    searchEl.classList.remove('moved');
    searchEl.style.left = '';
    searchEl.style.top = '';
  }
}
$('searchDrag').addEventListener('mousedown', (e) => {
  e.preventDefault(); // 入力欄のフォーカスを奪わない
  endActiveGesture();
  const r = searchEl.getBoundingClientRect();
  const ox = e.clientX - r.left, oy = e.clientY - r.top;
  searchEl.classList.add('dragging');
  const move = (ev) => {
    searchPos = { x: ev.clientX - ox, y: ev.clientY - oy };
    applySearchPos();
  };
  const up = () => {
    searchEl.classList.remove('dragging');
    removeEventListener('mousemove', move);
    removeEventListener('mouseup', up);
    clearGesture();
  };
  startGesture(up);
  addEventListener('mousemove', move);
  addEventListener('mouseup', up);
});
$('searchDrag').addEventListener('dblclick', () => { searchPos = null; applySearchPos(); });

function openSearch() {
  if (!overlayEl.hidden) return;
  closeMenu();
  document.activeElement?.blur();
  searchEl.hidden = false;
  applySearchPos(); // 移動済みなら前回の位置で開く(画面内に収まるよう調整)
  searchInput.focus();
  searchInput.select();
  runSearchUI();
}
function closeSearch() {
  searchEl.hidden = true;
  searchInput.blur();
  updateSearchHighlights(); // hidden なので全消灯
}
// 大文字小文字を無視した照合用に、長さを変えない範囲でだけ小文字化する。
// 置換で元テキストの位置をそのまま使うため、長さが変わりうる正規化(NFKC等)はしない
const fold = (s) => {
  let out = '';
  for (const ch of s) {
    const lc = ch.toLowerCase();
    out += lc.length === ch.length ? lc : ch;
  }
  return out;
};
// 非重複の全出現位置
function findIndices(hay, q) {
  const out = [];
  let i = hay.indexOf(q);
  while (i >= 0) { out.push(i); i = hay.indexOf(q, i + q.length); }
  return out;
}
function findAll(qRaw) {
  const q = fold(qRaw.trim());
  searchTotal = 0;
  if (!q) return [];
  const out = [];
  for (const bd of boards) {
    for (const b of bd.boxes) {
      if (b.type === 'image' || !b.text) continue;
      const idx = findIndices(fold(b.text), q);
      if (!idx.length) continue;
      searchTotal += idx.length;
      if (out.length < 50) {
        out.push({ bid: bd.id, boxId: b.id, name: bd.name, text: b.text, i: idx[0], len: q.length, n: idx.length });
      }
    }
  }
  return out;
}
// ---- 本文中の一致ハイライト ----
// CSS Custom Highlight API で、現在のボード上の全一致箇所を DOM を変えずに着色する。
// 未対応環境(古い macOS の WKWebView 等)ではハイライトなしで従来どおり動く
const HL_OK = typeof Highlight !== 'undefined' && typeof CSS !== 'undefined' && CSS.highlights;
function updateSearchHighlights() {
  if (!HL_OK) return;
  CSS.highlights.delete('bw-search');
  if (searchEl.hidden) return;
  const q = fold(searchInput.value.trim());
  if (!q) return;
  const ranges = [];
  for (const b of board().boxes) {
    if (b.type === 'image' || !b.text) continue;
    const content = $('box' + b.id)?.querySelector('.content');
    if (!content) continue;
    // 行ごとのテキストノードを個別に走査する(検索語は改行を含めないため行またぎは無い)
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const hay = fold(node.data);
      let i = hay.indexOf(q);
      while (i >= 0) {
        const r = new Range();
        r.setStart(node, i);
        r.setEnd(node, i + q.length);
        ranges.push(r);
        i = hay.indexOf(q, i + q.length);
      }
    }
  }
  if (ranges.length) CSS.highlights.set('bw-search', new Highlight(...ranges));
}

function runSearchUI() {
  searchHits = findAll(searchInput.value);
  searchActive = 0;
  renderSearchResults();
  updateSearchHighlights();
}
function renderSearchResults() {
  searchResults.innerHTML = '';
  const has = searchInput.value.trim().length > 0;
  searchMeta.hidden = !has;
  if (has) searchMeta.textContent = searchTotal ? t('searchHits', searchTotal) : t('searchNone');
  // 置換欄が空のときは無効(空欄=削除の誤爆を防ぐ)
  replaceAllBtn.disabled = !searchTotal || !replaceInput.value;
  searchHits.forEach((h, idx) => {
    const row = document.createElement('div');
    row.className = 'sr' + (idx === searchActive ? ' active' : '');
    const bn = document.createElement('span');
    bn.className = 'srBoard';
    bn.textContent = h.name;
    const sn = document.createElement('span');
    sn.className = 'srSnip';
    let start = Math.max(0, h.i - 10);
    if (start > 0 && /[\uDC00-\uDFFF]/.test(h.text[start])) start--; // サロゲートペアの途中から始めない
    if (start > 0) sn.appendChild(document.createTextNode('…'));
    sn.appendChild(document.createTextNode(h.text.slice(start, h.i)));
    const mk = document.createElement('mark');
    mk.textContent = h.text.slice(h.i, h.i + h.len);
    sn.appendChild(mk);
    let tail = h.text.slice(h.i + h.len, h.i + h.len + 40);
    if (/[\uD800-\uDBFF]$/.test(tail)) tail = h.text.slice(h.i + h.len, h.i + h.len + 41); // ペアの末尾分断を防ぐ
    sn.appendChild(document.createTextNode(tail));
    row.appendChild(bn);
    row.appendChild(sn);
    if (h.n > 1) {
      const cnt = document.createElement('span');
      cnt.className = 'srN';
      cnt.textContent = '×' + h.n;
      row.appendChild(cnt);
    }
    row.addEventListener('mousedown', (e) => e.preventDefault()); // 入力欄のフォーカスを保つ(↓↑を継続して使えるように)
    row.addEventListener('click', () => {
      searchActive = idx;
      renderSearchResults(); // アクティブ行の表示をクリック先に移す
      jumpToHit(idx);
    });
    searchResults.appendChild(row);
  });
}
function jumpToHit(idx) {
  const h = searchHits[idx];
  if (!h) return;
  const bd = boardById(h.bid);
  const b = bd && boxById(bd, h.boxId);
  if (!bd || !b) return;
  pushNav();
  const i = boards.indexOf(bd);
  if (i !== cur) switchBoard(i);
  focusBoxView(b);
  select(b.id);
}
searchInput.addEventListener('input', runSearchUI);
searchInput.addEventListener('keydown', (e) => {
  if (e.isComposing) return; // IME 変換中の Enter/矢印は IME に任せる
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!searchHits.length) return;
    searchActive = (searchActive + (e.key === 'ArrowDown' ? 1 : -1) + searchHits.length) % searchHits.length;
    renderSearchResults();
    searchResults.querySelector('.sr.active')?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    e.preventDefault();
    jumpToHit(searchActive);
  }
});

// ---- 一括置換 ----
// 全ボードを対象に、確認ダイアログを挟んで置換する。1回のアンドゥ(textmulti)で全て戻せる
async function replaceAll() {
  const qDisp = searchInput.value.trim();
  const q = fold(qDisp);
  if (!q) return;
  const r = replaceInput.value;
  if (!r) return; // 空欄での置換(=削除)は行わない
  // この時点の実データで数え直して確認を出す(結果表示後に編集されている可能性があるため)
  let total = 0, boxCount = 0;
  for (const bd of boards) {
    for (const b of bd.boxes) {
      if (b.type === 'image' || !b.text) continue;
      const n = findIndices(fold(b.text), q).length;
      if (n) { total += n; boxCount++; }
    }
  }
  if (!total) { runSearchUI(); return; }
  const go = await showConfirm(t('replaceTitle'), t('replaceBody', qDisp, r, total, boxCount), t('replaceBtn'));
  if (!go) return;
  if (editing != null) document.activeElement?.blur(); // 編集中の内容を確定してから置換
  const items = [];
  let done = 0;
  for (const bd of boards) {
    for (const b of bd.boxes) {
      if (b.type === 'image' || !b.text) continue;
      const idx = findIndices(fold(b.text), q);
      if (!idx.length) continue;
      let out = '', last = 0;
      idx.forEach(i => { out += b.text.slice(last, i) + r; last = i + q.length; });
      out += b.text.slice(last);
      items.push({ board: bd.id, id: b.id, from: b.text, to: out });
      done += idx.length;
    }
  }
  if (!items.length) return;
  const op = { t: 'textmulti', items };
  pushOp(op);
  applyOp(op, 1);
  runSearchUI();
  hint(t('replaceDone', done), 3500);
}
replaceAllBtn.addEventListener('click', replaceAll);
replaceInput.addEventListener('input', () => {
  replaceAllBtn.disabled = !searchTotal || !replaceInput.value;
});
replaceInput.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if (e.key === 'Enter') { e.preventDefault(); if (!replaceAllBtn.disabled) replaceAll(); }
});

// ================= テキスト書き出し (P1-3) =================
const overlayEl = $('overlay'), dialogEl = $('dialog');
let dlg = null;

function openExportDialog() {
  closeDialog(); // 保留中の確認ダイアログがあれば解決してから
  closeMenu();
  closeSearch();
  const selBox = selected != null ? boxById(board(), selected) : null;
  const list = board().boxes.filter(b => b.type === 'text' && b.text.trim());
  dlg = {
    scope: 'board',
    // 既定: 横書きは「左から右」、全部縦書きなら「右から左」(Tab の読み順と同じ判定)
    order: list.length && list.every(b => b.vert) ? 'rl' : 'lr',
    sep: true,
    selBox: (selBox && selBox.type === 'text') ? selBox : null,
    list,
  };
  sortDlgList();
  renderDialog();
  overlayEl.hidden = false;
}
let confirmResolve = null;
function closeDialog() {
  overlayEl.hidden = true;
  dlg = null;
  if (confirmResolve) { const r = confirmResolve; confirmResolve = null; r(false); }
}

// 汎用確認ダイアログ(書き出しダイアログの overlay を流用)
function showConfirm(title, body, okLabel) {
  return new Promise((resolve) => {
    closeDialog(); // 先行するダイアログ/確認を解決してから表示
    dlg = null;
    confirmResolve = resolve;
    dialogEl.innerHTML = '';
    const h = document.createElement('div');
    h.className = 'dlgTitle';
    h.textContent = title;
    const b = document.createElement('div');
    b.className = 'dlgBody';
    b.textContent = body;
    const btns = document.createElement('div');
    btns.className = 'dlgBtns';
    const cancel = document.createElement('button');
    cancel.textContent = t('cancel');
    cancel.addEventListener('click', closeDialog); // resolve(false)
    const ok = document.createElement('button');
    ok.className = 'primary';
    ok.textContent = okLabel;
    ok.addEventListener('click', () => {
      const r = confirmResolve; confirmResolve = null;
      overlayEl.hidden = true;
      r?.(true);
    });
    btns.appendChild(cancel); btns.appendChild(ok);
    dialogEl.appendChild(h); dialogEl.appendChild(b); dialogEl.appendChild(btns);
    overlayEl.hidden = false;
  });
}
// 位置順。上下(または左右)に重なりのある箱は同じ行(列)と見なす: 数ピクセルのずれで順が入れ替わらないように
// 'tb' = 行ごとに上から、行の中は左から / 'lr' = 列ごとに左から、列の中は上から / 'rl' = 列ごとに右から、列の中は上から
function bandsOf(list, axis) {
  const lo = b => axis === 'y' ? b.y : b.x, hi = b => axis === 'y' ? b.y + b.h : b.x + b.w;
  const bands = [];
  [...list].sort((a, b) => lo(a) - lo(b)).forEach(b => {
    const band = bands[bands.length - 1];
    if (band && lo(b) < band.hi) { band.items.push(b); band.hi = Math.max(band.hi, hi(b)); }
    else bands.push({ lo: lo(b), hi: hi(b), items: [b] });
  });
  return bands;
}
function positionOrder(list, mode) {
  if (mode === 'tb') return bandsOf(list, 'y').flatMap(r => r.items.sort((a, b) => (a.x - b.x) || (a.y - b.y)));
  const cols = bandsOf(list, 'x');
  cols.forEach(c => c.items.sort((a, b) => (a.y - b.y) || (a.x - b.x)));
  if (mode === 'rl') cols.reverse(); // 帯は左右に重ならないので、逆順 = 右の列から
  return cols.flatMap(c => c.items);
}
function sortDlgList() {
  if (dlg.order !== 'm') dlg.list = positionOrder(dlg.list, dlg.order);
}
function moveDlgItem(i, d) {
  const j = i + d;
  if (j < 0 || j >= dlg.list.length) return;
  [dlg.list[i], dlg.list[j]] = [dlg.list[j], dlg.list[i]];
  dlg.order = 'm';
  renderDialog();
}
function renderDialog() {
  dialogEl.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'dlgTitle';
  title.textContent = t('exportTitle');
  dialogEl.appendChild(title);

  const addLabel = (txt) => {
    const l = document.createElement('div');
    l.className = 'dlgLabel';
    l.textContent = txt;
    dialogEl.appendChild(l);
  };
  const addRadio = (group, value, label, checked, disabled, onpick) => {
    const row = document.createElement('label');
    row.className = 'dlgRow' + (disabled ? ' disabled' : '');
    const r = document.createElement('input');
    r.type = 'radio'; r.name = group; r.checked = checked; r.disabled = !!disabled;
    r.addEventListener('change', () => onpick(value));
    const s = document.createElement('span');
    s.textContent = label;
    row.appendChild(r); row.appendChild(s);
    dialogEl.appendChild(row);
  };

  addLabel(t('scopeLabel'));
  addRadio('scope', 'board', t('scopeBoard'), dlg.scope === 'board', false,
    v => { dlg.scope = v; renderDialog(); });
  addRadio('scope', 'box', t('scopeBox') + (dlg.selBox ? '：' + snippet(dlg.selBox.text, 10) : ''),
    dlg.scope === 'box', !dlg.selBox, v => { dlg.scope = v; renderDialog(); });

  if (dlg.scope === 'board') {
    addLabel(t('orderLabel'));
    ['tb', 'lr', 'rl'].forEach(k => addRadio('order', k, t('order' + k.toUpperCase()), dlg.order === k, false,
      v => { dlg.order = v; sortDlgList(); renderDialog(); }));
    addRadio('order', 'm', t('orderManual'), dlg.order === 'm', false,
      v => { dlg.order = v; renderDialog(); });

    const list = document.createElement('div');
    list.className = 'dlgList';
    dlg.list.forEach((b, i) => {
      const item = document.createElement('div');
      item.className = 'dlgItem';
      const sn = document.createElement('span');
      sn.className = 'snip';
      sn.textContent = (i + 1) + '. ' + snippet(b.text, 22);
      const up = document.createElement('button');
      up.textContent = '↑'; up.title = t('moveUp');
      up.addEventListener('click', () => moveDlgItem(i, -1));
      const dn = document.createElement('button');
      dn.textContent = '↓'; dn.title = t('moveDown');
      dn.addEventListener('click', () => moveDlgItem(i, 1));
      item.appendChild(sn); item.appendChild(up); item.appendChild(dn);
      list.appendChild(item);
    });
    dialogEl.appendChild(list);
  }

  const sepRow = document.createElement('label');
  sepRow.className = 'dlgRow';
  const cb = document.createElement('input');
  cb.type = 'checkbox'; cb.checked = dlg.sep;
  cb.addEventListener('change', () => { dlg.sep = cb.checked; });
  const cs = document.createElement('span');
  cs.textContent = t('sepBlank');
  sepRow.appendChild(cb); sepRow.appendChild(cs);
  dialogEl.appendChild(sepRow);

  const btns = document.createElement('div');
  btns.className = 'dlgBtns';
  const cancel = document.createElement('button');
  cancel.textContent = t('cancel');
  cancel.addEventListener('click', closeDialog);
  const ok = document.createElement('button');
  ok.className = 'primary';
  ok.textContent = t('exportRun');
  ok.disabled = dlg.scope === 'box' ? !dlg.selBox : !dlg.list.length;
  ok.addEventListener('click', runExport);
  btns.appendChild(cancel); btns.appendChild(ok);
  dialogEl.appendChild(btns);
}
async function runExport() {
  if (!dlg) return;
  const boxes = dlg.scope === 'box' ? [dlg.selBox] : dlg.list;
  if (!boxes.length || !boxes[0]) { hint(t('exportEmpty'), 3200); return; } // ダイアログは開いたまま理由を示す
  const content = boxes.map(b => b.text.replace(/\s+$/u, '')).join(dlg.sep ? '\n\n' : '\n') + '\n';
  const base = dlg.scope === 'box' ? snippet(boxes[0].text, 12).replace(/…$/u, '') : board().name;
  const name = (base || 'export').replace(/[\/\\:*?"<>|]/g, '_') + '.txt';
  closeDialog();
  try {
    const saved = await saveTextFile(name, content);
    if (saved) hint(t('exportDone', saved), 3500);
  } catch (e) {
    console.error('export failed', e);
    // 原因究明できるよう実際のエラー内容も表示する
    hint(t('exportErr') + '：' + String(e?.message ?? e).slice(0, 120), 6000);
  }
}
async function saveTextFile(defaultName, content) {
  if (TAURI) {
    const options = { defaultPath: defaultName, filters: [{ name: 'Text', extensions: ['txt'] }] };
    const path = TAURI.dialog?.save
      ? await TAURI.dialog.save(options)
      : await TAURI.core.invoke('plugin:dialog|save', { options });
    if (!path) return null; // キャンセル
    await TAURI.core.invoke('write_text_file', { path, content });
    return path;
  }
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  a.href = url; a.download = defaultName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return defaultName;
}
overlayEl.addEventListener('mousedown', (e) => { if (e.target === overlayEl) closeDialog(); });

// ================= プロジェクトファイル (.bwt) =================
// 全ボード・接続・リンク・表示位置を丸ごと1ファイルに保存/復元する
const BWT_FILTER = [{ name: 'Bird Writer Project', extensions: ['bwt'] }];

// このウィンドウを .bwt に関連付ける(別名で保存 / 未関連付け main の初回保存)。以後の自動保存はその .bwt へ。
// 最近使った項目にも載せ、タイトルに反映する
async function bindWindow(p) {
  await TAURI.core.invoke('bind_window', { path: p });
  projPath = p;
  noteRecent(p);
  updateTitle();
}
let lastTitle = null;
// タイトル = 関連付いたファイル名(未関連付けは「Bird Writer」)
function updateTitle() {
  const name = projPath ? baseName(projPath).replace(/\.bwt$/i, '') : null;
  renderDocName(name);
  const title = name ? `${name} — Bird Writer` : 'Bird Writer';
  if (title === lastTitle) return; // setTitle の IPC を変化時だけに抑える
  lastTitle = title;
  if (TAURI) {
    try { TAURI.webviewWindow?.getCurrentWebviewWindow?.()?.setTitle(title)?.catch?.(() => {}); }
    catch (e) { console.error('setTitle failed', e); }
  } else {
    document.title = title;
  }
}

// ================= 作品名(上のバー) =================
// 関連付いた .bwt の名前(拡張子なし)を B アイコンの隣に薄く出す。クリックでその場で入力 → Enter で Rust の rename_document
// (同じフォルダ内で rename し、関連付け / session / 最近使った項目 / bookmark / タイトルを付け替える)。Esc で取消。
// 未関連付け(ブラウザ版・体験版)では出さない。ライブラリ側から名前を変えたときは renamed イベントで追従する
const docNameEl = $('docName');
let renameBusy = false;
// 名前が変わった: 関連付けのパスを差し替え、最近使った項目は古いパスを除いてから新しいパスを先頭に
// (Rust 側も recent.json を書き換えるが、こちらの noteRecent が先に走ると古いパスを書き戻してしまう)
function adoptRenamedPath(to) {
  const from = projPath;
  projPath = to;
  recentProjects = recentProjects.filter(x => x !== from && x !== to);
  updateTitle();
  noteRecent(to);
}
function renderDocName(name) {
  const show = !!(TAURI && projPath && name);
  docNameEl.hidden = !show;
  if (!show) { docNameEl.replaceChildren(); return; }
  const btn = document.createElement('button');
  btn.id = 'docNameBtn';
  btn.type = 'button';
  btn.textContent = name;
  btn.title = t('docRenameT');
  docNameEl.replaceChildren(btn);
}
function startDocRename() {
  if (!TAURI || !projPath || renameBusy || docNameEl.hidden || docNameEl.querySelector('input')) return;
  const cur = baseName(projPath).replace(/\.bwt$/i, '');
  const inp = document.createElement('input');
  inp.id = 'docNameInput';
  inp.type = 'text';
  inp.value = cur;
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  docNameEl.replaceChildren(inp);
  inp.focus();
  inp.select();
  let done = false;
  const finish = async (commit) => {
    if (done) return;
    const name = inp.value.trim();
    if (commit && name && name !== cur) {
      inp.disabled = true;
      renameBusy = true;
      try {
        const to = await TAURI.core.invoke('rename_document', { name });
        if (typeof to === 'string' && to) adoptRenamedPath(to);
      } catch (e) {
        const code = String(e?.message ?? e ?? '');
        if (code === 'invalid-name') hint(t('nameInvalid'), 4000);
        else if (code === 'exists') hint(t('nameExists'), 4000);
        else { console.error('rename failed', e); hint(t('renameErr') + '：' + code.slice(0, 120), 6000); }
        renameBusy = false;
        inp.disabled = false;
        inp.focus();
        return;
      }
      renameBusy = false;
    }
    done = true;
    updateTitle(); // 名前の表示とウィンドウのタイトルを揃える(取消ならそのまま)
    renderDocName(projPath ? baseName(projPath).replace(/\.bwt$/i, '') : null);
  };
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation(); // アプリのショートカットに渡さない
    if (e.isComposing) return; // IME 変換中の Enter / Esc は IME に任せる
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  inp.addEventListener('blur', () => { if (!inp.disabled) finish(false); });
}
docNameEl.addEventListener('click', (e) => { if (e.target.closest('#docNameBtn')) startDocRename(); });

// .bwt の既定ファイル名(日付入り)
const defaultProjName = () => t('projDefaultName', new Date().toISOString().slice(0, 10)) + '.bwt';
// 保存ダイアログで .bwt の保存先を選ぶ(Tauri)。キャンセルは null
async function chooseProjectPath(defaultPath) {
  const options = { defaultPath, filters: BWT_FILTER };
  const path = TAURI.dialog?.save
    ? await TAURI.dialog.save(options)
    : await TAURI.core.invoke('plugin:dialog|save', { options });
  return path || null;
}
// .bwt を書き、このウィンドウをそのファイルに関連付ける(Tauri。別名で保存 / 未関連付け main の ⌘S)
async function writeProjectFile(path, content) {
  await TAURI.core.invoke('write_text_file', { path, content });
  await bindWindow(path);
}
// ブラウザ検証用: .bwt をダウンロードとして保存する(関連付けは付かない)
function downloadProjectFile(name, content) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  a.href = url; a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ⌘⇧S: 保存先を選んで書き出し、以後このウィンドウはそのファイルに関連付く(自動保存もそこへ)。
// 戻り値 = 保存先(ブラウザはファイル名)。キャンセル / 失敗は null(失敗はヒント表示済み)
async function saveProjectAs() {
  closeMenu();
  await flushSave();
  const content = serialize(true);
  const name = defaultProjName();
  try {
    if (TAURI) {
      const path = await chooseProjectPath(projPath ?? name);
      if (!path) return null;
      await writeProjectFile(path, content);
      hint(t('projSaved', path), 3500);
      return path;
    }
    downloadProjectFile(name, content);
    hint(t('projSaved', name), 3000);
    return name;
  } catch (e) {
    console.error('project save failed', e);
    if (String(e?.message ?? e).includes('open-elsewhere')) hint(t('projOpenElsewhere'), 4000);
    else hint(t('saveErr') + '：' + String(e?.message ?? e).slice(0, 120), 6000);
    return null;
  }
}

// ⌘S: 関連付いたウィンドウでは「今すぐ書く」(自動保存のデバウンスを待たずに .bwt へフラッシュ)。
// 未関連付け(main の初回 / ブラウザ検証)は「別名で保存」へ
async function saveProject() {
  closeMenu();
  if (!TAURI || projPath == null) return saveProjectAs();
  const ok = await flushSave();
  if (ok) hint(t('projSaved', baseName(projPath)), 2200);
  else hint(t('saveErr'), 4000);
}

// ワークスペースに作品があるか(初期状態 = ボード1枚・初期名・ボックス0 以外は「ある」)
function hasContent() {
  if (boards.length !== 1) return true;
  const b = boards[0];
  const defaults = [STR.ja.boardN(1), STR.en.boardN(1), STR.ja.projNewBoard, STR.en.projNewBoard];
  return b.boxes.length > 0 || !defaults.includes(b.name);
}

// 空のプロジェクト(今の設定を引き継ぐ)の JSON
const emptyProjectJson = () => JSON.stringify({ version: 1, settings, cur: 0, boards: [{ id: 1, name: t('projNewBoard'), boxes: [], conns: [], view: { x: 60, y: 80, s: 1 } }] });

// ⌘⇧N / ⚙「新規プロジェクト…」(Tauri): ライブラリを前面に出し、新規カードの題名欄を開く(作品はライブラリのフォルダに
// <題名>.bwt として作られ、そのウィンドウが開く。保存ダイアログは出ない)。いまのウィンドウは触らない。
// ブラウザ検証は従来どおり今の画面を置き換える
let newProjectBusy = false;
async function newProject() {
  closeMenu();
  if (DEMO?.noOpen) { hint(t('demoNoOpen'), 3500); return; } // 体験版: 開くと同様に無効
  if (!TAURI) return newProjectInPlace();
  if (newProjectBusy) return; // ネイティブメニューと keydown の両方が発火する環境での二重起動を防ぐ
  newProjectBusy = true;
  try {
    await TAURI.core.invoke('show_library_window', { newProject: true });
  } catch (e) {
    console.error('show library failed', e);
    hint(t('projOpenErr'), 4000);
  } finally {
    newProjectBusy = false;
  }
}

// ブラウザ検証(TAURI 無し)の新規プロジェクト: 保存ダイアログが無いので、内容があれば確認していまの作品を .bwt として
// ダウンロードしてから、今の画面を空にして新プロジェクトの初期 .bwt をダウンロードする(関連付けは付かない)
async function newProjectInPlace() {
  closeFocus({ resume: false });
  closeSearch();
  endConnect();
  endLinkPick(true);
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  if (hasContent()) {
    const go = await showConfirm(t('projNewConfirmTitle'), t('projNewConfirmBody'), t('projNewConfirmBtn'));
    if (!go) return;
    if (!(await saveProjectAs())) return; // キャンセル / 失敗なら中止
  }
  if (!(await guardDestructive())) { hint(t('guardErr'), 5000); return; }
  const name = defaultProjName();
  const content = emptyProjectJson();
  const keepSettings = { ...settings };
  const keepRecent = recentProjects;
  hydrate(content);
  settings = keepSettings;
  lang = settings.lang;
  recentProjects = keepRecent;
  undoStack.length = 0;
  redoStack.length = 0;
  navStack.length = 0;
  updateBackBtn();
  selected = null;
  multiSel.clear();
  downloadProjectFile(name, content);
  projPath = null;
  markDirty();
  updateTitle();
  applyTheme(); applyGrid(); applyHead(); applyLang(); applyFontSize();
  renderTabs();
  renderBoard();
  hint(t('projNewDone', name), 3500);
}

// .bwt を新しいウィンドウで開く(Tauri。既に開いていればそのウィンドウを前面へ)。今のウィンドウは置き換えない。戻り値 = 開けたか
async function openInWindow(path) {
  try {
    await TAURI.core.invoke('open_project_window', { path });
    return true;
  } catch (e) {
    console.error('open window failed', e);
    hint(t('projOpenErr'), 4000);
    return false;
  }
}

// ⌘O: Tauri では選んだ .bwt を新しいウィンドウで開く(今のウィンドウは置き換えない)。ブラウザ検証は今の画面を置き換える
async function openProjectDialog() {
  closeMenu();
  try {
    if (TAURI) {
      const options = { multiple: false, directory: false, filters: BWT_FILTER };
      const sel = TAURI.dialog?.open
        ? await TAURI.dialog.open(options)
        : await TAURI.core.invoke('plugin:dialog|open', { options });
      if (!sel) return;
      const path = Array.isArray(sel) ? sel[0] : sel;
      await openInWindow(path);
    } else {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.bwt,application/json';
      inp.onchange = async () => {
        const f = inp.files[0];
        if (f) await importProject(await f.text(), f.name);
      };
      inp.click();
    }
  } catch (e) {
    console.error('project open failed', e);
    hint(t('projOpenErr'), 4000);
  }
}

// 最近使ったプロジェクトを新しいウィンドウで開く(既に開いていれば前面へ)。ファイルが消えていたらリストから外す
async function openRecent(p) {
  closeMenu();
  if (!TAURI) { hint(t('projOpenErr'), 3000); return; } // ブラウザ検証ではパスを開けない
  if (!(await openInWindow(p))) {
    recentProjects = recentProjects.filter(x => x !== p);
    saveRecent();
  }
}

// 外部で変更された .bwt をこのウィンドウに読み直す(Tauri、関連付いたウィンドウ)。履歴・選択はリセット、設定は共有ストアのまま。
// 読み直した内容の上から古い内容を書き戻さないよう、予約中の自動保存は捨てる
async function reloadFromFile() {
  closeFocus({ resume: false });
  closeSearch();
  endConnect();
  endLinkPick(true);
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  while (saveInFlight) await saveInFlight.catch(() => {});
  clearTimeout(saveTimer);
  clearTimeout(viewSaveTimer);
  dirty = false; contentDirty = false; dirtySince = 0;
  let raw = null;
  try { raw = await persist.load(); } catch (e) { console.error('reload failed', e); }
  if (!raw) { hint(t('projOpenErr'), 4000); return; }
  const keepSettings = { ...settings };
  try { hydrate(raw); } catch (e) { console.error('reload parse failed', e); hint(t('projOpenErr'), 4000); return; }
  settings = keepSettings;
  lang = settings.lang;
  lastSaved = serialize(); // 読み直した内容が保存済み(次の編集まで書かない)
  undoStack.length = 0;
  redoStack.length = 0;
  navStack.length = 0;
  updateBackBtn();
  selected = null;
  multiSel.clear();
  applyTheme(); applyGrid(); applyHead(); applyLang(); applyFontSize();
  renderTabs();
  renderBoard();
  hint(t('extReloaded'), 3000);
}

// ブラウザ検証用: 選んだ .bwt で今の画面を置き換える(Tauri では新しいウィンドウで開くので使わない)
async function importProject(json, displayName) {
  // 置き換え前に形式を検証
  try {
    const d = JSON.parse(json);
    if (!d || !Array.isArray(d.boards) || !d.boards.length) throw new Error('no boards');
  } catch (e) {
    hint(t('projOpenErr'), 4000);
    return;
  }
  const go = await showConfirm(t('projOpenConfirmTitle'), t('projOpenConfirmBody', displayName), t('projOpenBtn'));
  if (!go) return;

  // 編集状態を確定し、現在の状態を保存+強制バックアップしてから置き換える
  closeFocus({ resume: false });
  closeSearch();
  endConnect();
  endLinkPick(true);
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  // 全置換の前に「保存+強制バックアップ」を保証。できなければ置き換えない
  if (!(await guardDestructive())) { hint(t('guardErr'), 5000); return; }

  const keepSettings = { ...settings };
  const keepRecent = recentProjects; // 履歴はアプリ側の状態(.bwt には無い)なので引き継ぐ
  try {
    hydrate(json);
  } catch (e) {
    console.error('project import failed', e);
    hint(t('projOpenErr'), 4000);
    return;
  }
  settings = keepSettings; // アプリ設定(テーマ・言語・格子)は引き継ぐ
  lang = settings.lang;
  recentProjects = keepRecent;

  undoStack.length = 0;
  redoStack.length = 0;
  navStack.length = 0;
  updateBackBtn();
  selected = null;
  projPath = null; // ブラウザ検証ではファイルの関連付けは付かない
  updateTitle();
  applyTheme(); applyGrid(); applyHead(); applyLang(); applyFontSize();
  renderTabs();
  renderBoard();
  markDirty();
  hint(t('projOpened', displayName), 3000);
}

// ================= バックアップからの復元 =================
function fmtSize(n) {
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}
function relTime(ts) {
  const d = Date.now() - ts;
  if (d < 60000) return t('relNow');
  if (d < 3600000) return t('relMin', Math.floor(d / 60000));
  if (d < 86400000) return t('relHour', Math.floor(d / 3600000));
  return t('relDay', Math.floor(d / 86400000));
}
const fmtDate = (ts) => new Intl.DateTimeFormat(lang === 'ja' ? 'ja-JP' : 'en-US',
  { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));

async function openRestoreDialog() {
  closeMenu();
  let list = [];
  try { list = await backupApi.list(); }
  catch (e) { console.error('list_backups failed', e); }
  closeDialog(); // 保留中の確認があれば解決してから
  closeSearch();
  dlg = null;
  dialogEl.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'dlgTitle';
  h.textContent = t('restoreTitle');
  dialogEl.appendChild(h);
  const body = document.createElement('div');
  body.className = 'dlgBody';
  body.textContent = list.length ? t('restoreBody') : t('restoreEmpty');
  dialogEl.appendChild(body);

  let chosen = null;
  const btns = document.createElement('div');
  btns.className = 'dlgBtns';
  const cancel = document.createElement('button');
  cancel.textContent = t('cancel');
  cancel.addEventListener('click', closeDialog);
  const ok = document.createElement('button');
  ok.className = 'primary';
  ok.textContent = t('restoreBtn');
  ok.disabled = true;
  ok.addEventListener('click', () => { if (chosen) runRestore(chosen); });

  if (list.length) {
    const listEl = document.createElement('div');
    listEl.className = 'dlgList';
    list.forEach(item => {
      const row = document.createElement('div');
      row.className = 'dlgItem pick';
      const sn = document.createElement('span');
      sn.className = 'snip';
      sn.textContent = item.ts ? `${fmtDate(item.ts)}（${relTime(item.ts)}）` : item.name;
      const size = document.createElement('span');
      size.className = 'dim';
      size.textContent = fmtSize(item.size);
      row.appendChild(sn); row.appendChild(size);
      row.addEventListener('click', () => {
        chosen = item.name;
        listEl.querySelectorAll('.dlgItem').forEach(x => x.classList.toggle('on', x === row));
        ok.disabled = false;
      });
      listEl.appendChild(row);
    });
    dialogEl.appendChild(listEl);
  }

  btns.appendChild(cancel);
  btns.appendChild(ok);
  dialogEl.appendChild(btns);
  overlayEl.hidden = false;
}

async function runRestore(name) {
  let content = null;
  try {
    content = await backupApi.read(name);
    const d = JSON.parse(content);
    if (!d || !Array.isArray(d.boards) || !d.boards.length) throw new Error('bad backup');
  } catch (e) {
    console.error('restore read failed', e);
    hint(t('restoreErr'), 4000);
    return;
  }
  closeDialog();
  // 編集状態を確定し、現在の状態を保存+強制バックアップしてから置き換える(プロジェクト読込と同じ手順)
  closeFocus({ resume: false });
  closeSearch();
  endConnect();
  endLinkPick(true);
  if (editing != null) { document.activeElement?.blur(); editing = null; }
  if (!(await guardDestructive())) { hint(t('guardErr'), 5000); return; }
  const keepSettings = { ...settings };
  try {
    hydrate(content);
  } catch (e) {
    console.error('restore hydrate failed', e);
    hint(t('restoreErr'), 4000);
    return;
  }
  settings = keepSettings; // アプリ設定(テーマ・言語・格子・文字サイズ)は引き継ぐ
  lang = settings.lang;
  undoStack.length = 0;
  redoStack.length = 0;
  navStack.length = 0;
  updateBackBtn();
  multiSel.clear();
  selected = null;
  updateTitle();
  applyTheme(); applyGrid(); applyHead(); applyLang(); applyFontSize();
  renderTabs();
  renderBoard();
  markDirty();
  hint(t('restoreDone'), 4500);
}

// ================= AI アシスタント用の説明 =================
// 「原稿を AI に手伝ってもらう」ためのプロンプト一式をクリップボードへ。
// アプリに内蔵することで、そのバージョンの正確な仕様が常に手に入る(サイト掲載だとズレうる)
function aiGuideText() {
  const M = IS_MAC ? '⌘' : 'Ctrl+';
  const SH = IS_MAC ? '⌘⇧' : 'Ctrl+Shift+';
  const SCHEMA = `{
  "version": 1,
  "settings": { "lang": "ja", "theme": "system", "grid": true, "fontSize": 15 },
  "cur": 0,
  "boards": [
    {
      "id": 1,
      "name": "第一章",
      "boxes": [
        {
          "id": 1,
          "type": "text",
          "x": 100, "y": 80,
          "w": 260, "h": 180,
          "text": "一 夜明け\\n本文。改行は \\\\n。",
          "title": "",
          "vert": false,
          "color": "none",
          "link": null
        },
        {
          "id": 2,
          "type": "text",
          "x": 400, "y": 80,
          "w": 260, "h": 180,
          "text": "次の場面。",
          "title": "",
          "vert": false,
          "color": "none",
          "link": null
        }
      ],
      "conns": [ { "a": 1, "b": 2 } ],
      "view": { "x": 60, "y": 80, "s": 1 }
    }
  ]
}`;
  if (lang === 'en') {
    return `# Editing a Bird Writer project file (.bwt)

I'm writing with Bird Writer, an infinite-canvas writing app. I'll give you my project file (.bwt). Please read it and help me with my manuscript following the rules below.

## About the app

Instead of one long document, the manuscript lives as **text boxes scattered across an infinite canvas**. Zoom out to see the structure of the whole story; zoom in to write a single passage. A "board" (tab) is a large unit such as a work or a chapter.

- **A box's x/y position is the author's thinking made visible.** Boxes placed near each other are related; distance is deliberate. It is not necessarily chronological order.
- **conns** are lines showing relationships between boxes. **link** jumps to another board or box.
- **color** is left over from a label feature the app no longer has. It is not displayed. Keep whatever value a box already has, and use "none" for new boxes.
- **vert: true** means vertical writing (for Japanese).

## The file is JSON with this shape

\`\`\`json
${SCHEMA}
\`\`\`

- \`type\` is "text" or "image". An image box has a \`src\` field holding a huge base64 data URI — **never modify, reformat, or drop it**.
- \`title\` is no longer used by the app. Leave it as an empty string. If a box needs a heading, write it as the first line of \`text\`.
- \`color\` is no longer used by the app. Do not change existing values; write "none" for new boxes.
- \`link\` is null, a board id (number), or {"board": id, "box": id}.

## Editing rules

- **Revising text**: just rewrite \`boxes[].text\`. Plain text only (\\n for newlines) — no HTML or Markdown decoration; it would be shown literally.
- **Adding a box**: append a text box. Its \`id\` must be **unused across the whole file** (safest: max existing id + 1). Place \`x\`/\`y\` where it does not overlap existing boxes.
- **Deleting a box**: remove it from \`boxes\`, and also remove any \`conns\` entry containing its id and any \`link\` pointing at it.
- **Do not move or resize existing boxes.** The layout is the author's map of their own thinking.
- Respect the granularity: **one box ≈ one scene or fragment.** Don't merge or split without being asked (suggesting is fine).
- Leave \`color\` values as they are (the field is no longer used). Use "none" for new boxes.
- Do not edit \`settings\`, \`view\`, or \`cur\`.
- **Output must be valid JSON** (no comments, no trailing commas). A file with an empty \`boards\` array will be rejected by the app.

## Safe workflow

Each Bird Writer window is one .bwt file, and the window **auto-saves into that file** while it is open.

1. In Bird Writer: **Save As… (${SH}S)** to a place you can reach, e.g. ~/Documents/mynovel.bwt — from then on that window auto-saves there.
2. **I close that window** (or quit Bird Writer) before handing the file to you, and keep it closed while you edit.
3. You edit the file and save it as valid JSON.
4. I open it again with **Open project… (${M}O)** or from Recent Projects (it opens in its own window).

⚠️ **While you are editing the file, its window must stay closed** — an open window would auto-save over your changes. The app keeps generation backups of each file, so a mistake can still be recovered.

If I only want you to read the manuscript, exporting to .txt from the app (${M}E) is simpler — but layout information is lost.`;
  }
  return `# Bird Writer のプロジェクトファイル（.bwt）を編集するための手引き

私は Bird Writer という「無限キャンバス執筆アプリ」で原稿を書いています。これから .bwt ファイルを渡すので、下記のルールに従って原稿の作業を手伝ってください。

## アプリについて

原稿は1本の長い文書ではなく、**広いキャンバスに散らばるテキストボックス（断章・シーン・メモ）**として存在します。ズームアウトすると全体の構造が見え、ズームインすると1つの文章に没入して書く、という道具です。「ボード」（上部のタブ）は作品や章などの大きな単位です。

- **ボックスの x / y は作者の思考の配置そのものです。** 近くに置かれたものは関係が近く、離れているのは意図的です。時系列順とは限りません。
- **conns** はボックス間の関係を示す線、**link** は別ボード/別ボックスへのジャンプです。
- **color** は、以前あった印（ラベル）機能の名残の項目です。いまのアプリでは表示されません。既にある値はそのままにし、新しい箱には "none" を入れてください。
- **vert: true** は縦書きです。

## ファイルは次の形の JSON です

\`\`\`json
${SCHEMA}
\`\`\`

- \`type\` は "text" か "image"。画像ボックスには巨大な base64 の \`src\` があります — **絶対に変更・整形・削除しないでください**。
- \`title\` はいまのアプリでは使いません。空文字のままにしてください。見出しが要るときは \`text\` の 1 行目に書きます。
- \`color\` はいまのアプリでは使いません。既にある値は変えず、新しい箱には "none" を入れる。
- \`link\` は null / ボードid（数値）/ {"board": id, "box": id}。

## 編集ルール

- **本文の加筆・推敲**は \`boxes[].text\` を書き換えるだけです。プレーンテキスト（改行は \\n）で、HTML やマークダウンの装飾は入れないでください（そのまま文字として表示されます）。
- **ボックスの追加**は \`boxes\` に text ボックスを足します。\`id\` は**ファイル全体で未使用の数値**にしてください（既存の最大 id + 1 が安全）。\`x\`/\`y\` は既存のボックスと重ならない位置に。
- **ボックスの削除**時は、その id を含む \`conns\` と、その id を指す \`link\` も一緒に消してください。
- **既存ボックスの位置やサイズは動かさないでください。** 配置は作者の思考地図です。
- 粒度を尊重してください: **1ボックス ≈ 1シーン / 1断章**。指示なく結合・分割しないでください（提案は歓迎です）。
- \`color\` の値は変えないでください（いまは使われていない項目です）。新規ボックスは "none" のままで。
- \`settings\` / \`view\` / \`cur\` は編集しないでください。
- **出力は必ず妥当な JSON**（コメント・末尾カンマ不可）。\`boards\` が空だとアプリが読み込みを拒否します。

## 安全な進め方

Bird Writer は1ウィンドウ＝1つの .bwt で、ウィンドウを開いている間は**そのファイルに自動保存**します。

1. Bird Writer で **「別名で保存…」（${SH}S）** して、あなたがアクセスできる場所に置く（例: ~/Documents/作品名.bwt）。以後そのウィンドウはそこへ自動保存します
2. ファイルを渡す前に、**私はそのウィンドウを閉じます**（またはアプリを終了します）。あなたが編集している間は閉じたままにします
3. あなたがそのファイルを編集し、妥当な JSON として保存する
4. 私が **「プロジェクトを開く…」（${M}O）** か「最近使ったプロジェクト」から開き直す（そのファイルのウィンドウとして開きます）

⚠️ **あなたが編集している間、そのファイルのウィンドウは閉じておきます** — 開いたままだと自動保存があなたの編集を上書きしてしまうためです。アプリはファイルごとに世代バックアップを残しているので、編集ミスがあっても復元できます。

原稿を読んでもらうだけなら、アプリの「書き出し…（${M}E）」で .txt にする方が手軽です（ただしレイアウト情報は失われます）。`;
}

// クリップボードへの書き込み(Clipboard API が使えない環境では execCommand にフォールバック)
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { console.error('clipboard API failed', e); }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    console.error('execCommand copy failed', e);
    return false;
  }
}

async function copyAiGuide() {
  closeMenu();
  const text = aiGuideText();
  if (await copyToClipboard(text)) { hint(t('aiGuideDone'), 4000); return; }
  openAiGuideDialog(text); // クリップボードが使えない環境でも必ず取り出せるように
}

// フォールバック: 説明文を選択可能な形で表示する(全選択済みなので ⌘C でそのまま取れる)
function openAiGuideDialog(text) {
  closeDialog();
  closeSearch();
  dlg = null;
  dialogEl.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'dlgTitle';
  h.textContent = t('aiGuideTitle');
  const body = document.createElement('div');
  body.className = 'dlgBody';
  body.textContent = t('aiGuideBody');
  const ta = document.createElement('textarea');
  ta.className = 'dlgText';
  ta.readOnly = true;
  ta.value = text;
  const btns = document.createElement('div');
  btns.className = 'dlgBtns';
  const close = document.createElement('button');
  close.textContent = t('kbCloseBtn');
  close.addEventListener('click', closeDialog);
  const copy = document.createElement('button');
  copy.className = 'primary';
  copy.textContent = t('aiGuideCopyBtn');
  copy.addEventListener('click', async () => {
    ta.focus();
    ta.select();
    if (await copyToClipboard(text)) { closeDialog(); hint(t('aiGuideDone'), 4000); }
  });
  btns.appendChild(close);
  btns.appendChild(copy);
  dialogEl.appendChild(h);
  dialogEl.appendChild(body);
  dialogEl.appendChild(ta);
  dialogEl.appendChild(btns);
  overlayEl.hidden = false;
  ta.focus();
  ta.select();
  ta.scrollTop = 0; // 全選択で末尾に飛ぶので先頭を見せる
}

// ================= ショートカット一覧 =================
function kbShortcuts() {
  const M = MODK;
  const SH = IS_MAC ? '⌘⇧' : 'Ctrl+Shift+';
  return [
    [`${M}N`, t('kbNew')],
    [`${SH}N`, t('kbNewProj')],
    ['Enter', t('kbEdit')],
    [IS_MAC ? 'Tab / ⇧Tab' : 'Tab / Shift+Tab', t('kbTab')],
    ['← ↑ ↓ →', t('kbArrows')],
    [`${M}Enter`, t('kbFocus')],
    [`${M}K`, t('kbSplitCaret')],
    [`${M}F`, t('kbSearch')],
    [`${M}S`, t('kbSave')],
    [`${SH}S`, t('kbSaveAs')],
    [`${M}O`, t('kbOpen')],
    [`${SH}L`, t('kbLibrary')],
    [`${M}E`, t('kbExport')],
    [`${M}Z / ${SH}Z`, t('kbUndo')],
    [`${M}[`, t('kbBack')],
    [`${M}1–9`, t('kbBoards')],
    ['Delete', t('kbDelete')],
    [`${M}C / ${M}X / ${M}V`, t('kbCopy')],
    [t('kbImgKey', M), t('kbImg')],
    [t('kbMultiKey'), t('kbMulti')],
    [t('kbDblKey'), t('kbDbl')],
    [t('kbCtxKey'), t('kbCtx')],
    [t('kbZoomKey', M), t('kbZoom')],
    [`${M}/`, t('kbHelp')],
  ];
}
function openShortcutsDialog() {
  closeMenu();
  closeDialog();
  closeSearch();
  dlg = null;
  dialogEl.innerHTML = '';
  const h = document.createElement('div');
  h.className = 'dlgTitle';
  h.textContent = t('kbTitle');
  dialogEl.appendChild(h);
  const grid = document.createElement('div');
  grid.className = 'kbGrid';
  kbShortcuts().forEach(([k, d]) => {
    const kk = document.createElement('span');
    kk.className = 'kkey';
    kk.textContent = k;
    const kd = document.createElement('span');
    kd.className = 'kdesc';
    kd.textContent = d;
    grid.appendChild(kk);
    grid.appendChild(kd);
  });
  dialogEl.appendChild(grid);
  const btns = document.createElement('div');
  btns.className = 'dlgBtns';
  const ok = document.createElement('button');
  ok.className = 'primary';
  ok.textContent = t('kbCloseBtn');
  ok.addEventListener('click', closeDialog);
  btns.appendChild(ok);
  dialogEl.appendChild(btns);
  overlayEl.hidden = false;
}

// ================= キャンバス操作 =================
viewport.addEventListener('wheel', (e) => {
  // 編集中ボックスの中身にあふれがあれば、ホイールをネイティブスクロールに任せる
  // (キャンバスのパンに奪われて、あふれたテキストへ到達できない問題の回避)
  if (!e.ctrlKey && !e.metaKey && editing != null) {
    const c = e.target.closest?.('.content');
    if (c && c.closest('.box')?.id === 'box' + editing &&
        (c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1)) {
      return;
    }
  }
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) {
    zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
  } else {
    const v = board().view;
    v.x -= e.deltaX; v.y -= e.deltaY;
    applyView();
  }
}, { passive: false });

// Shift+背景ドラッグ = 矩形選択(既存の選択に追加)。通常ドラッグはパン
const marqueeEl = $('marquee');
function startMarquee(e) {
  e.preventDefault();
  const x0 = e.clientX, y0 = e.clientY;
  const base = new Set(multiSel);
  const move = (ev) => {
    const L = Math.min(x0, ev.clientX), T = Math.max(Math.min(y0, ev.clientY), TOP);
    const R = Math.max(x0, ev.clientX), B = Math.max(y0, ev.clientY);
    marqueeEl.hidden = false;
    marqueeEl.style.left = L + 'px';
    marqueeEl.style.top = T + 'px';
    marqueeEl.style.width = (R - L) + 'px';
    marqueeEl.style.height = Math.max(0, B - T) + 'px';
    const a = toWorld(L, T), b = toWorld(R, B);
    multiSel.clear();
    base.forEach(id => multiSel.add(id));
    board().boxes.forEach(bx => {
      if (bx.x < b.x && bx.x + bx.w > a.x && bx.y < b.y && bx.y + bx.h > a.y) multiSel.add(bx.id);
    });
    syncPrimary();
    syncSelClasses();
  };
  const up = () => {
    marqueeEl.hidden = true;
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    updateToolbar();
    clearGesture();
  };
  startGesture(up);
  addEventListener('mousemove', move); addEventListener('mouseup', up);
}

viewport.addEventListener('mousedown', (e) => {
  if (e.target !== viewport && e.target !== stage && e.target !== world && e.target !== wires) return;
  endActiveGesture(); // (#6)
  if (connectFrom !== null) { endConnect(); hint(t('connCancel')); return; }
  if (e.shiftKey) { startMarquee(e); return; }
  deselect();
  const v = board().view;
  const ox = v.x, oy = v.y, sx = e.clientX, sy = e.clientY;
  viewport.classList.add('panning');
  const move = (ev) => { v.x = ox + ev.clientX - sx; v.y = oy + ev.clientY - sy; applyView(); };
  const up = () => {
    viewport.classList.remove('panning');
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    clearGesture();
  };
  startGesture(up);
  addEventListener('mousemove', move); addEventListener('mouseup', up);
});

viewport.addEventListener('dblclick', (e) => {
  if (e.target !== viewport && e.target !== stage && e.target !== world && e.target !== wires) return;
  if (e.shiftKey) return; // 矩形選択の連続操作でボックスを作らない
  const p = toWorld(e.clientX, e.clientY);
  addBox(p.x - 130, p.y - 40);
});

$('zoomIn').addEventListener('click', () =>
  zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP, 1.25));
$('zoomOut').addEventListener('click', () =>
  zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2 + TOP, 0.8));
$('fitBtn').addEventListener('click', fitAll);

// ================= キーボード =================
function isEditingContext() {
  if (focusTarget) return true;
  const a = document.activeElement;
  return !!(a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
}

addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') {
    if (e.isComposing) return; // IME 変換中の Esc は IME に任せる
    if (!overlayEl.hidden) { closeDialog(); return; }
    if (!searchEl.hidden) { closeSearch(); return; }
    if (focusTarget) { closeFocus(); return; }
    if (linkPick) { endLinkPick(); return; }
    if (connectFrom !== null) { endConnect(); hint(t('connCancel')); return; }
    if (menuEl.style.display === 'block') { closeMenu(); return; }
    if (isEditingContext()) { document.activeElement?.blur(); return; }
    if (multiSel.size) deselect();
    return;
  }
  if (mod && (e.key === 'f' || e.key === 'F')) {
    if (focusTarget || !overlayEl.hidden) return; // 集中モード・ダイアログ中は無効
    e.preventDefault();
    toggleSearch();
    return;
  }
  if (mod && e.key === '[') {
    if (isEditingContext()) return;
    e.preventDefault();
    goBack();
    return;
  }
  if (mod && (e.key === 'z' || e.key === 'Z')) {
    if (isEditingContext()) {
      // テキスト編集中は OS 標準アンドゥ。ただし文字レベルで戻すものが無ければキャンバス操作を戻す(分割直後の ⌘Z など)
      if (e.isComposing || e.shiftKey || !editUndoExhausted()) return;
      e.preventDefault();
      undoWhileEditing();
      return;
    }
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if (mod && (e.key === 's' || e.key === 'S')) {
    // Tauri ではネイティブメニューのアクセラレータが先に消費するため、これは主にブラウザ検証用。
    // ブラウザ既定の「ページを保存」を抑止してプロジェクト保存に割り当てる
    e.preventDefault();
    if (e.shiftKey) saveProjectAs(); else saveProject();
    return;
  }
  if (mod && (e.key === 'o' || e.key === 'O') && DEMO?.noOpen) {
    // 体験版: 開く(⌘O)は無効。ブラウザ既定の「ファイルを開く」も抑止して案内だけ出す
    e.preventDefault();
    hint(t('demoNoOpen'), 3500);
    return;
  }
  if (mod && e.key === 'Enter') {
    if (e.isComposing) return;
    e.preventDefault();
    toggleFocusShortcut();
    return;
  }
  if (mod && (e.key === '/' || e.key === '?' || e.code === 'Slash') && !e.altKey) {
    // ⌘/ = ショートカット一覧の開閉(編集中でも引けるように)
    if (e.isComposing) return;
    e.preventDefault();
    if (!overlayEl.hidden && dialogEl.querySelector('.kbGrid')) { closeDialog(); return; }
    if (editing != null) document.activeElement?.blur();
    openShortcutsDialog();
    return;
  }
  if (mod && (e.key === 'k' || e.key === 'K') && !e.shiftKey && !e.altKey) {
    // カーソル位置で分割(ボックスのテキスト編集中のみ)
    if (e.isComposing) return;
    if (editing == null || focusTarget) return;
    e.preventDefault();
    splitBoxAtCaret();
    return;
  }
  if (mod && e.shiftKey && (e.key === 'n' || e.key === 'N')) {
    // ⌘⇧N = 新規プロジェクト(ネイティブメニューが先に消費する環境ではこちらは発火しない。体験版は newProject 側で無効)
    e.preventDefault();
    newProject();
    return;
  }
  if (mod && (e.key === 'n' || e.key === 'N')) {
    // ⌘S と同様、ネイティブメニュー(⌘N)が先に消費する環境ではこちらは発火しない。
    // 両方発火する環境向けに newBoxShortcut 側で二重発火を抑止している
    e.preventDefault();
    newBoxShortcut();
    return;
  }
  if (mod && !e.shiftKey && !e.altKey && (e.key === 'c' || e.key === 'C' || e.key === 'x' || e.key === 'X')) {
    // キャンバス上の選択ボックスをコピー/切り取り(テキスト編集中はネイティブに任せる)
    if (isEditingContext() || focusTarget || editing != null || dragging) return;
    if (!overlayEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (!multiSel.size) return;
    e.preventDefault();
    copySelection(e.key === 'x' || e.key === 'X');
    return;
  }
  if (mod && !e.shiftKey && !e.altKey && (e.key === 'v' || e.key === 'V')) {
    if (isEditingContext() || focusTarget || editing != null || dragging) return;
    if (!overlayEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (!boxClipboard) return;
    e.preventDefault();
    pasteClipboard();
    return;
  }
  if (mod && !e.shiftKey && !e.altKey && e.key >= '1' && e.key <= '9') {
    // ⌘1〜9 でボード切替
    if (focusTarget || !overlayEl.hidden) return;
    const i = e.key.charCodeAt(0) - 49;
    if (i < boards.length) {
      e.preventDefault();
      if (i !== cur) switchBoard(i);
    }
    return;
  }
  if (e.key === 'Tab' && !mod && !e.altKey) {
    // 読み順で次・前のボックスへ(キャンバス操作時のみ)
    if (isEditingContext() || focusTarget || editing != null || dragging) return;
    if (!overlayEl.hidden || !searchEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (!board().boxes.length) return;
    e.preventDefault();
    if (multiSel.size > 1) return;
    navReadingOrder(e.shiftKey ? -1 : 1);
    return;
  }
  if (NAV_VEC[e.key] && !mod && !e.altKey && !e.shiftKey) {
    // 矢印キーで隣のボックスへ
    if (isEditingContext() || focusTarget || editing != null || dragging) return;
    if (!overlayEl.hidden || !searchEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (multiSel.size > 1) return;
    if (!board().boxes.length) return;
    e.preventDefault();
    navSpatial(e.key);
    return;
  }
  if (e.key === 'Enter' && !mod && !e.shiftKey && !e.altKey) {
    // 選択中のテキストボックスを編集(Esc で終了と対になる)
    if (e.isComposing) return;
    if (isEditingContext() || focusTarget || editing != null || dragging) return;
    if (!overlayEl.hidden || !searchEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (multiSel.size !== 1 || selected == null) return;
    const b = boxById(board(), selected);
    if (!b || b.type === 'image') return;
    e.preventDefault();
    startEdit(b, $('box' + selected));
    return;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !mod) {
    // キャンバス上の選択ボックスを削除(テキスト編集中・パネル/メニュー表示中は対象外) (#2)
    if (isEditingContext() || editing != null || dragging) return;
    if (!overlayEl.hidden || !searchEl.hidden || menuEl.style.display === 'block') return;
    if (linkPick || connectFrom !== null) return;
    if (!multiSel.size) return;
    e.preventDefault();
    disarmDelete();
    deleteSelection();
  }
});

// ネイティブ右クリックメニューは編集可能要素以外では抑止
addEventListener('contextmenu', (e) => {
  const a = e.target;
  if (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') return;
  e.preventDefault();
});

addEventListener('resize', () => {
  positionToolbar();
  if (!searchEl.hidden) applySearchPos(); // 縮小でパネルが画面外に出ないように
});

// ================= 保存フラッシュのトリガー =================
$('saveWarn').addEventListener('click', () => flushSave()); // 保存失敗インジケータ = 手動再試行
addEventListener('blur', () => {
  endActiveGesture(); // フォーカス喪失 = mouseup が来ない典型ケース (#6)
  flushSave();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
addEventListener('beforeunload', () => { flushSave(); });

if (TAURI) {
  // ウィンドウ宛てのイベントはこのウィンドウのラベル宛てだけを聞く(他のウィンドウ宛ては受け取らない)
  const listenHere = (name, cb) => (winApi ? winApi.listen(name, cb) : TAURI.event.listen(name, cb));
  // このウィンドウを閉じる / アプリ終了時: Rust 側が閉じるのを保留し、保存完了後に確定(他のウィンドウは影響なし)。
  // まず ack_close で「JS は応答している」と伝えてタイムアウト強制クローズを解除し、
  // 最終保存に失敗した場合は黙って破棄せずユーザーに選ばせる (#1)
  listenHere('close-requested', async () => {
    TAURI.core.invoke('ack_close').catch(() => {});
    let ok = false;
    try { ok = await flushSave(); } catch (e) { console.error(e); }
    if (ok) { TAURI.core.invoke('confirm_close'); return; }
    // macOS が終了の返事を待っているあいだはクリックが届かない: 確認の画面を出す前に、終了をいったん取りやめてもらう
    await TAURI.core.invoke('close_blocked').catch(() => {});
    const quit = await showConfirm(t('closeFailTitle'), t('closeFailBody'), t('closeFailBtn'));
    TAURI.core.invoke(quit ? 'confirm_close' : 'cancel_close').catch(() => {});
  });
  // 設定と最近使った項目は全ウィンドウで共有: 他のウィンドウでの変更を反映する
  TAURI.event.listen('settings-changed', (e) => {
    let next;
    try { next = normalizeSettings(JSON.parse(e.payload)); } catch (err) { return; }
    if (JSON.stringify(next) === JSON.stringify(settings)) return;
    settings = next;
    lang = settings.lang;
    applyTheme(); applyGrid(); applyHead(); applyLang(); applyFontSize();
    fitAllBoxes();
    markDirty(); // 状態に埋め込んだ設定も揃える
  });
  TAURI.event.listen('recent-changed', (e) => {
    try { recentProjects = normalizeRecent(JSON.parse(e.payload)); } catch (err) { /* ignore */ }
  });
  // この作品の名前が変わった(ライブラリの「名前を変更…」/ 上のバー): 関連付けのパスとタイトルを追従
  listenHere('renamed', (e) => {
    const to = e.payload;
    if (typeof to !== 'string' || !to || to === projPath) return;
    adoptRenamedPath(to);
  });
  // 関連付いた .bwt がこのウィンドウの外で変更されたら(AI アシスタントや別のアプリ)、読み直すか尋ねる。
  // 確認はウィンドウが前面に戻ったときと 15 秒おき。比較は Rust 側(mtime が最後に読み書きしたときと違えば変更あり)
  let extCheckBusy = false;
  async function checkExternalChange() {
    if (extCheckBusy || projPath == null || !overlayEl.hidden) return;
    extCheckBusy = true;
    try {
      if (!(await TAURI.core.invoke('check_external_change'))) return;
      const go = await showConfirm(t('extChangedTitle'), t('extChangedBody', baseName(projPath)), t('extReloadBtn'));
      if (go) await reloadFromFile();
      else await TAURI.core.invoke('ack_external_change').catch(() => {});
    } catch (e) {
      console.error('external change check failed', e);
    } finally {
      extCheckBusy = false;
    }
  }
  addEventListener('focus', () => { checkExternalChange(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkExternalChange(); });
  setInterval(checkExternalChange, 15000);
  // ネイティブメニュー(ファイル)からの操作(Rust がフォーカス中のウィンドウへ送る)
  listenHere('menu', (e) => {
    const id = e.payload;
    if (id === 'new-box') { newBoxShortcut(); return; }    // 集中モード中は「次のボックスへ」として動く
    if (id === 'proj-save') { saveProject(); return; }     // 上書き保存は集中モード中も有効(⌘S の筆癖に応える)
    if (id === 'proj-save-as') { saveProjectAs(); return; }
    if (id === 'proj-new') { newProject(); return; }     // 集中モード中でも可(自分で確定して閉じる)
    if (id === 'split-here') { splitPending(); return; } // 編集中の右クリックメニュー(Rust の popup_edit_menu)
    if (id === 'focus-here') { focusPending(); return; } // 同メニューの「集中モードで開く」
    // 編集メニューの 取り消す / やり直す(⌘Z / ⇧⌘Z はこの項目のアクセラレータとして届く)。
    // テキスト編集中で文字レベルで戻すものが残っていれば OS 標準(execCommand)、無ければキャンバス操作(keydown の ⌘Z と同じ規則)
    if (id === 'edit-undo') {
      if (isEditingContext()) { if (editUndoExhausted()) undoWhileEditing(); else document.execCommand('undo'); }
      else undo();
      return;
    }
    if (id === 'edit-redo') {
      if (isEditingContext()) document.execCommand('redo'); else redo();
      return;
    }
    if (focusTarget) return; // 開く/書き出しのダイアログは集中モード中は開かない
    if (id === 'proj-open') openProjectDialog();
    else if (id === 'export-text') openExportDialog();
  });
}

// ================= 起動 =================
async function boot() {
  let loaded = false, damaged = false, raw = null, sharedSettings = null, bindingLost = false;
  if (TAURI) {
    // このウィンドウの関連付け(.bwt)と、全ウィンドウ共有の設定 / 最近使った項目
    try {
      const b = await TAURI.core.invoke('window_binding');
      projPath = b?.path || null;
      bindingLost = !!b?.lost; // 前回の関連付け(bookmark)を復元できなかった: 描画後に案内する
    } catch (e) { console.error('window_binding failed', e); }
    try { const sj = await TAURI.core.invoke('load_settings'); if (sj) sharedSettings = normalizeSettings(JSON.parse(sj)); } catch (e) { console.error('settings load failed', e); }
    try { const rj = await TAURI.core.invoke('load_recent'); if (rj) recentProjects = normalizeRecent(JSON.parse(rj)); } catch (e) { console.error('recent load failed', e); }
  }
  try {
    raw = await persist.load(); // 関連付いたウィンドウは .bwt、未関連付けの main は data.json(Rust が振り分ける)
    if (raw) { hydrate(raw); loaded = true; }
  } catch (e) {
    console.error('load failed', e);
    // 「データが無い」のではなく「あるのに読めない」場合のみ破損扱い
    damaged = raw !== null || !!TAURI;
  }
  if (!loaded) {
    boards = [newBoard(STR.ja.boardN(1))];
    cur = 0;
  }
  if (sharedSettings) settings = sharedSettings; // 共有ストアが正(.bwt / data.json に埋め込まれた設定より優先)
  if (loaded && !migratedTitles) lastSaved = serialize(); // 読み込んだままなら保存しない(旧「題」を差し込んだときだけ一度書く)
  applyTheme();
  applyGrid();
  applyHead();
 
  applyLang();
  applyFontSize();
  updateTitle(); // 関連付いたファイル名をタイトルに
  if (TAURI && projPath != null) noteRecent(projPath); // 開いたファイルを最近使った項目の先頭へ(全ウィンドウ共有)
  renderTabs();
  renderBoard();
  if (damaged) {
    // 読めなかった既存データを退避できるまで、自動保存で上書きしない
    let preserved = false;
    if (TAURI) {
      try { await TAURI.core.invoke('backup_now'); preserved = true; }
      catch (e) { console.error('backup_now failed', e); }
    } else if (raw !== null) {
      try { localStorage.setItem('birdwriter-data-unreadable', raw); preserved = true; }
      catch (e) { console.error('preserve failed', e); }
    }
    hint(t(preserved ? 'loadErr' : 'loadErrKeep'), 8000);
    if (preserved) markDirty();
    else {
      // 案内のとおり、編集するまで何も書かない(描画で立った「表示位置が変わった」も捨てる)
      clearTimeout(saveTimer);
      clearTimeout(viewSaveTimer);
      dirty = false; contentDirty = false; dirtySince = 0;
      holdViewSave = true;
    }
  } else {
    // 初回起動(読めるデータが無い)はファイルを作る。読み込めたときは変更が無い限り書かない(lastSaved と同じなら flushSave が省く)
    markDirty();
    if (!loaded) hint(t('welcome'), 5000);
  }
  if (bindingLost) hint(t('bindingLost'), 9000);
}

// 体験版のロック画面から書き出しを呼べるように、フラグがあるときだけ公開する
if (DEMO) Object.assign(DEMO, { saveProjectAs, openExportDialog });
boot();
// 同梱フォントの読込完了後にフィットし直す(読込前の代替フォントで測った高さのズレを直す)
document.fonts?.ready?.then?.(() => fitAllBoxes());
})();
