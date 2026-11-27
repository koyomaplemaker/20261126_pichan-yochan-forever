// シナリオデータの参照ミスを検出する。起動時に実行され、結果はコンソールと
// デバッグメニューに出る。エラー＝動作が壊れる、警告＝意図通りか確認推奨。
import { toArr, normalizeRules, actionType } from './util.js';

export function validate(d) {
  const errors = [];
  const warnings = [];
  const err = (w, m) => errors.push(`${w}: ${m}`);
  const warn = (w, m) => warnings.push(`${w}: ${m}`);

  const scenes = d.scenes ?? {};
  const items = d.items ?? {};
  const flags = d.flags ?? {};
  const dialogues = d.dialogues ?? {};
  const puzzles = d.puzzles ?? {};
  const endings = d.endings ?? {};
  const usedFlags = new Set();
  if (d.rewardDownload && typeof d.rewardDownload.url !== 'string') err('rewardDownload', 'url に配布画像のパスを指定する');
  function checkRect(r, w) {
    if (!Array.isArray(r) || r.length !== 4 || r.some((n) => !Number.isFinite(n)) || r[0] < 0 || r[1] < 0 || r[2] <= 0 || r[3] <= 0 || r[0] + r[2] > 100 || r[1] + r[3] > 100) err(w, '画像内の [左%, 上%, 幅%, 高さ%] を指定する');
  }

  const needItem = (id, w) => { if (!(id in items)) err(w, `存在しないアイテム "${id}"`); };
  const needScene = (id, w) => { if (!(id in scenes)) err(w, `存在しないシーン "${id}"`); };
  const useFlag = (f, w) => {
    usedFlags.add(f);
    if (!(f in flags)) warn(w, `flags に宣言されていないフラグ "${f}"（綴り間違い？）`);
  };

  function cond(c, w) {
    if (c == null) return;
    if (Array.isArray(c)) return c.forEach((x) => cond(x, w));
    for (const [k, v] of Object.entries(c)) {
      switch (k) {
        case 'flag': case 'notFlag': toArr(v).forEach((f) => useFlag(f, w)); break;
        case 'has': case 'notHas': toArr(v).forEach((i) => needItem(i, w)); break;
        case 'any': toArr(v).forEach((x) => cond(x, w)); break;
        case 'not': cond(v, w); break;
        case 'scene': needScene(v, w); break;
        default: err(w, `不明な条件 "${k}"`);
      }
    }
  }

  function actions(list, w) {
    toArr(list).forEach((a, i) => {
      const at = `${w}[${i}]`;
      const t = actionType(a);
      switch (t) {
        case 'if': cond(a.if, at); actions(a.then, `${at}.then`); actions(a.else, `${at}.else`); break;
        case 'say': if (!toArr(a.say).length) warn(at, 'say が空'); break;
        case 'give': case 'take': toArr(a[t]).forEach((id) => needItem(id, at)); break;
        case 'set': case 'unset': toArr(a[t]).forEach((f) => useFlag(f, at)); break;
        case 'go': needScene(a.go, at); break;
        case 'talk':
          if (!(a.talk in dialogues)) err(at, `存在しない会話 "${a.talk}"`);
          else if (!((a.node ?? 'start') in (dialogues[a.talk].nodes ?? {}))) err(at, `会話 "${a.talk}" にノード "${a.node ?? 'start'}" がない`);
          break;
        case 'puzzle': if (!(a.puzzle in puzzles)) err(at, `存在しない謎 "${a.puzzle}"`); break;
        case 'ending': if (!(a.ending in endings)) err(at, `存在しないエンディング "${a.ending}"`); break;
        case 'celebrate':
          if (typeof a.celebrate !== 'string' || !a.celebrate.trim()) err(at, 'celebrate に垂れ幕の文字がない');
          if (a.label != null && typeof a.label !== 'string') err(at, 'celebrate の label は文字で書く');
          break;
        default: err(at, `不明なアクション ${JSON.stringify(a)}`);
      }
    });
  }

  function rules(r, w) {
    normalizeRules(r).forEach((rule, i) => {
      cond(rule.if, `${w}#${i}`);
      actions(rule.do, `${w}#${i}`);
    });
  }

  // meta
  const m = d.meta ?? {};
  if (!m.id) warn('meta', 'id がない（セーブデータのキーに使う）');
  if (m.saveVersion == null) warn('meta', 'saveVersion がない');
  if (!m.startScene) err('meta', 'startScene がない'); else needScene(m.startScene, 'meta.startScene');
  toArr(m.startItems).forEach((id) => needItem(id, 'meta.startItems'));
  // 入室パスワードはハッシュ値（14文字の0〜9・a〜f）。パスワードそのものを書くと、誰も入れなくなる
  toArr(m.entryPassword).forEach((h) => {
    if (!/^[0-9a-f]{14}$/.test(h)) err('meta', `entryPassword「${h}」がハッシュ値ではない（tools/hash.html で謎ID entry として作る）`);
  });

  // scenes
  for (const [sid, s] of Object.entries(scenes)) {
    const w = `scenes.${sid}`;
    if (!s.image) err(w, 'image がない');
    if (s.type && !['story', 'piecePuzzle', 'password', 'music'].includes(s.type)) err(w, `不明な画面タイプ "${s.type}"`);
    if (s.back) needScene(s.back, `${w}.back`);
    if (s.type === 'story') {
      if (!Array.isArray(s.lines) || !s.lines.length) err(w, 'lines にセリフを1つ以上指定する');
      else s.lines.forEach((line, i) => {
        if (typeof line.text !== 'string' || !line.text.trim()) err(`${w}.lines[${i}]`, 'text がない');
        for (const key of ['character', 'characterAlt', 'speaker']) {
          if (line[key] != null && typeof line[key] !== 'string') err(`${w}.lines[${i}]`, `${key} は文字列で指定する`);
        }
      });
      if (!toArr(s.onComplete).length) err(w, 'onComplete に会話後のアクションを指定する');
      actions(s.onComplete, `${w}.onComplete`);
    }
    if (s.type === 'piecePuzzle' && puzzles[s.puzzle]?.type !== 'piece') err(w, 'puzzle に type: piece の問題IDを指定する');
    if (s.type === 'password' && (!puzzles[s.puzzle] || puzzles[s.puzzle].type === 'piece')) err(w, 'puzzle に文字入力問題IDを指定する');
    if (s.type === 'music') {
      if (!s.music?.src) err(w, 'music.src がない');
      if (s.singing != null) {
        const { sing = [], rest = [] } = s.singing.images ?? {};
        const lists = [sing, rest];
        if (lists.some((l) => !Array.isArray(l) || l.some((x) => typeof x !== 'string' || !x)) || !sing.length && !rest.length) {
          err(w, 'singing.images の sing（歌う）か rest（口を閉じる）に画像パスを1つ以上並べる');
        }
        const parts = s.singing.parts;
        if (parts != null && (!Array.isArray(parts) || parts.some((p, i) => !Number.isFinite(p.at) || p.at < 0 || (i > 0 && p.at <= parts[i - 1].at) || !['sing', 'rest'].includes(p.show)))) {
          err(w, "singing.parts は { at: 秒, show: 'sing' または 'rest' } を秒数の小さい順に並べる");
        }
        if (s.singing.interval != null && !(s.singing.interval > 0)) err(w, 'singing.interval は0より大きい秒数にする');
        if (s.singing.fade != null && !(s.singing.fade >= 0 && s.singing.fade <= (s.singing.interval ?? 1.2))) err(w, 'singing.fade は0以上、interval 以下の秒数にする');
      }
      const cues = s.music?.cues;
      if (!Array.isArray(cues) || !cues.length || cues[0].at !== 0) err(w, 'music.cues は0秒から開始する');
      else cues.forEach((cue, i) => {
        if (!Number.isFinite(cue.at) || cue.at < 0 || (i > 0 && cue.at <= cues[i - 1].at) || !cue.text) err(w, 'cues に昇順の秒数 at とセリフ text を指定する');
      });
      actions(s.onComplete, `${w}.onComplete`);
    }
    rules(s.onEnter, `${w}.onEnter`);
    (s.overlays ?? []).forEach((o, i) => {
      if (!o.image) err(`${w}.overlays[${i}]`, 'image がない');
      cond(o.if, `${w}.overlays[${i}]`);
    });
    const ids = new Set();
    (s.hotspots ?? []).forEach((h, i) => {
      const hw = `${w}.hotspots.${h.id ?? i}`;
      if (!h.id) warn(hw, 'id がない');
      else if (ids.has(h.id)) err(hw, 'id が重複');
      ids.add(h.id);
      const r = h.rect;
      if (!Array.isArray(r) || r.length !== 4 || r.some((n) => typeof n !== 'number')) {
        err(hw, 'rect は [x, y, 幅, 高さ] の数値4つ（%）');
      } else if (r[0] < 0 || r[1] < 0 || r[0] + r[2] > 100.5 || r[1] + r[3] > 100.5) {
        warn(hw, 'rect が画像の外にはみ出している');
      }
      cond(h.if, hw);
      if (!h.onTap && !h.onItem) warn(hw, 'onTap も onItem もない');
      rules(h.onTap, `${hw}.onTap`);
      for (const [itemId, r2] of Object.entries(h.onItem ?? {})) {
        if (itemId !== '*') needItem(itemId, `${hw}.onItem`);
        rules(r2, `${hw}.onItem.${itemId}`);
      }
    });
  }

  // items
  for (const [id, it] of Object.entries(items)) if (!it.name) warn(`items.${id}`, 'name がない');

  // recipes
  (d.recipes ?? []).forEach((r, i) => {
    const w = `recipes[${i}]`;
    [r.a, r.b, r.result].forEach((id) => needItem(id, w));
    cond(r.if, w);
    actions(r.do, w);
  });

  // dialogues
  for (const [did, dlg] of Object.entries(dialogues)) {
    const nodes = dlg.nodes ?? {};
    for (const [nid, n] of Object.entries(nodes)) {
      const w = `dialogues.${did}.${nid}`;
      actions(n.do, `${w}.do`);
      if (n.next && !(n.next in nodes)) err(w, `next のノード "${n.next}" がない`);
      (n.choices ?? []).forEach((c, i) => {
        const cw = `${w}.choices[${i}]`;
        if (!c.label) err(cw, 'label がない');
        cond(c.if, cw);
        actions(c.do, cw);
        if (c.next && !(c.next in nodes)) err(cw, `next のノード "${c.next}" がない`);
      });
    }
  }

  // puzzles
  for (const [pid, p] of Object.entries(puzzles)) {
    const w = `puzzles.${pid}`;
    if (!toArr(p.answers).length) err(w, 'answers（ハッシュ値）がない');
    if (toArr(p.answers).some((a) => !/^[0-9a-f]{14}$/.test(a))) warn(w, 'answers にハッシュ値以外が入っている（平文の答えを書いていないか？）');
    actions(p.onSolve, `${w}.onSolve`);
    actions(p.onFail, `${w}.onFail`);
    actions(p.onCancel, `${w}.onCancel`);
    actions(p.onContinue, `${w}.onContinue`);
    if (p.type === 'piece') {
      if (!p.prompt) err(w, 'prompt がない');
      if (!Number.isInteger(p.pageSize ?? 6) || (p.pageSize ?? 6) < 1) err(w, 'pageSize は1以上の整数');
      const pieceIds = new Set();
      if (!Array.isArray(p.pieces) || !p.pieces.length) err(w, 'pieces がない');
      else p.pieces.forEach((piece, i) => {
        const pw = `${w}.pieces[${i}]`;
        if (!piece.id || pieceIds.has(piece.id)) err(pw, 'id がない、または重複');
        pieceIds.add(piece.id);
        // image: '' は未設定画像へフォールバックするため有効。
        if (piece.image != null && typeof piece.image !== 'string') err(pw, 'image はパスの文字列で指定する');
        if (piece.crop && piece.crop !== true) checkRect(piece.crop, `${pw}.crop`);
      });
      checkRect(p.missingRect, `${w}.missingRect`);
      if (p.revealGroup) {
        const group = d.puzzleGroups?.[p.revealGroup];
        if (!Array.isArray(group) || !group.includes(pid)) err(w, 'revealGroup に自分を含む puzzleGroups の名前を指定する');
      }
      if (p.imageAspect && (!Array.isArray(p.imageAspect) || p.imageAspect.length !== 2 || p.imageAspect.some((n) => !Number.isFinite(n) || n <= 0))) err(w, 'imageAspect は [横, 縦] の正の数値');
      if (!toArr(p.onContinue).length) err(w, 'onContinue にクリア後のアクションを指定する');
    }
  }

  // hints
  for (const [id, group] of Object.entries(d.puzzleGroups ?? {})) {
    if (!Array.isArray(group) || !group.length || new Set(group).size !== group.length) err(`puzzleGroups.${id}`, '重複のない問題IDの配列を指定する');
    else group.forEach((pid) => {
      if (puzzles[pid]?.type !== 'piece') err(`puzzleGroups.${id}`, `存在しないピース問題 "${pid}"`);
    });
  }
  const hintIds = new Set();
  (d.hints ?? []).forEach((h, i) => {
    const w = `hints[${i}]`;
    if (!h.id) err(w, 'id がない');
    else if (hintIds.has(h.id)) err(w, 'id が重複');
    hintIds.add(h.id);
    if (!toArr(h.text).length) err(w, 'text がない');
    cond(h.if, w);
  });

  // endings
  for (const [eid, e] of Object.entries(endings)) if (!e.title) warn(`endings.${eid}`, 'title がない');

  // 宣言だけされて使われていないフラグ
  for (const f of Object.keys(flags)) if (!usedFlags.has(f)) warn(`flags.${f}`, 'どこからも使われていない');

  return { errors, warnings };
}
