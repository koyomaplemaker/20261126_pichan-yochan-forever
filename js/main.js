// 起動処理。部品を組み立てて接続するだけ。
import { CONFIG } from './config.js';
import { loadScenario } from './loader.js';
import { UI } from './ui.js';
import { Engine } from './engine.js';
import { createLocalStorageAdapter } from './storage.js';
import { validate } from './validate.js';
import { entryGate } from './entry-gate.js';

// 比率を CSS に反映
const root = document.documentElement.style;
root.setProperty('--ar-w', String(CONFIG.frameAspect[0]));
root.setProperty('--ar-h', String(CONFIG.frameAspect[1]));
root.setProperty('--img-w', String(CONFIG.imageAspect[0]));
root.setProperty('--img-h', String(CONFIG.imageAspect[1]));

const scenario = await loadScenario();
document.title = scenario.meta.title;

const ui = new UI(CONFIG);
// 保存先を DB に変える場合はここを差し替える
const storage = createLocalStorageAdapter(`nazo:${scenario.meta.id ?? 'game'}:`);
const engine = new Engine(scenario, ui, storage, CONFIG);
ui.bind(engine);

// シナリオ検証
const report = validate(scenario);
report.errors.forEach((m) => console.error('[シナリオ]', m));
report.warnings.forEach((m) => console.warn('[シナリオ]', m));
ui.setIssues(report);
ui.setDebug(CONFIG.debug);
if (CONFIG.debug && report.errors.length) ui.toast(`シナリオエラー ${report.errors.length}件（メニュー参照）`, 3000);

// 画像の先読み（小規模前提。大規模なら隣接シーンだけにする）
const images = new Set();
for (const s of Object.values(scenario.scenes)) {
  images.add(s.image);
  if (s.character) images.add(s.character);
  for (const line of s.lines ?? []) if (line.character) images.add(line.character);
  for (const cue of s.music?.cues ?? []) if (cue.character) images.add(cue.character);
  for (const frame of [...(s.singing?.images?.sing ?? []), ...(s.singing?.images?.rest ?? [])]) images.add(frame);
  (s.overlays ?? []).forEach((o) => images.add(o.image));
}
for (const puzzle of Object.values(scenario.puzzles ?? {})) {
  for (const piece of puzzle.pieces ?? []) if (piece.image) images.add(piece.image);
}
ui.preload(images);

// 開発者用のシーン移動パネル。?debug のときだけ読み込む（通常のURLではファイル自体を読まない）
if (CONFIG.debug) (await import('./dev-panel.js')).installDevPanel(engine, ui);

// 入室パスワード（scenario.js の meta.entryPassword）。合うまでタイトル画面で待つ。?debug のときは聞かない
await entryGate({
  answers: scenario.meta.entryPassword, title: scenario.meta.title,
  storageKey: `nazo:${scenario.meta.id ?? 'game'}:entry`, skip: CONFIG.debug,
});

engine.showTitle();
