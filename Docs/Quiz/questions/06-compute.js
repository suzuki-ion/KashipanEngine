// コンピュートシェーダー
QUIZ.add([
{
  id: 'compute-01', cat: 'compute', lv: 3, type: 'single',
  q: `GPU パーティクルのスポーン処理です。フリーリストの残りが **1個** のときに、スポーン要求 3件が同じ Dispatch で同時に処理されました。結果として正しいものはどれですか（この Dispatch の中ではフリーリストへの返却は起きないものとします）。`,
  code: { file: 'SH/Particle/ParticleSpawnCS.hlsl', line: 76, src: R`
⊘    // フリーリストから空きスロットを1つpopする。枯渇していた場合はカウンタを戻して諦める
    int oldCount;
    InterlockedAdd(gFreeListCounter[0], -1, oldCount);
    if (oldCount <= 0)
    {
        InterlockedAdd(gFreeListCounter[0], 1, oldCount);
        return;
    }
    uint slotIndex = gFreeList[oldCount - 1];` },
  choices: [
    `どのスレッドが先かに関わらず、ちょうど1つのスレッドだけが ⟦oldCount = 1⟧ を受け取り、⟦gFreeList[0]⟧ のスロットを使う。残り2つは ⟦oldCount <= 0⟧ になり、カウンタを1ずつ戻して諦める。最終的にカウンタは 0 になる`,
    `3つのスレッドがすべて ⟦gFreeList[0]⟧ を受け取り、同じスロットに3回書き込む`,
    `カウンタは −2 のまま残り、次のフレームのスポーンがすべて失敗する`,
    `アトミック操作が衝突して GPU がハングする`,
  ],
  answer: [0],
  exp: `⟦InterlockedAdd⟧ は「足す前の値」を返すアトミック操作なので、同時に呼んでも各スレッドが受け取る値は重なりません。カウンタ 1 に対して 3スレッドが −1 すると、受け取る値は（順番は不定ですが）1, 0, −1 の3つです。

- 1 を受け取ったスレッド: スロット ⟦gFreeList[1 − 1]⟧ を確保
- 0 と −1 を受け取ったスレッド: 確保できなかったので +1 して戻す

「まず減らしてから、足りなければ戻す」形にしているのは、**比較と減算を1つのアトミック操作で済ませる**ためです（「残りを読んでから減らす」と、読んだ後に別スレッドが減らす隙間ができます）。

途中でカウンタが一時的に負になりますが、同じ Dispatch の中では増やす側（返却）が無いので、全スレッドが終わればつじつまが合います。返却は別の Dispatch（ParticleUpdateCS）で行います。`,
  refs: [
    ['SH/Particle/ParticleSpawnCS.hlsl', 78, 'pop（−1 してから判定）'],
    ['KE/Objects/Components/ParticleSystemBase.h', 70, '⟦GPUParticleSpawnRequest⟧ の説明（スロットは GPU が決める）'],
  ],
},
{
  id: 'compute-02', cat: 'compute', lv: 2, type: 'single',
  q: `GPU パーティクルの更新シェーダーは、寿命が尽きたパーティクルをどう扱いますか。`,
  code: { file: 'SH/Particle/ParticleUpdateCS.hlsl', line: 142, src: R`
    particle.age += gDeltaTime;
    if (particle.age >= particle.lifetime)
    {
        particle.alive = 0;
        gParticles[index] = particle;

⊘        // このフレームで初めてalive→deadへ遷移した（＝上のalive==0チェックでは弾かれていない）
⊘        // スロットだけをフリーリストへ返却する。alive==0のまま毎フレーム早期returnする既存スロットは
⊘        // ここへは来ないため、二重返却は発生しない
        int oldCount;
        InterlockedAdd(gFreeListCounter[0], 1, oldCount);
        gFreeList[oldCount] = index;

        TransformationMatrix hidden;
        hidden.world = MakeScaleMatrix(float3(0.0f, 0.0f, 0.0f));
        gInstanceMatrices[index] = hidden;
        return;` },
  choices: [
    `そのフレームで生存から死亡に変わったスロットだけを、アトミックにフリーリストへ返す。インスタンス行列はスケール 0 にして見えなくし、描画するインスタンス数は変えない`,
    `生きているパーティクルを配列の前方へ詰め直し（コンパクション）、描画数を減らす`,
    `死亡したパーティクルの情報を CPU へ読み戻し、CPU 側でスロットを回収する`,
    `毎フレーム、死亡しているすべてのスロットをフリーリストへ積み直す`,
  ],
  answer: [0],
  exp: `- ⟦alive⟧ が既に 0 のスロットは、シェーダーの冒頭で早期 return するので、**返却されるのは生→死に変わった瞬間の1回だけ**です。二重に返すとフリーリストに同じスロットが2回入り、2つのパーティクルが同じスロットを奪い合ってしまいます
- push は ⟦InterlockedAdd(+1)⟧ の戻り値（足す前の値）を書き込み位置にする、スタックの定番パターンです
- 描画は全スロットぶんのインスタンス数のまま行い、死んだスロットはスケール 0 の行列で**面積ゼロ**にして消します。インスタンス数を GPU から読み戻す必要がなく、CPU と GPU の同期待ちが起きません

フリーリストは、GPU バッファを作り直した直後に ⟦ParticleFreeListInit⟧ パイプラインで 0..capacity−1 を積み直して初期化します。`,
  refs: [
    ['SH/Particle/ParticleUpdateCS.hlsl', 152, '返却（push）'],
    ['KE/Objects/Components/ParticleSystemBase.h', 118, 'フリーリスト初期化パイプライン用の定数'],
  ],
},
{
  id: 'compute-03', cat: 'compute', lv: 1, type: 'single',
  q: `GPU シミュレーションを使わない（CPU 側の）パーティクルシステムは、パーティクルをどのように管理していますか。`,
  choices: [
    `Max Particles 個の子オブジェクトを先に生成してプールしておき、発生・消滅は ⟦SetActive⟧ の切り替えで表す`,
    `発生するたびに子オブジェクトを生成し、寿命が来たら削除する`,
    `パーティクルはオブジェクトにせず、1つの頂点バッファに座標だけを書き込む`,
    `GPU シミュレーションと同じフリーリストを CPU 側でも使い、StructuredBuffer に書き込む`,
  ],
  answer: [0],
  exp: `クラスのドキュメントコメントにある通り、オブジェクトの生成・削除を毎フレーム繰り返すと、メモリ確保やコンポーネントの初期化・終了のコストがかかります。あらかじめ上限数のオブジェクトを作っておき、有効・無効の切り替えで使い回す**オブジェクトプール**にしています。

移動と重力は Velocity コンポーネントが担当し、2D と 3D の違いは「描画コンポーネントを追加するコールバック（setupVisual）」だけを派生クラスから受け取ります。

GPU シミュレーションを有効にすると、このプールは使わず、コンピュートシェーダーが位置・回転・スケール・寿命を計算し、専用の描画パスがその結果を直接インスタンス描画します。`,
  refs: [
    ['KE/Objects/Components/ParticleSystemBase.h', 178, 'クラスの設計コメント'],
  ],
},
{
  id: 'compute-04', cat: 'compute', lv: 2, type: 'single',
  q: `Renderer の構築時に1回だけ実行される ⟦BlueNoiseGenerator⟧（ディザ用のブルーノイズ閾値テーブルの生成）の処理順として正しいものはどれですか。`,
  choices: [
    `白色ノイズ → 2次元 DFT → 周波数フィルタ（低周波を抑える） → 逆 DFT → バイトニックソートで順位付け → 0〜1 に正規化`,
    `白色ノイズ → バイトニックソートで順位付け → 2次元 DFT → 周波数フィルタ → 逆 DFT → 正規化`,
    `2次元 DFT → 白色ノイズを加算 → 高周波を抑えるフィルタ → 逆 DFT → 正規化`,
    `白色ノイズ → ガウスぼかし → 元のノイズとの差を取る → 正規化`,
  ],
  answer: [0],
  exp: `ブルーノイズは「**低周波成分が少ない**（＝値の近い点が固まらず、均一に散らばる）」ノイズです。

1. 白色ノイズを作る（全周波数が均等）
2. 2次元 DFT で周波数領域へ変換
3. 低周波を抑えるフィルタをかける
4. 逆 DFT で空間領域へ戻す
5. 値の大きさで順位を付ける（バイトニックソート）
6. 順位を 0〜1 に正規化する

DFT は FFT ではなく **O(N⁴) の直接計算**です（N = 64）。共有メモリを使うバタフライ演算の実装・検証コストに比べ、起動時に1回だけなら直接計算でも十分速い、という判断がドキュメントコメントに書かれています。

ちなみにガウスぼかしとの差を取る方法（選択肢 4）は、空間領域だけで近似的にブルーノイズを作る別の手法（void-and-cluster 法など）に近い考え方です。`,
  refs: [
    ['KE/Graphics/BlueNoiseGenerator.h', 14, '処理の流れと設計判断'],
    ['KE/Graphics/BlueNoiseGenerator.h', 50, '⟦kSize = 64⟧'],
  ],
},
{
  id: 'compute-05', cat: 'compute', lv: 3, type: 'single',
  q: `ブルーノイズ生成では、フィルタ後の値をそのまま使わず、ソートして「順位」に置き換えてから正規化しています。その目的として正しいものはどれですか。`,
  choices: [
    `フィルタ後の値は分布が中央に偏る（正規分布に近い）ため、順位に置き換えて 0〜1 の各閾値がちょうど1回ずつ現れる一様分布にする。ディザの閾値は一様でないと、明るさによって点の数が正しい割合にならない`,
    `GPU のメモリアクセスを連続にして、ピクセルシェーダーでの読み込みを速くするため`,
    `同じ値が2つ以上あると DFT が発散するため`,
    `ソートしておくと、テーブルを二分探索で引けるようになるため`,
  ],
  answer: [0],
  exp: `ディザでは「閾値より明るければ点を打つ」ので、閾値が 0〜1 に**一様**に分布していないと、例えば明るさ 0.5 で点が 50% にならず、階調がずれます。

DFT・フィルタ・逆 DFT を通した値は、多数の値を足し合わせた結果なので中心極限定理によって正規分布に近づき、中央付近に集中します。そこで値そのものは捨てて**順位だけ**を使います（ヒストグラム平坦化と同じ考え方）。並び方（どの位置が大きくどこが小さいか）というブルーノイズの性質は順位に残ります。

結果は 64×64 = 4096 個の、**重複の無い** 0〜1 の閾値になり、⟦StructuredBuffer<float>⟧ として ObjectPS.hlsl から参照されます。`,
  refs: [
    ['KE/Graphics/BlueNoiseGenerator.h', 14, '「重複の無い0〜1のディザ閾値」'],
  ],
},
{
  id: 'compute-06', cat: 'compute', lv: 3, type: 'single',
  q: `ブルーノイズの順位付けは「グローバル実装」のバイトニックソートで、ステージとステップの組ごとに1回 Dispatch します。要素数 4096（64×64）のとき、ソートのための Dispatch は何回ですか。`,
  code: { file: 'KE/Graphics/BlueNoiseGenerator.cpp', line: 205, src: R`
                size_t passIndex = 0;
                for (std::uint32_t blockSize = 2; blockSize <= total; blockSize *= 2) {
                    for (std::uint32_t compareDistance = blockSize / 2; compareDistance > 0; compareDistance /= 2) {
                        auto *sortConstants = sortConstantBuffers[passIndex].get();
                        UploadConstants(sortConstants, SortConstants{ total, blockSize, compareDistance, 0 });
                        binder.Bind("Compute:BlueNoiseSortConstants", sortConstants);
                        binder.Bind("Compute:gSortKeys", sortKeys_.get());
                        binder.Bind("Compute:gSortIndices", sortIndices_.get());
                        commandList->Dispatch(group1D, 1, 1);
                        UavBarrier(commandList, sortKeys_.get());
                        UavBarrier(commandList, sortIndices_.get());
                        ++passIndex;` },
  choices: [`78 回`, `12 回`, `144 回`, `4096 回`],
  answer: [0],
  exp: `4096 = 2¹² なので、⟦blockSize⟧ は 2, 4, …, 4096 の **12 段階**です。⟦blockSize = 2^k⟧ の段階では ⟦compareDistance⟧ が 2^(k−1), …, 1 の **k 回**なので、合計は

1 + 2 + … + 12 = 12 × 13 / 2 = **78 回**

コードにはほかにも大事な点があります。

- **パスごとに別の定数バッファ**（⟦sortConstantBuffers[passIndex]⟧）を使っている。すべてのパスは1つのコマンドリストに記録され、GPU で実行されるのは後なので、1つの定数バッファを使い回すと、実行時には最後に書いた値しか残っていない
- 各パスの後に **UAV バリア**を入れ、前のパスの書き込みが終わってから次のパスが読むようにしている
- バイトニックソートは要素数が 2 の累乗であることを前提にしたアルゴリズムで、64×64 はちょうど条件を満たす`,
  refs: [
    ['KE/Graphics/BlueNoiseGenerator.cpp', 200, 'バイトニックソートのループ'],
  ],
},
]);
