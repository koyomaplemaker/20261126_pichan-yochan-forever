// ゲームの進行を担当する。画面描画は ui.js、保存は storage.js に任せる。
// 状態（state）はこのクラスの this.state に集約し、セーブはこれをそのまま保存する。
import { toArr, normalizeRules, actionType } from './util.js';
import { hashAnswer } from './hash.js';

const DEFAULT_MESSAGES = {
  got: '「{item}」を手に入れた。',
  nothing: '特に変わったところはない。',
  cantUse: 'ここでは使えないようだ。',
  cantCombine: 'その組み合わせでは何も起きない。',
  combined: '「{item}」ができた。',
  noHint: '今はヒントがない。',
};

/** 並び順をシャッフルする。2つ以上あれば、必ず元と違う並びにする */
function shuffled(ids) {
  if (ids.length < 2) return [...ids];
  let next;
  do {
    next = [...ids];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
  } while (next.every((id, i) => id === ids[i]));
  return next;
}

export class Engine {
  constructor(data, ui, storage, config) {
    this.data = data;
    this.ui = ui;
    this.storage = storage;
    this.config = config;
    this.messages = { ...DEFAULT_MESSAGES, ...(data.messages ?? {}) };
    this.state = null;     // セーブ対象
    this.selected = null;  // 選択中のアイテムID（セーブしない）
    this.busy = false;     // 処理中は他の操作を受け付けない
    this.ended = false;
  }

