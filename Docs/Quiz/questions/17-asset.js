// アセット（プリミティブメッシュの生成・音声の再生・フォントアトラス）
QUIZ.add([
{
  id: 'asset-01', cat: 'asset', lv: 1, type: 'single',
  q: `エンジン組み込みの UVSphere を生成する処理です。できあがるメッシュの頂点数とインデックス数の組み合わせはどれですか。`,
  code: { file: 'KE/Assets/PrimitiveMeshGenerator.cpp', line: 337, src: R`
void GenerateUVSphere(std::vector<Vertex> &verts, std::vector<uint32_t> &idx) {
    constexpr int stacks = 16;
    constexpr int slices = 32;
...
    for (int j = 0; j < stacks; ++j) {
        for (int i = 0; i < slices; ++i) {
...
            const uint32_t base = static_cast<uint32_t>(verts.size());
            verts.push_back(MakeVertex(n00 * radius, n00, u0, v0));
            verts.push_back(MakeVertex(n10 * radius, n10, u1, v0));
            verts.push_back(MakeVertex(n11 * radius, n11, u1, v1));
            verts.push_back(MakeVertex(n01 * radius, n01, u0, v1));
            // (i,j),(i+1,j),(i+1,j+1),(i,j+1) はCCW(外側から見て)の順で並ぶため、そのままの順で積む
            idx.push_back(base + 0); idx.push_back(base + 1); idx.push_back(base + 2);
            idx.push_back(base + 0); idx.push_back(base + 2); idx.push_back(base + 3);` },
  choices: [`頂点 2048、インデックス 3072`, `頂点 561、インデックス 3072`, `頂点 2048、インデックス 6144`, `頂点 512、インデックス 1536`],
  answer: [0],
  exp: `緯度方向 16 × 経度方向 32 = **512 個の四角形**を作ります。

- 頂点: 四角形ごとに自分専用の4頂点を追加する → 512 × 4 = **2048**
- インデックス: 四角形ごとに三角形2枚（6個）→ 512 × 6 = **3072**（三角形は 1024 枚）

隣の四角形と頂点を共有すれば、格子点の数 (32 + 1) × (16 + 1) = 561 頂点で済みます（経度 0 と 360° の列は UV が 0 と 1 で違うので、別の頂点として持つ）。ここでは四角形ごとに独立させて、実装を単純にしています。頂点数は約 3.7 倍になりますが、組み込みのプリミティブとしては十分小さい量です。`,
  refs: [
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 337, '⟦GenerateUVSphere⟧'],
  ],
},
{
  id: 'asset-02', cat: 'asset', lv: 3, type: 'single',
  q: `前の問題の UVSphere の 1024 枚の三角形のうち、**面積が 0**（3頂点のうち2つが同じ位置）になる三角形は何枚ありますか。`,
  code: { file: 'KE/Assets/PrimitiveMeshGenerator.cpp', line: 343, src: R`
    const auto position = [&](int i, int j) {
        const float phi = pi * static_cast<float>(j) / static_cast<float>(stacks);
        const float theta = 2.0f * pi * static_cast<float>(i) / static_cast<float>(slices);
        const Vector3 normal(std::sin(phi) * std::cos(theta), std::cos(phi), std::sin(phi) * std::sin(theta));
        return normal;
    };
...
            const Vector3 n00 = position(i, j);
            const Vector3 n10 = position(i + 1, j);
            const Vector3 n11 = position(i + 1, j + 1);
            const Vector3 n01 = position(i, j + 1);
...
            idx.push_back(base + 0); idx.push_back(base + 1); idx.push_back(base + 2);
            idx.push_back(base + 0); idx.push_back(base + 2); idx.push_back(base + 3);` },
  choices: [`64 枚`, `32 枚`, `0 枚`, `128 枚`],
  answer: [0],
  exp: `⟦phi⟧ が 0（j = 0、北極）や π（j = 16、南極）のとき ⟦sin(phi)⟧ = 0 なので、⟦theta⟧ に関係なく同じ点 (0, ±1, 0) になります。

- **一番上の段（j = 0）**: n00 と n10 がどちらも北極。三角形 (0, 1, 2) は2頂点が重なる → 32 枚
- **一番下の段（j = 15）**: n11 と n01 がどちらも南極。三角形 (0, 2, 3) は2頂点が重なる → 32 枚

合計 **64 枚**です。面積 0 の三角形はラスタライズでピクセルを1つも生まないので、見た目には影響しません（頂点処理の分だけ少し無駄になる）。

極の頂点を1つにまとめないのは、極にも経度ごとに違う U 座標を持たせるためです。1つにまとめると、極の周りでテクスチャがねじれて見えます。`,
  refs: [
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 343, '球面上の位置'],
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 368, '四角形を三角形2枚に分ける'],
  ],
},
{
  id: 'asset-03', cat: 'asset', lv: 2, type: 'single',
  q: `ICOSphere は、正二十面体（頂点 12・面 20・辺 30）の各三角形を4つに分ける処理を2回くり返して作ります。できあがるメッシュの頂点数と三角形の数はどれですか。`,
  code: { file: 'KE/Assets/PrimitiveMeshGenerator.cpp', line: 418, src: R`
    for (size_t i = 0; i + 2 < src.indices.size(); i += 3) {
        const uint32_t a = src.indices[i];
        const uint32_t b = src.indices[i + 1];
        const uint32_t c = src.indices[i + 2];
        const uint32_t ab = getMidpoint(a, b);
        const uint32_t bc = getMidpoint(b, c);
        const uint32_t ca = getMidpoint(c, a);
        const uint32_t newIndices[] = { a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca };
        dst.indices.insert(dst.indices.end(), std::begin(newIndices), std::end(newIndices));
    }
...
    constexpr int subdivisions = 2;
...
    RawMesh mesh = GenerateIcosahedron();
    for (int i = 0; i < subdivisions; ++i) {
        mesh = SubdivideIcosphere(mesh);
    }` },
  choices: [`頂点 162、三角形 320`, `頂点 42、三角形 80`, `頂点 642、三角形 1280`, `頂点 312、三角形 320`],
  answer: [0],
  exp: `1回分けるごとに、三角形は4倍、頂点は「元の頂点 + 辺の数（辺ごとに中点が1つ）」になります。辺の数は「三角形の数 × 3 / 2」です（1本の辺を2枚の三角形が共有するため）。

- 1回目: 頂点 12 + 30 = **42**、三角形 80、辺 120
- 2回目: 頂点 42 + 120 = **162**、三角形 **320**、辺 480

一般には n 回分けると頂点は ⟦10 × 4ⁿ + 2⟧ です。中点を ⟦getMidpoint⟧ で共有しているからこの数になり、共有しないと 312 頂点になります（asset-04）。新しい中点は ⟦Normalize()⟧ で単位球面上に押し出すので、分けるほど球に近づきます。

UVSphere（asset-01）と比べて三角形の大きさがほぼ均一で、極に細長い三角形が集まらないのが利点です。`,
  refs: [
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 399, '⟦SubdivideIcosphere⟧'],
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 432, '⟦GenerateICOSphere⟧（2回分割）'],
  ],
},
{
  id: 'asset-04', cat: 'asset', lv: 2, type: 'single',
  q: `ICOSphere の分割で、辺の中点をキャッシュするキーを作るとき、2つの頂点番号を**小さい順に並べ替えて**から組み合わせています。並べ替える理由はどれですか。`,
  code: { file: 'KE/Assets/PrimitiveMeshGenerator.cpp', line: 403, src: R`
    std::unordered_map<uint64_t, uint32_t> midpointCache;
    const auto getMidpoint = [&](uint32_t a, uint32_t b) {
        const uint32_t lo = a < b ? a : b;
        const uint32_t hi = a < b ? b : a;
        const uint64_t key = (static_cast<uint64_t>(lo) << 32) | static_cast<uint64_t>(hi);
        auto it = midpointCache.find(key);
        if (it != midpointCache.end()) return it->second;

        const Vector3 mid = ((dst.positions[a] + dst.positions[b]) * 0.5f).Normalize();
        const uint32_t newIndex = static_cast<uint32_t>(dst.positions.size());
        dst.positions.push_back(mid);
        midpointCache.emplace(key, newIndex);
        return newIndex;
    };` },
  choices: [
    `隣り合う2枚の三角形は、どちらも外から見て反時計回りなので、共有する辺を**逆向き**にたどる（一方は a→b、もう一方は b→a）。向きをそろえないと同じ辺に中点が2つでき、頂点が重複して増える`,
    `⟦unordered_map⟧ は小さい順のキーしか登録できないから`,
    `小さい番号の頂点ほど先に作られていて座標の精度が高いので、そちらを上位に置くため`,
    `上位と下位を入れ替えると 64 ビットのキーがあふれて、ハッシュが衝突するから`,
  ],
  answer: [0],
  exp: `2枚の三角形が辺を共有するとき、巻き方向（反時計回り）がそろっていると、共有する辺は必ず**逆向き**にたどられます。片方の三角形では ⟦getMidpoint(a, b)⟧、もう片方では ⟦getMidpoint(b, a)⟧ と呼ばれるので、キーを向きに依存しない形（小さい方を上位 32 ビット、大きい方を下位 32 ビット）にしないと、同じ辺を別の辺として扱ってしまいます。

並べ替えないと、すべての辺に中点が2つずつでき、2回分割すると 162 頂点ではなく 312 頂点になります。重複した頂点は位置も法線も同じなので見た目は変わりませんが、メモリと頂点処理が無駄になり、インデックスでつながっていないため「つながったメッシュ」としての処理（辺をたどる処理など）も壊れます。

頂点番号は 32 ビットなので、2つを 64 ビットに詰めれば衝突の無いキーになります。`,
  refs: [
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 404, '⟦getMidpoint⟧'],
  ],
},
{
  id: 'asset-05', cat: 'asset', lv: 1, type: 'single',
  q: `音声のピッチは「半音」で指定し、XAudio2 の周波数比に変換します。ピッチを **+7 半音**にしたときの周波数比はおよそいくつですか。`,
  code: { file: 'KE/Assets/AudioManager.cpp', line: 469, src: R`
float SemitonesToFrequencyRatio(float semitones) {
    return std::pow(2.0f, semitones / 12.0f);
}` },
  choices: [`約 1.50`, `約 1.58`, `約 0.58`, `7.0`],
  answer: [0],
  exp: `⟦2^(7/12)⟧ ≈ **1.498** です（音楽でいう完全5度。ドに対するソ）。

平均律では1オクターブ（12半音）で周波数がちょうど2倍になり、半音1つは ⟦2^(1/12)⟧ ≈ 1.0595 倍です。

- +12 → 2.0（1オクターブ上）
- −12 → 0.5（1オクターブ下）
- 0 → 1.0（そのまま）

XAudio2 の周波数比は**再生速度ごと**変える仕組み（リサンプリング）なので、ピッチを上げると音が高くなるだけでなく、再生時間も短くなります。1.5 倍なら長さは 2/3 です。なお、+12 半音より上は別の制限に引っかかります（review-20）。`,
  refs: [
    ['KE/Assets/AudioManager.cpp', 469, '⟦SemitonesToFrequencyRatio⟧'],
    ['KE/Assets/AudioManager.cpp', 802, '再生開始時にピッチを反映'],
  ],
},
{
  id: 'asset-06', cat: 'asset', lv: 1, type: 'single',
  q: `効果音を連打して、終わっていない音がちょうど 64 個鳴っている状態で、さらに ⟦Play⟧ を呼びました。どうなりますか。`,
  code: { file: 'KE/Assets/AudioManager.cpp', line: 234, src: R`
size_t AcquirePlayIndex() {
    if (!sFreePlayIndices.empty()) {
        size_t idx = sFreePlayIndices.back();
        sFreePlayIndices.pop_back();
        return idx;
    }

    for (size_t i = 0; i < sPlays.size(); ++i) {
        if (sUsedPlayIndices.find(i) == sUsedPlayIndices.end()) {
            return i;
        }
    }

    if (sPlays.size() < kMaxSimultaneousPlays) {
        sPlays.emplace_back(std::make_unique<PlayEntry>());
        return sPlays.size() - 1;
    }

    return static_cast<size_t>(-1);
}
...
    const size_t idx = AcquirePlayIndex();
    if (idx == static_cast<size_t>(-1)) {
        Log(Translation("engine.audio.play.failed.toomany"), LogSeverity::Warning);
        return kInvalidPlayHandle;
    }` },
  choices: [
    `警告をログに出して無効なハンドル（⟦kInvalidPlayHandle⟧）を返す。新しい音は鳴らず、鳴っている 64 個はそのまま続く`,
    `いちばん古い音を止めて、その枠で新しい音を鳴らす`,
    `いちばん音量の小さい音を止めて、その枠で新しい音を鳴らす`,
    `枠を 128 に広げて、新しい音も鳴らす`,
  ],
  answer: [0],
  exp: `同時再生の枠は ⟦kMaxSimultaneousPlays⟧ = **64** です。枠の探し方は次の順です。

1. 解放済みの番号のリスト（⟦sFreePlayIndices⟧）から再利用する
2. 使われていない番号を前から探す
3. 64 未満なら新しい枠を作る
4. どれもだめなら ⟦-1⟧ → ⟦Play⟧ は警告を出して ⟦kInvalidPlayHandle⟧ を返す

古い音を止めて枠を譲る仕組み（ボイススティール）はありません。そのため、効果音を大量に連打するゲームでは、ゲーム側で「同じ音は一定時間に1回まで」のように制限しないと、後から鳴らしたい大事な音（ボスの声など）が鳴らないことがあります。戻り値のハンドルが無効かどうかを確認するのも大切です。`,
  refs: [
    ['KE/Assets/AudioManager.cpp', 121, '⟦kMaxSimultaneousPlays = 64⟧'],
    ['KE/Assets/AudioManager.cpp', 234, '⟦AcquirePlayIndex⟧'],
    ['KE/Assets/AudioManager.cpp', 716, '枠が無いときの ⟦Play⟧'],
  ],
},
{
  id: 'asset-07', cat: 'asset', lv: 2, type: 'single',
  q: `フォントの文字は、1枚のアトラス（最初は 512×512）へ順に詰めていきます。すべての文字が、ガター込みで 78×78 の大きさだったとします。最初の ⟦GrowAtlas⟧（アトラスの拡張）が起きるまでに、何文字入りますか。`,
  code: { file: 'KE/Assets/FontManager.cpp', line: 294, src: R`
bool PackRect(FontEntry &font, int width, int height, std::uint32_t &outX, std::uint32_t &outY) {
    const auto w = static_cast<std::uint32_t>(width);
    const auto h = static_cast<std::uint32_t>(height);
    if (w > font.atlasSize || h > font.atlasSize) return false;

    if (font.packCursorX + w > font.atlasSize) {
        font.packCursorX = 0;
        font.packCursorY += font.packRowHeight;
        font.packRowHeight = 0;
    }
    if (font.packCursorY + h > font.atlasSize) {
        return false;
    }
    outX = font.packCursorX;
    outY = font.packCursorY;
    font.packCursorX += w;
    font.packRowHeight = std::max(font.packRowHeight, h);
    return true;
}
...
    while (!PackRect(font, packedWidth, packedHeight, packedX, packedY)) {
        if (font.atlasSize >= kMaxAtlasSize) {
            if (stbSdf) stbtt_FreeSDF(stbSdf, nullptr);
            return nullptr;
        }
        GrowAtlas(font);
    }` },
  choices: [`36 文字`, `43 文字`, `42 文字`, `49 文字`],
  answer: [0],
  exp: `**シェルフ（棚）詰め**です。左から右へ並べ、入らなくなったら、その行で一番高い文字の高さだけ下へ改行します。

- 1行に入る数: 6 × 78 = 468 ≤ 512、7 × 78 = 546 > 512 → **6 文字**
- 行の数: 6 行目の下端が 6 × 78 = 468 ≤ 512、7 行目は 546 > 512 → **6 行**
- 合計 6 × 6 = **36 文字**

37 文字目で ⟦PackRect⟧ が false を返し、⟦GrowAtlas⟧ でアトラスを 1024×1024 にします。このとき**それまでに焼いた文字はすべて捨てて**、次に使われたときに焼き直します（拡張後は 13 × 13 = 169 文字入る）。

面積で割った 512² / 78² ≈ 43 にはならないのは、右端と下端に 44 ピクセル幅の使えない余りが出るからです。シェルフ詰めは実装が単純で速い代わりに、高さの違う文字が混ざると行の中にも隙間ができます。最大は 4096×4096 で、それでも入らないと ⟦nullptr⟧（その文字は表示されない）になります。`,
  refs: [
    ['KE/Assets/FontManager.cpp', 294, '⟦PackRect⟧（シェルフ詰め）'],
    ['KE/Assets/FontManager.cpp', 315, '⟦GrowAtlas⟧（2倍に広げて焼き直し）'],
    ['KE/Assets/FontManager.cpp', 49, '⟦kMaxAtlasSize = 4096⟧'],
  ],
},
{
  id: 'asset-08', cat: 'asset', lv: 2, type: 'single',
  q: `アトラスに焼いた文字の UV 矩形を求める処理です。端の UV を、テクセルの境界ではなく、端のテクセルの**中心**（⟦+ 0.5⟧ / ⟦- 0.5⟧）に合わせている理由はどれですか。`,
  code: { file: 'KE/Assets/FontManager.cpp', line: 598, src: R`
    GlyphInfo info;
⊘    // UV端をテクセル境界ではなく先頭/末尾テクセルの中心へ合わせる。線形補間がガターを越えて
⊘    // 隣接グリフを参照することを防ぎ、矩形の左上等に細い線が出るブリーディングを抑止する。
    info.u0 = (static_cast<float>(px) + 0.5f) / static_cast<float>(font.atlasSize);
    info.v0 = (static_cast<float>(py) + 0.5f) / static_cast<float>(font.atlasSize);
    info.u1 = (static_cast<float>(px + static_cast<std::uint32_t>(w)) - 0.5f) / static_cast<float>(font.atlasSize);
    info.v1 = (static_cast<float>(py + static_cast<std::uint32_t>(h)) - 0.5f) / static_cast<float>(font.atlasSize);` },
  choices: [
    `線形補間（バイリニア）は、テクセルの境界ちょうどを読むと両隣のテクセルを半分ずつ混ぜる。中心を読めばそのテクセルだけになるので、隣の文字の値が混ざって縁に細い線が出る（にじむ）のを防げる`,
    `Direct3D のテクスチャ座標は −0.5 から始まるので、ずれを補正するため`,
    `ミップマップを作るとき、縮小した段でも文字の位置がずれないようにするため`,
    `UV を 1/1024 単位に丸めて、浮動小数の誤差を無くすため`,
  ],
  answer: [0],
  exp: `テクセル i が受け持つ範囲は UV で ⟦[i / size, (i + 1) / size]⟧ で、その中心は ⟦(i + 0.5) / size⟧ です。線形補間のサンプラーは、中心からずれた位置を読むと隣のテクセルと混ぜます。

- 境界 ⟦px / size⟧ を読む → 左隣（ガターや隣の文字）と半分ずつ混ざる
- 中心 ⟦(px + 0.5) / size⟧ を読む → その文字のテクセルだけ

さらに各文字の周りに1テクセルの空き（ガター ⟦kAtlasGlyphGutter⟧）を取っているので、二重の対策になっています。文字を拡大して表示すると、矩形の端の値がそのまま引き伸ばされるため、ここに隣の文字の値が混ざると、文字の上や左に細い線がはっきり見えてしまいます。`,
  refs: [
    ['KE/Assets/FontManager.cpp', 47, '⟦kAtlasGlyphGutter = 1⟧'],
    ['KE/Assets/FontManager.cpp', 601, 'UV 矩形'],
  ],
},
]);
