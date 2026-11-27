// 仮のピースをSVGで描く。画像を指定したピースにも差し替え可能。
export function pieceArt(piece, puzzle, isCorrect = false) {
  const frame = document.createElement('div');
  frame.className = 'piece-art';
  const rect = puzzle.missingRect;
  const aspect = puzzle.imageAspect ?? [4, 3];
  frame.style.setProperty('--piece-ratio', String((rect[2] * aspect[0]) / (rect[3] * aspect[1])));
  frame.style.aspectRatio = 'var(--piece-ratio)';
  if (piece.crop) {
    // 完成画像の指定範囲を表示する。画像ファイルを生成する必要はない。
    const crop = piece.crop === true ? rect : piece.crop;
    const img = document.createElement('img');
    img.src = puzzle.image;
    img.alt = '';
    Object.assign(img.style, {
      position: 'absolute', width: `${10000 / crop[2]}%`, height: `${10000 / crop[3]}%`,
      left: `${-100 * crop[0] / crop[2]}%`, top: `${-100 * crop[1] / crop[3]}%`,
      maxWidth: 'none',
    });
    frame.append(img);
    return frame;
  }
  if (piece.image || (!piece.crop && !piece.line)) {
    const img = document.createElement('img');
    const fallback = `assets/img/puzzle/placeholders/${isCorrect ? 'correct' : 'wrong'}.svg`;
    img.onerror = () => {
      img.onerror = null; // 未設定画像自体が読めない場合の繰り返しを防ぐ。
      img.src = fallback;
      img.alt = isCorrect ? '正解未設定用' : '不正解未設定用';
      img.dataset.fallback = 'true';
    };
    img.src = piece.image || fallback;
    img.alt = '';
    if (!piece.image) {
      img.alt = isCorrect ? '正解未設定用' : '不正解未設定用';
      img.dataset.fallback = 'true';
    }
    frame.append(img);
    return frame;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const outline = document.createElementNS(ns, 'polygon');
  outline.setAttribute('points', '1,1 99,1 99,99 1,99');
  outline.setAttribute('fill', '#fff');
  outline.setAttribute('stroke', '#555');
  outline.setAttribute('stroke-width', '2');
  outline.setAttribute('stroke-linejoin', 'round');
  const line = document.createElementNS(ns, 'polyline');
  line.setAttribute('points', piece.line);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#999');
  line.setAttribute('stroke-width', '2');
  svg.append(outline, line);
  frame.append(svg);
  return frame;
}
