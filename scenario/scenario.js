// ゲームの内容はこのファイルで編集する。関数を含めず、JSON互換のデータにする。
// 以前の脱出ゲームのサンプルは sample.js に保存してある。
//
// ── 最初に読む：このファイルの編集方法 ──────────────────────────────
// ・「//」から右側は説明（コメント）です。ゲームには表示されません。
// ・実際に変更するのは、コメントではなく、その下の設定値です。
// ・文章・画像パスは ' ' の内側だけを書き換えると安全です。
// ・行末のカンマ「,」、括弧「{}」「[]」、引用符「'」は残してください。
// ・例にある .png ファイルは、まだ存在しません。自分で画像を置いてから指定します。
// ・画像パスは index.html があるフォルダから数えます。
//   assets/img/my-character.png → assets → img の中の my-character.png。
//
// ── おすすめの編集順（下の【1】～【6】を検索してください） ──────────
// 【1】タイトル → 【2】最初の会話 → 【3】完成画像 → 【4】クリア後の会話
// → 【5】欠ける位置・候補画像 → 【6】ヒントと最後のメッセージ
// まずは【2】の speaker と最初の text だけ変えて、表示を確認してみてください。
//
// 現在の進行：intro → landscape → landscape2 → landscape3 → landscape4 → afterPuzzle
// → passwordGate（パスワード）→ extraStory（会話）→ musicFinale（音楽）→ complete（終了）
// intro / landscape などは内部で使う名前です。最初はそのままにしてください。
// 編集後：ファイルを保存 → ブラウザを更新 →「はじめから」で確認します。
// 「つづきから」は保存した途中の画面に戻るので、最初の会話を飛ばす場合があります。
export default {
  // 【1】ゲーム全体の設定
  meta: {
    // 保存データを区別する内部名。別のゲームを作るときに変えます。画面には出ません。
    id: 'birthday-puzzle',
    // 最初のタイトル画面の大きな文字と、ブラウザのタブ名が変わります。
    // 例：title: 'お誕生日おめでとう！',
    title: 'Forever Love',
    // 【入室パスワード】URLを開いたとき、タイトル画面でこのパスワードを聞きます（全員同じパスワード）。
    //   ・一度通った端末は覚えるので、次からは聞きません。パスワードを変えると、もう一度聞きます。
    //   ・変え方：tools/hash.html の「謎ID」に entry、「答え」に新しいパスワードを入れ、出た14文字を ['ここ'] に貼ります。
    //   ・例：'12694ed36cc8e8' は presentforyou（今のパスワード）。
    //   ・この行を消すと、パスワードを聞かずに始まります。
    //   ・遊べないようにするだけの簡易な鍵で、画像や曲のファイルそのものは守れません。
    entryPassword: ['12694ed36cc8e8'],
    // セーブ形式の世代。問題や候補のIDを変更・削除したら 1 → 2 のように増やします。
    // 文章や画像の差し替えだけなら、そのままで大丈夫です。
    saveVersion: 3,
    //「はじめから」で最初に表示するシーンの内部名。通常は変更しません。
    startScene: 'intro',
    // 元の脱出ゲーム用の持ち物設定。今回のパズルでは空のままでOKです。
    startItems: [],
  },
  // 正解したかを覚えるスイッチ。ヒントの切り替えに使うので、通常は変更しません。
  flags: { puzzle_solved: false },
  // 全問正解後に配布する画像。元画像とは別のファイルも指定できます。
  // 同じサイト内に置いたファイルを指定してください。画像変換せず、そのまま保存します。
  // EXIF / IPTC / XMPなどファイル内部のメタデータも元ファイルのまま保持します。
  // OSのファイルプロパティだけに記録された情報は画像に含まれない場合があります。
  rewardDownload: {
    url: 'assets/img/pass_ぴよぴよちゃんちゃんばーすでー.jpg',
    filename: 'pass_ぴよぴよちゃんちゃんばーすでー.jpg', // 保存時の名前。元の画像形式と拡張子を合わせます。
    label: '完成画像をダウンロード',
  },
  // 元の脱出ゲーム用。今回のカスタマイズでは、この2つは空のままでOKです。
  items: {},
  recipes: [],
  // scenes = 実際に表示する各画面。会話を増やす例は extraStory を見てください。
  scenes: {
    // 【2】パズルを始める前の会話画面
    intro: {
      // story = キャラクターとセリフの画面。種類なので変更しません。
      type: 'story',
      // 画面いちばん上、中央に表示する見出し。キャラ名とは別です。
      name: 'はじまりのお話',
      // キャラの後ろの背景画像。例：image: 'assets/img/my-background.png',
      image: 'assets/img/room-background.svg',
      // 大きく表示するキャラ画像。背景が透けるPNGなどを推奨。
      // 600×800pxなど、比率・ピクセル数は自由。比率を保って枠内に表示します。
      // この行を削除するか character: '' にすると、キャラを非表示にできます。
      // 例：character: 'assets/img/my-character.png',
      character: 'assets/img/kone_01.png',
      // 読み上げ等で使う画像の説明。通常の画面には文字として出ません。
      characterAlt: '案内役のキャラクター（仮）',
      // セリフ欄の上に表示する話者名。例：speaker: 'ミナ',
      speaker: '案内こね',
      // 1つの { text: '...' }, が1回分の表示です。「次へ」で次の行へ進みます。
      // 文中の \n は画面での改行です。引用符の中で直接改行せず、\n と書きます。
      // セリフを増やす：最後の行の下に { text: '追加のセリフだよ。' }, を追加。
      // セリフを減らす：不要な { text: '...' }, の行全体を削除（最低1行は残す）。
      // 1行だけ話者を変える例：{ speaker: 'あなた', text: 'ありがとう！' },
      // 1行だけ画像も変える：character: 'assets/img/warume_03.jpeg' をその行に追加。
      // 次の実例では、2つ目・3つ目のセリフにそれぞれ表示する画像を指定しています。
      // character を省略 → このシーンの既定画像。前のセリフの画像は引き継ぎません。
      // character: '' → そのセリフだけキャラを隠します（地の文などに使えます）。
      // 同じキャラを続けたい場合は、続くセリフにも同じ character を指定します。
      lines: [
        { text: 'こんちわー' },
        { text: 'なんかね' },
        { text: 'yo-tangからね' },
        { text: 'メッセージあるみたいだよ' },
        { text: 'ほんでね' },
        { text: '難しいからね' },
        { text: 'メタ情報で解くってさ' },
        // { text: '現場ネコに預けてるって' },
        // { text: '呼んでくるね' },
        // { speaker: '案内こね',
        //   character: 'assets/img/kone_03.png',
        //   characterAlt: '別のキャラクター',
        //   text: 'どしたの？' },
        { speaker: '案内こね',
          character: 'assets/img/kone_02.png',
          characterAlt: '別のキャラクター',
          text: 'ゲームする？' },
      ],
      // 最後のセリフに表示するボタンの文字。途中のボタンは「次へ」です。
      nextLabel: 'ゲームする',
      // 会話を読み終えたら landscape の画面に移動。表示文ではなく進行の設定です。
      onComplete: [{ go: 'landscape' }],
    },
    // 【3】パズル画面：ここで「完成画像」を指定します。
    // 下の puzzles.landscape は「この画像を使った問題のルール」です。両方で1問になります。
    landscape: {
      // piecePuzzle = ピースを選ぶ画面。変更しません。
      type: 'piecePuzzle',
      // パズル画面の上中央の見出し。
      name: 'パズル 1 / 4（左上）',
      // 欠けていない「完成状態」の画像を指定します。穴はゲーム側で重ねます。
      // 推奨例：1200×900px。image の指定は必須で、省略しても仮画像には戻りません。
      // 例：assets/img/my-puzzle.png を置いたら、次の行をそのパスに変更。
      // この画像の縦横比も、下の【5】imageAspect に指定してください。
      image: 'assets/img/puzzle_root.jpg',
      // 下の puzzles.landscape を使用する、という意味。画像名ではありません。
      puzzle: 'landscape',
      // 左上の戻るボタンで intro の会話の最初へ戻ります。
      back: 'intro',
      // 【ホットスポットのカスタマイズ】画像内の押せる範囲です。missingRect（穴）とは別です。
      // 使用するときは、以下の // hotspots ～ // ], の各行の先頭の // を外します。
      // rect は上側の表示画像枠に対する [左から%, 上から%, 幅%, 高さ%] です。
      // 拡大表示中はピース1枚が枠全体に表示されます。元画像の四隅の位置とは別です。
      // 例：[50, 0, 50, 50] → 右上の4分の1を押せる範囲にします。
      // 左+幅、上+高さを100以下にしてください。表示される絵と一緒に拡縮します。
      // id は範囲の内部名（同じ画面内で重複不可）、label は読み上げ・デバッグ用です。
      // say の文字を変えると、タップした際の説明パネルの文章が変わります。
      // hotspots: [
      //   {
      //     id: 'look_top_right', label: '右上を調べる',
      //     rect: [50, 0, 50, 50],
      //     onTap: [{ say: 'ここにタップしたときの説明を書きます。' }],
      //   },
      // ],
      // 範囲を増やすには、上の { id: ... }, を配列内に追加します。
      // ?debug 付きで開くと赤い枠とラベルで範囲を確認できます。
      // 問題2～4にも付けたい場合は、各シーンに同様の hotspots を追加します。
    },
    // 同じ元画像を使い、隠す位置だけを問題ごとに変えます。
    // 元画像を差し替えるときは、4シーンすべての image を同じパスに変更してください。
    landscape2: {
      type: 'piecePuzzle', name: 'パズル 2 / 4（右上）',
      image: 'assets/img/puzzle_root.jpg', puzzle: 'landscape2', back: 'landscape',
    },
    landscape3: {
      type: 'piecePuzzle', name: 'パズル 3 / 4（左下）',
      image: 'assets/img/puzzle_root.jpg', puzzle: 'landscape3', back: 'landscape2',
    },
    landscape4: {
      type: 'piecePuzzle', name: 'パズル 4 / 4（右下）',
      image: 'assets/img/puzzle_root.jpg', puzzle: 'landscape4', back: 'landscape3',
    },
    // 【4】正解したあとに表示する会話画面。【2】と同じ方法で編集できます。
    // intro のキャラ名や画像を変えても、ここの設定は自動では変わりません。
    // 同じキャラを出す場合は、こちらの character と speaker も合わせて変更します。
    afterPuzzle: {
      // ダウンロードリンクを出すのは、この会話シーンだけ。他シーンには付けません。
      allowDownload: true,
      type: 'story',
      name: 'つづきのお話',
      image: 'assets/img/room-background.svg',
      character: 'assets/img/kone_01.png',
      characterAlt: '案内こね',
      speaker: '案内こね',
      // 戻ると解き終えたパズルを再表示します。正解状態は維持されます。
      back: 'landscape4',
      lines: [
        { text: 'やったね！\n画像はダウンロードしておいてね！' },
        { text: 'ほいじゃ、最後のパスワードを入力してね' },
      ],
      nextLabel: 'パスワードを入力する',
      // 最後のボタンでパスワード入力へ。正解すると extraStory の会話へ進みます。
      onComplete: [{ go: 'passwordGate' }],
    },
    // afterPuzzleの次に入力ポップアップを表示。閉じてもボタンから再入力できます。
    passwordGate: {
      type: 'password', name: '最後のパスワード',
      image: 'assets/img/room-background.svg',
      puzzle: 'finalPassword', back: 'afterPuzzle',
      prompt: 'もう全部そろってるよ',
    },
    // 【追加シナリオの実例】新しい会話は scenes の中にこのように追加します。
    // extraStory は自分で付ける内部名。他のシーンと重複しない名前にします。
    // 追加しただけでは表示されません。直前の onComplete の go でつなぎます。
    extraStory: {
      type: 'story',
      name: '追加のお話',
      image: 'assets/img/room-background.svg',
      character: 'assets/img_singing/singing_01.webp',
      characterAlt: 'yo-tang',
      speaker: 'yo-tang',
      back: 'passwordGate',
      lines: [
        { text: 'お待たせー！' },
        { speaker: 'yo-tang',
        character: 'assets/img_singing/singing_02.webp',
        characterAlt: 'yo-tang',
        text: '賢いね！' },
        { speaker: 'yo-tang',
        character: 'assets/img_singing/singing_04.webp',
        characterAlt: 'yo-tang',
        text: 'かわいいね！' },
        { text: 'ところでね、' },
        { text: 'ちょっとした電子お手紙があるんだけど、' },
        { speaker: 'yo-tang',
        character: 'assets/img_singing/singing_02.webp',
        characterAlt: 'yo-tang',
        text: '読み上げるね' },
        { text: '【示談書】\nはいけー、ぴろたん様' },
        { text: 'このまえ、受理した、\nひがい届のことですが、' },
        { text: 'わたくし、yo-tangは現在、\nわるめになる修行中のため' },
        { text: '支払いをお寝坊します' },
        { text: 'たいへん、ごめんなさい。' },
        { text: 'かわりと言っちゃあなんですが' },
        { text: 'ぴろたんとの' },
        { text: '永遠の愛を誓います' },
        { text: 'それでは聞いてください。' },
        { text: 'X JAPAN' },
        { text: 'Forever Love' },
        { text: '作曲・作詞　yoshiki' },
        { text: '編曲　yo-tang' },



        // { speaker: 'yo-tang', character: 'yo-tang', text: 'ここには、キャラクターを表示しない文章も入れられます。' },
        // { text: '賢いね！' },
        // speaker: '' で名前欄も空にし、character: '' で画像も非表示にできます。
        // { speaker: '', character: '', text: 'ここには、キャラクターを表示しない文章も入れられます。' },
      ],
      // 最後のセリフのボタンを押すと音楽シーンが始まります。
      nextLabel: '音楽を聴く',
      onComplete: [{ go: 'musicFinale' }],
    },
    // 音楽ファイルを差し替え、at（曲の先頭からの秒数）とtextを編集してください。
    // atは0から昇順。最後のatは曲が終了する秒数より前に設定します。
    musicFinale: {
      type: 'music', name: '音楽とメッセージ',
      image: 'assets/img/room-background.svg',
      // character は singing を消したときに出る立ち絵。singing があるあいだは使いません。
      character: 'assets/img/kone_01.png', speaker: 'yo-tang',
      back: 'extraStory',
      // ── 歌っている簡易アニメーション ──────────────────────────────
      // 画面上側に、下の images の画像をフェードで切り替えながら表示します。
      // 「歌う画像」と「口を閉じた画像」を分けて登録し、曲のどこで歌うかを parts で決めます。
      // 切り替えは音楽の再生位置に合わせるので、一時停止すると止まり、シークすると追従します。
      //
      // 【画像を差し替える・増やす】images の sing / rest に画像のパスを並べます。
      //   ・sing：歌っている（口を開けた）画像。歌う区間で、上から順に切り替わります。
      //   ・rest：口を閉じた画像。前奏・間奏・後奏などの区間で使います。
      //   ・1枚だけでもOK。同じ画像を2回書くと、その画像が長めに出ます。
      //   ・新しい画像は assets/img_singing/ に置き、'assets/img_singing/ファイル名' と書きます。
      //   ・画像は 横3：縦4 の縦長の枠（今の画像は1086×1448px）に表示します。比率が違うと端が少し切れます。
      //   ・PNGのままだと重いので、WebPなどに変換した軽い画像を使います（今の画像は1枚約25KB）。
      //
      // 【歌う区間・口を閉じる区間を決める】parts に「at秒から、どちらを出すか」を並べます。
      //   ・{ at: 0, show: 'rest' } → 0秒から口を閉じた画像（rest）
      //   ・{ at: 2, show: 'sing' } → 2秒から歌う画像（sing）。次の行の秒数まで続きます。
      //   ・at は0から始めて、小さい順に並べます。行を足せば区間を増やせます。
      //   ・parts を行ごと消すと、曲の最初から最後まで歌う画像を出します。
      //
      // 【速さ】
      //   ・interval：同じ区間の中で、次の画像に替えるまでの秒数。大きいほどゆっくり。
      //   ・fade：次の画像へ変わるフェードの秒数。interval 以下にします。0 でパッと切り替え。
      //
      // singing: { から }, までをまるごと消すと、上の character の立ち絵に戻ります。
      singing: {
        images: {
          sing: [
            'assets/img_singing/singing_01.webp',
            'assets/img_singing/singing_03.webp',
            'assets/img_singing/singing_6.webp',
            'assets/img_singing/singing_04.webp',
          ],
          rest: [
            'assets/img_singing/singing_02.webp',
            'assets/img_singing/singing_05.webp',
          ],
        },
        // 今の曲（約1分49秒）で声が入っている区間に合わせています。息つぎ程度（1秒未満）の切れ目は歌ったままにしています。
        // 曲を差し替えたら python tools/find_vocal_parts.py を実行すると、声の区間を探してこの形で表示します（目安なので聞いて微調整）。
        parts: [
          { at: 0, show: 'rest' }, // 前奏
          { at: 31.3, show: 'sing' }, // さぁ二人で歩こうよ
          { at: 37, show: 'rest' },
          { at: 39.1, show: 'sing' }, // 時代の風は強いけど
          { at: 45.1, show: 'rest' },
          { at: 46.5, show: 'sing' }, // 変わり続けるこの時代に／変わらない愛があるのさ
          { at: 61.2, show: 'rest' }, // 間奏
          { at: 65.6, show: 'sing' }, // Forever Love 〜 最後の Forever Love
          { at: 101.2, show: 'rest' }, // 後奏
        ],
        interval: 1.6,
        fade: 0.6,
        alt: '歌っているキャラクター', // 読み上げ用の説明。画面には出ません。
      },
      music: {
        src: 'assets/audio/ForeverLove_short.mp3', // 約1分49秒の曲
        cues: [
          { at: 0, text: 'じゃあ、歌っていくね' },
          { at: 30, text: 'さぁ二人で歩こうよ' },
          { at: 38, text: '時代の風は強いけど' },
          { at: 46, text: '変わり続けるこの時代に' },
          { at: 52, text: '変わらない愛があるのさ' },
          { at: 66, text: 'Forever Love' },
          { at: 69, text: 'Forever Dream' },
          { at: 73, text: 'このままそばにいて' },
          { at: 80, text: '輝く季節が、永遠に変わるまで' },
          { at: 96, text: 'Forever Love' },
        ],
      },
      onComplete: [{ ending: 'complete' }],
    },
  },
  // 従来の分岐会話も引き続き利用できる（書き方は README.md）。
  dialogues: {},
  // 問題グループの定義。同じグループの中で正解済みのピースを、元画像での位置に並べて表示します。
  puzzleGroups: { picture: ['landscape', 'landscape2', 'landscape3', 'landscape4'] },
  puzzles: {
    // 【合言葉の変え方】answers には合言葉そのものではなく、計算した値（ハッシュ）を書きます。
    // ① tools/hash.html をローカルサーバーで開く ② 謎IDに finalPassword、答えに新しい合言葉を入れる
    // ③ 表示された14文字を answers: ['ここ'] に貼る。詳しくは README の「パスワード入力の設定」。
    // 例：'0682a4f239acf7' は birthday、'17debb732c46f4' は ぴよぴよちゃんちゃんばーすでー。
    finalPassword: {
      prompt: ' ',
      answers: ['17debb732c46f4'],
      // 正解したときに、上から順に実行すること。
      // ① celebrate：お祝いの演出。くす玉が割れて垂れ幕が下り、左右のクラッカーから肉球とハートの紙吹雪を何度も撃ちます。
      //    ・絵は assets/img/party/ の画像（差し替え方は README の「お祝いの演出の絵」）。
      //    ・celebrate の ' ' の中が垂れ幕の文字（縦書き）。\n で列を分けられます（右の列から読みます）。
      //      例：celebrate: 'ぴろたん\nお誕生日おめでとう！',
      //    ・文字が長いほど、垂れ幕の文字は小さくなります（枠からはみ出さないように）。
      //    ・label：演出のあとに出るボタンの文字。押すと ② へ進みます。省略すると「つづきへ」。
      //    ・演出が要らなくなったら、{ celebrate: ... }, の行をまるごと消します。
      // ② go：extraStory の会話へ進みます。
      onSolve: [
        { celebrate: '誕生日おめでとう！', label: 'つづきへ' },
        { go: 'extraStory' },
      ],
    },
    // 【5】各問4択：正解画像1枚＋不正解画像3枚。正解画像も自分で用意します。
    // 自動切り出し（crop）は使用しません。全候補を image で指定します。
    // 各問では選択中の候補1枚を上側いっぱいに拡大表示します。
    // 正解すると画像の周りが光り、そのピースが missingRect の位置へ縮みながら移動します。
    // これまでに正解したピースも元の位置に並べて表示し、だんだん完成画像に近づきます。
    // 不正解で「これにする」を押すと、選択を外して候補の並び順をシャッフルします。
    // 元画像全体は4問すべてに正解した後だけ表示します。
    // missingRect は各ピースの元画像での範囲。表示比率の計算に使い、候補の切り出しはしません。
    // 見本ファイル：assets/img/puzzle/question-1/ ～ question-4/
    // 各フォルダに correct.svg、wrong-01.svg、wrong-02.svg、wrong-03.svg があります。
    // 見本は「正解未設定用」「不正解未設定用」の画像です。本番の絵ではありません。
    //
    // 【画像の差し替え】
    // 例：question-1 に correct.png を置いたら、正解行を次のパスに変更します。
    // image: 'assets/img/puzzle/question-1/correct.png'
    // 不正解も wrong-01.png ～ wrong-03.png の3枚を置き、同じようにパスを変更。
    // ファイルを置くだけでは、設定の .svg は .png に変わりません。拡張子も書き換えます。
    // image: '' または image を省略 → 正誤に対応した共通の未設定画像を表示します。
    // 指定したファイルが存在しない・読めない場合も、未設定画像へ自動で切り替えます。
    // 共通画像の場所：assets/img/puzzle/placeholders/correct.svg と wrong.svg。
    // 未設定画像でも選択・採点できます。制作中は未設定画像の文字で正解が分かります。
    //
    // id と answers が採点の設定です。画像名では採点しません。通常は両方そのままでOK。
    // 採点を変更する場合だけ tools/hash.html で問題ID＋正解候補IDのハッシュを作ります。
    // 元画像は2000×1600px。各候補は1000×800px、または同じ5:4の比率で作ります。
    // 正解ピースは元画像の該当部分と一致させます（完成画像の表示には元画像を使います）。
    // missingRect: [左%, 上%, 幅%, 高さ%] は元画像全体を100%とした範囲です。
    // imageAspect は元画像の横:縦。別の元画像にした場合は4問とも変更します。
    // pageSize: 4 で正解1枚＋不正解3枚を、2列×2段で表示します。
    // 問題1：左上。画像は question-1 フォルダに配置します。
    landscape: {
      type: 'piece',
      revealGroup: 'picture',
      prompt: '左上はどれかなー？',
      boardAlt: '白紙から始まる問題。次は左上のピースを選びます。',
      pageSize: 4,
      imageAspect: [2000, 1600],
      missingRect: [0, 0, 50, 50],
      answers: ['110abf555f01c2'],
      pieces: [
        // 不正解1：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-1', image: 'assets/img/puzzle/question-1/wrong-01.png' },
        // 正解：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-2', image: 'assets/img/puzzle/question-1/correct.png' },
        // 不正解2：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-3', image: 'assets/img/puzzle/question-1/wrong-02.png' },
        // 不正解3：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-4', image: 'assets/img/puzzle/question-1/wrong-03.png' },
      ],
      onSolve: [],
      continueLabel: '次の問題へ',
      onContinue: [{ go: 'landscape2' }],
    },
    // 問題2：右上。画像は question-2 フォルダに配置します。
    landscape2: {
      type: 'piece',
      revealGroup: 'picture',
      prompt: '右上はどれかなー？',
      boardAlt: '左上が表示された問題。次は右上のピースを選びます。',
      pageSize: 4,
      imageAspect: [2000, 1600],
      missingRect: [50, 0, 50, 50],
      answers: ['12e428d85f2c99'],
      pieces: [
        // 不正解1：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-1', image: 'assets/img/puzzle/question-2/wrong-01.png' },
        // 不正解2：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-2', image: 'assets/img/puzzle/question-2/wrong-02.png' },
        // 不正解3：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-3', image: 'assets/img/puzzle/question-2/wrong-03.png' },
        // 正解：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-4', image: 'assets/img/puzzle/question-2/correct.png' },
      ],
      onSolve: [],
      continueLabel: '次の問題へ',
      onContinue: [{ go: 'landscape3' }],
    },
    // 問題3：左下。画像は question-3 フォルダに配置します。
    landscape3: {
      type: 'piece',
      revealGroup: 'picture',
      prompt: '左下はどれかなー？',
      boardAlt: '上半分が表示された問題。次は左下のピースを選びます。',
      pageSize: 4,
      imageAspect: [2000, 1600],
      missingRect: [0, 50, 50, 50],
      answers: ['12700c4826c5df'],
      pieces: [
        // 正解：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-1', image: 'assets/img/puzzle/question-3/correct.png' },
        // 不正解1：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-2', image: 'assets/img/puzzle/question-3/wrong-01.png' },
        // 不正解2：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-3', image: 'assets/img/puzzle/question-3/wrong-02.png' },
        // 不正解3：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-4', image: 'assets/img/puzzle/question-3/wrong-03.png' },
      ],
      onSolve: [],
      continueLabel: '次の問題へ',
      onContinue: [{ go: 'landscape4' }],
    },
    // 問題4：右下。画像は question-4 フォルダに配置します。
    landscape4: {
      type: 'piece',
      revealGroup: 'picture',
      prompt: '右下はどれかなー？',
      boardAlt: '左上・右上・左下が表示された問題。次は右下のピースを選びます。',
      pageSize: 4,
      imageAspect: [2000, 1600],
      missingRect: [50, 50, 50, 50],
      answers: ['1a7cbcb5a1ba24'],
      pieces: [
        // 不正解1：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-1', image: 'assets/img/puzzle/question-4/wrong-01.png' },
        // 不正解2：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-2', image: 'assets/img/puzzle/question-4/wrong-02.png' },
        // 正解：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-3', image: 'assets/img/puzzle/question-4/correct.png' },
        // 不正解3：この image のパスだけ自分の画像へ変更します。id は残してください。
        { id: 'piece-4', image: 'assets/img/puzzle/question-4/wrong-03.png' },
      ],
      onSolve: [{ set: 'puzzle_solved' }],
      continueLabel: '次へ',
      onContinue: [{ go: 'afterPuzzle' }],
    },
  },
  // 【6】ヒントと最後のメッセージ
  // text 内の文章が、ヒントボタンを押すごとに上から1つずつ表示されます。
  // 問題画像や候補数を変えたら、ヒントの文章も合わせます。
  hints: [
    { id: 'shape', if: { notFlag: 'puzzle_solved' }, text: [
      '隠れている四角の位置を確かめよう。左上・右上・左下・右下の順に出題されるよ。',
      '四角の境目で、絵の線や色がつながる候補を探してみよう。',
      '正解すると「次の問題へ」が表示されるよ。最後の問題はお話のつづきへ進めるよ。',
    ] },
    { id: 'solved', text: ['ピースは完成しているよ。「お話のつづきへ」で先に進もう。'] },
  ],
  // 最後に出る終了パネルの文。ここを友人へのメッセージに変更できます。
  // 例：endings: { complete: { title: 'お誕生日おめでとう！' } },
  endings: { complete: { title: '僕らの謎解きは続くよ、永遠に💛' } },
  // 元の脱出ゲーム用の定型文。今回のカスタマイズでは空のままでOKです。
  messages: {},
};