  get currentScene() { return this.data.scenes[this.state.scene]; }
  item(id) { return this.data.items[id] ?? { name: id }; }
  fmt(key, vars = {}) {
    return (this.messages[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  }

  // ===== 進行の管理 =====
  async showTitle() {
    this.ui.stopMusic();
    this.state = null;
    this.selected = null;
    this.ended = false;
    const seen = (await this.storage.load('endings')) ?? [];
    const saves = await this.listSaves();
    this.ui.showTitle({
      title: this.data.meta.title,
      seen: seen.length,
      total: Object.keys(this.data.endings ?? {}).length,
      hasSave: saves.some((s) => s.savedAt) || await this.hasAutoSave(),
    });
  }

  async newGame() {
    this.ui.stopMusic();
    const m = this.data.meta;
    this.state = {
      scene: m.startScene,
      flags: structuredClone(this.data.flags ?? {}),
      inventory: [...(m.startItems ?? [])],
      hintLevels: {},
      storyLine: 0,
      puzzlePages: {},
      solvedPuzzles: {},
      pieceSelections: {},
      pieceOrders: {}, // 不正解でシャッフルした候補の並び順（問題IDごと）
    };
    this.selected = null;
    this.ended = false;
    this.ui.hideTitle();
    this.ui.showInfo('', '');
    await this.act(() => this.enterScene());
  }

  refresh() {
    if (!this.state) return;
    this.ui.renderScene();
    this.ui.renderInventory();
    if (this.currentScene.type === 'story') this.ui.renderStory();
    if (this.currentScene.type === 'piecePuzzle') this.ui.renderPiecePuzzle();
    if (this.currentScene.type === 'password') this.ui.renderPasswordGate();
    if (this.currentScene.type === 'music') this.ui.renderMusic();
  }

  /** プレイヤー操作の入口。処理中の多重実行を防ぐ */
  async act(fn) {
    if (this.busy || this.ended || !this.state) return;
    this.busy = true;
    this.ui.setBusy(true);
    try {
      await fn();
    } catch (err) {
      console.error(err);
      this.ui.toast(`エラー: ${err.message}`, 3000);
    } finally {
      this.busy = false;
      this.ui.setBusy(false);
      this.refresh();
      this.autoSave();
    }
  }

  // ===== 条件 =====
  /** 条件オブジェクトを判定する。キーが複数あれば AND、配列も AND */
  check(cond) {
    if (cond == null) return true;
    if (Array.isArray(cond)) return cond.every((c) => this.check(c));
    const { flags, inventory, scene } = this.state;
    return Object.entries(cond).every(([k, v]) => {
      switch (k) {
        case 'flag':    return toArr(v).every((f) => !!flags[f]);
        case 'notFlag': return toArr(v).every((f) => !flags[f]);
        case 'has':     return toArr(v).every((i) => inventory.includes(i));
        case 'notHas':  return toArr(v).every((i) => !inventory.includes(i));
        case 'any':     return toArr(v).some((c) => this.check(c));
        case 'not':     return !this.check(v);
        case 'scene':   return scene === v;
        default:
          console.warn('不明な条件', k);
          return false;
      }
    });
  }

  // ===== アクション =====
  /** ルール配列から、条件を満たす最初の1つを実行。実行したら true */
  async runRules(rules) {
    const rule = normalizeRules(rules).find((r) => this.check(r.if));
    if (!rule) return false;
    await this.run(rule.do);
    return true;
  }

  async run(actions) {
    for (const a of toArr(actions)) {
      if (this.ended) return;
      await this.exec(a);
    }
  }

  async exec(a) {
    const s = this.state;
    switch (actionType(a)) {
      case 'if':
        return this.run(this.check(a.if) ? a.then : a.else);
      case 'say':
        return this.ui.say(toArr(a.say), a.speaker ?? '');
      case 'give': {
        const ids = toArr(a.give);
        for (const id of ids) if (!s.inventory.includes(id)) s.inventory.push(id);
        this.ui.renderInventory();
        if (!a.quiet) await this.ui.say(ids.map((id) => this.fmt('got', { item: this.item(id).name })));
        return;
      }
      case 'take': {
        const ids = toArr(a.take);
        s.inventory = s.inventory.filter((i) => !ids.includes(i));
        if (ids.includes(this.selected)) this.selected = null;
        this.ui.renderInventory();
        return;
      }
      case 'set':
        toArr(a.set).forEach((f) => (s.flags[f] = true));
        this.ui.renderScene();
        return;
      case 'unset':
        toArr(a.unset).forEach((f) => (s.flags[f] = false));
        this.ui.renderScene();
        return;
      case 'go':
        this.ui.stopMusic();
        s.scene = a.go;
        s.storyLine = 0;
        return this.enterScene();
      case 'talk':
        return this.talk(a.talk, a.node);
      case 'puzzle':
        return this.puzzle(a.puzzle);
      case 'ending':
        return this.ending(a.ending);
      case 'celebrate':
        // お祝いの演出（くす玉・クラッカー）。ボタンが押されるまで待ってから次のアクションへ進む
        return this.ui.celebrate(a.celebrate, a.label);
      default:
        console.warn('不明なアクション', a);
    }
  }

  async enterScene() {
    if (this.currentScene.type === 'story') this.state.storyLine ??= 0;
    this.refresh();
    if (this.currentScene.type === 'password') this.ui.openPassword();
    await this.runRules(this.currentScene.onEnter);
  }

  allPuzzlesSolved() {
    const ids = Object.keys(this.data.puzzles).filter((id) => this.data.puzzles[id].type === 'piece');
    return !!this.state && ids.length > 0 && ids.every((id) => this.state.solvedPuzzles[id]);
  }

  submitPassword(value) {
    return this.act(async () => {
      if (this.currentScene.type !== 'password') return;
      const p = this.data.puzzles[this.currentScene.puzzle];
      if (!toArr(p.answers).includes(hashAnswer(this.currentScene.puzzle, value))) {
        this.ui.passwordError('パスワードが違います。もう一度入力してください。');
        return;
      }
      this.ui.closeModal();
      await this.run(p.onSolve);
    });
  }

  finishMusic() {
    return this.act(async () => {
      if (this.currentScene.type === 'music' && this.ui.music?.audio.ended) await this.run(this.currentScene.onComplete);
    });
  }

  // 会話画面は行番号も state に持ち、途中のセリフからセーブ／ロードできる。
  advanceStory() {
    return this.act(async () => {
      const scene = this.currentScene;
      if (scene.type !== 'story') return;
      if (this.state.storyLine < scene.lines.length - 1) this.state.storyLine++;
      else await this.run(scene.onComplete);
    });
  }

  back() {
    if (this.busy || this.ended || !this.state) return;
    if (this.currentScene.type === 'story' && this.state.storyLine > 0) {
      this.state.storyLine--;
      this.refresh();
    } else if (this.currentScene.back) {
      return this.act(() => this.exec({ go: this.currentScene.back }));
    } else {
      this.ui.confirm('タイトルへ戻りますか？ セーブしていない進行は失われます。', () => this.showTitle());
    }
  }

  /** 候補を表示する順番。シャッフル済みならその順、未シャッフルなら scenario.js に書いた順 */
  pieceOrder(puzzleId) {
    const pieces = this.data.puzzles[puzzleId].pieces;
    const order = this.state.pieceOrders?.[puzzleId] ?? [];
    const sorted = order.map((pid) => pieces.find((piece) => piece.id === pid)).filter(Boolean);
    return [...sorted, ...pieces.filter((piece) => !sorted.includes(piece))]; // シナリオで増えた候補は末尾に
  }

  isCorrectPiece(puzzleId, pieceId) {
    return toArr(this.data.puzzles[puzzleId].answers).includes(hashAnswer(puzzleId, pieceId));
  }

  selectPiece(pieceId) {
    return this.act(async () => {
      const scene = this.currentScene;
      if (scene.type !== 'piecePuzzle') return;
      const id = scene.puzzle;
      if (this.state.solvedPuzzles[id] || !this.data.puzzles[id].pieces.some((p) => p.id === pieceId)) return;
      this.state.pieceSelections ??= {};
      this.state.pieceSelections[id] = pieceId;
      this.ui.pieceFeedback(''); // 「あれ？違う？」を消して問題文に戻す
    });
  }

  /** 開発者用（?debug のときだけ）：正解のピースを選んで決定する。演出も通常どおり再生する */
  devSolvePiece() {
    if (!this.config.debug || this.busy || this.currentScene.type !== 'piecePuzzle') return;
    const id = this.currentScene.puzzle;
    const piece = this.data.puzzles[id].pieces.find((p) => this.isCorrectPiece(id, p.id));
    if (!piece || this.state.solvedPuzzles[id]) return;
    this.state.pieceSelections[id] = piece.id;
    return this.confirmPiece();
  }

  /** 開発者用（?debug のときだけ）：パスワードを正解したことにして進む */
  devSolvePassword() {
    return this.act(async () => {
      if (!this.config.debug || this.currentScene.type !== 'password') return;
      this.ui.closeModal();
      await this.run(this.data.puzzles[this.currentScene.puzzle].onSolve);
    });
  }

  confirmPiece() {
    return this.act(async () => {
      const scene = this.currentScene;
      if (scene.type !== 'piecePuzzle') return;
      const id = scene.puzzle;
      const puzzle = this.data.puzzles[id];
      const pieceId = this.state.pieceSelections?.[id];
      if (this.state.solvedPuzzles[id] || !puzzle.pieces.some((p) => p.id === pieceId)) return;
      const ok = this.isCorrectPiece(id, pieceId);
      if (ok) {
        this.state.solvedPuzzles[id] = pieceId;
        await this.run(puzzle.onSolve);
        this.ui.pieceFeedback('');
        // 光る → 正しい位置へ移動（最後の問題は完成画像まで）。演出が終わるまで次の操作を受け付けない。
        await this.ui.playSolve(this.allPuzzlesSolved());
      } else {
        // 不正解：揺らしてから選択を外し、候補の並び順をシャッフルする。
        // 総当たりで順番に試すだけでは解けないようにするため。
        this.ui.pieceFeedback('あれ？違う？'); // 問題文の欄に出す。次の候補を選ぶと問題文に戻る
        await this.ui.playMiss();
        this.state.pieceSelections[id] = null;
        this.state.pieceOrders ??= {};
        this.state.pieceOrders[id] = shuffled(this.pieceOrder(id).map((piece) => piece.id));
        this.state.puzzlePages[id] = 0;
      }
    });
  }

  continuePuzzle() {
    return this.act(async () => {
      const scene = this.currentScene;
      if (scene.type !== 'piecePuzzle' || !this.state.solvedPuzzles[scene.puzzle]) return;
      await this.run(this.data.puzzles[scene.puzzle].onContinue);
    });
  }

  // ===== プレイヤー操作 =====
  tapHotspot(h) {
    return this.act(async () => {
      const sel = this.selected;
      if (sel) {
        // アイテムを持ってタップ：onItem[アイテムID] → onItem['*'] の順に探す
        this.selected = null;
        this.ui.renderInventory();
        const rules = h.onItem?.[sel] ?? h.onItem?.['*'];
        const done = rules && (await this.runRules(rules));
        if (!done) await this.ui.say([this.fmt('cantUse')]);
      } else {
        const done = await this.runRules(h.onTap);
        if (!done) await this.ui.say([this.fmt('nothing')]);
      }
    });
  }

  tapItem(id) {
    if (this.busy || this.ended) return;
    if (!this.selected) {                 // 選択
      this.selected = id;
      this.ui.renderInventory();
      const it = this.item(id);
      this.ui.showInfo(it.name, it.desc ?? '');
    } else if (this.selected === id) {    // 同じアイテム → 選択解除
      this.selected = null;
      this.ui.renderInventory();
      this.ui.showInfo('', '');
    } else {                              // 別のアイテム → 合成
      const a = this.selected;
      this.selected = null;
      this.act(() => this.combine(a, id));
    }
  }

  async combine(a, b) {
    const r = (this.data.recipes ?? []).find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
    if (!r || !this.check(r.if)) return this.ui.say([this.fmt('cantCombine')]);
    // 2つとも消して、結果を1つ目の位置に入れる
    const inv = this.state.inventory;
    const pos = Math.min(inv.indexOf(a), inv.indexOf(b));
    const rest = inv.filter((i) => i !== a && i !== b);
    rest.splice(pos, 0, r.result);
    this.state.inventory = rest;
    this.ui.renderInventory();
    await this.ui.say([this.fmt('combined', { item: this.item(r.result).name })]);
    if (r.do) await this.run(r.do);
  }

  hint() {
    return this.act(async () => {
      const h = (this.data.hints ?? []).find((h) => this.check(h.if));
      if (!h) {
        if (['story', 'piecePuzzle'].includes(this.currentScene.type)) return this.ui.showHint(this.fmt('noHint'), 'ヒント');
        return this.ui.say([this.fmt('noHint')]);
      }
      const texts = toArr(h.text);
      const lv = Math.min(this.state.hintLevels[h.id] ?? 0, texts.length - 1);
      if (['story', 'piecePuzzle'].includes(this.currentScene.type)) {
        this.ui.showHint(texts[lv], `ヒント ${lv + 1}/${texts.length}`);
      } else {
        await this.ui.say([texts[lv]], `ヒント ${lv + 1}/${texts.length}`);
      }
      this.state.hintLevels[h.id] = lv + 1;
    });
  }

  // ===== 会話・謎・エンディング =====
  async talk(id, nodeId = 'start') {
    const dlg = this.data.dialogues[id];
    let key = nodeId;
    while (key && !this.ended) {
      const n = dlg.nodes[key];
      const speaker = n.speaker ?? dlg.speaker ?? '';
      if (n.text) await this.ui.say(toArr(n.text), speaker);
      if (n.do) await this.run(n.do);
      if (this.ended) return;
      const choices = (n.choices ?? []).filter((c) => this.check(c.if));
      if (!choices.length) { key = n.next ?? null; continue; }
      const c = choices[await this.ui.choose(choices.map((c) => c.label))];
      if (c.do) await this.run(c.do);
      key = c.next ?? null;
    }
  }

  async puzzle(id) {
    const p = this.data.puzzles[id];
    const input = await this.ui.prompt(p.prompt, p.placeholder ?? '');
    if (input === null) return this.run(p.onCancel);
    const ok = toArr(p.answers).includes(hashAnswer(id, input));
    await this.run(ok ? p.onSolve : p.onFail);
  }

  async ending(id) {
    const e = this.data.endings[id];
    if (e.text) await this.ui.say(toArr(e.text));
    // 到達記録はセーブスロットとは別キー（はじめからでも消えない）
    const seen = (await this.storage.load('endings')) ?? [];
    if (!seen.includes(id)) { seen.push(id); await this.storage.save('endings', seen); }
    this.ended = true;
    this.ui.showEnding(e);
  }

  // ===== セーブ / ロード =====
  // 'auto' は自動セーブ（操作のたびに上書き）。1～3 はメニューからの手動セーブ。
  slotKey(n) { return `slot${n}`; }

  async hasAutoSave() { return !!(await this.storage.load(this.slotKey('auto'))); }

  /** 操作が終わるたびに、黙って自動セーブする。タイトルの「つづきから」はここから再開する */
  async autoSave() {
    if (!this.state || this.ended) return;
    await this.storage.save(this.slotKey('auto'), { saveVersion: this.data.meta.saveVersion, savedAt: Date.now(), state: this.state });
  }

  async continueGame() {
    if (await this.hasAutoSave()) return this.load('auto');
    this.ui.openMenu({ loadOnly: true });
  }

  async listSaves() {
    const list = [];
    for (let n = 1; n <= this.config.saveSlots; n++) {
      const d = await this.storage.load(this.slotKey(n));
      list.push(d ? { slot: n, savedAt: d.savedAt, sceneName: this.data.scenes[d.state?.scene]?.name } : { slot: n });
    }
    return list;
  }

  async save(n) {
    if (!this.state || this.busy) return;
    const ok = await this.storage.save(this.slotKey(n), {
      saveVersion: this.data.meta.saveVersion,
      savedAt: Date.now(),
      state: this.state,
    });
    this.ui.toast(ok ? `スロット${n}にセーブしました` : 'セーブに失敗しました');
  }

  async load(n) {
    const d = await this.storage.load(this.slotKey(n));
    if (!d) return this.ui.toast('データがありません');
    if (d.saveVersion !== this.data.meta.saveVersion) {
      return this.ui.toast('このセーブは現在のバージョンと互換性がありません', 3000);
    }
    this.ui.stopMusic();
    this.state = structuredClone(d.state);
    // シナリオ側で後から追加されたフラグを補う
    this.state.flags = { ...structuredClone(this.data.flags ?? {}), ...this.state.flags };
    this.state.hintLevels ??= {};
    this.state.storyLine ??= 0;
    this.state.puzzlePages ??= {};
    this.state.solvedPuzzles ??= {};
    this.state.pieceSelections ??= {};
    this.state.pieceOrders ??= {};
    this.selected = null;
    this.ended = false;
    this.ui.closeModal();
    this.ui.hideTitle();
    this.refresh();
    if (this.currentScene.type === 'password') this.ui.openPassword();
    if (!['story', 'piecePuzzle', 'password', 'music'].includes(this.currentScene.type)) this.ui.showInfo('', 'ロードしました。');
    this.ui.toast('ロードしました。');
  }
}
