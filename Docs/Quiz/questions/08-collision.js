// 衝突判定と物理
QUIZ.add([
{
  id: 'col-01', cat: 'collision', lv: 1, type: 'single',
  q: `2つの OBB（向き付きバウンディングボックス）の交差判定で、分離軸定理（SAT）が調べる軸は全部で何本ですか。`,
  code: { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 185, src: R`
inline bool Intersects(const Math::OBB &a, const Math::OBB &b) {
    const Vector3 aAxes[3] = {GetOBBAxisX(a), GetOBBAxisY(a), GetOBBAxisZ(a)};
    const Vector3 bAxes[3] = {GetOBBAxisX(b), GetOBBAxisY(b), GetOBBAxisZ(b)};
    const Vector3 t = b.center - a.center;

⊘    // 15軸の SAT（分離軸定理）
    for (int i = 0; i < 3; ++i) {
        if (!OverlapOnAxis(a, b, aAxes[i], t)) return false;
        if (!OverlapOnAxis(a, b, bAxes[i], t)) return false;
    }

    for (int i = 0; i < 3; ++i) {
        for (int j = 0; j < 3; ++j) {
            const Vector3 axis = MathUtils::Cross(aAxes[i], bAxes[j]);
            if (!OverlapOnAxis(a, b, axis, t)) return false;
        }
    }

    return true;
}` },
  choices: [`15 本`, `6 本`, `9 本`, `27 本`],
  answer: [0],
  exp: `凸多面体どうしが離れているなら、両者を分ける「分離軸」が必ず存在します（分離軸定理）。直方体どうしの場合、調べるべき候補は次の 15 本で足ります。

- A の面の法線 3 本
- B の面の法線 3 本
- A の辺の向き × B の辺の向き の外積 3 × 3 = 9 本（辺と辺がぶつかる場合のため）

どれか1本でも投影が重ならなければ、その時点で「交差していない」と分かるので、早期 return しています。外れる場合ほど早く終わるので、多くの組み合わせが離れている実際のゲームでは平均的に速くなります。`,
  refs: [
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 185, 'OBB どうしの判定'],
  ],
},
{
  id: 'col-02', cat: 'collision', lv: 2, type: 'single',
  q: `⟦OverlapOnAxis⟧ は、外積で作った軸（長さが 1 とは限らない）を**正規化せずに**使っています。それでも正しく判定できる理由はどれですか。`,
  code: { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 41, src: R`
inline float ProjectRadius(const Math::OBB &b, const Vector3 &axis) {
    const Vector3 ax = GetOBBAxisX(b);
    const Vector3 ay = GetOBBAxisY(b);
    const Vector3 az = GetOBBAxisZ(b);
    return b.halfSize.x * AbsDot(ax, axis) + b.halfSize.y * AbsDot(ay, axis) + b.halfSize.z * AbsDot(az, axis);
}
...
inline bool OverlapOnAxis(const Math::OBB &a, const Math::OBB &b, const Vector3 &axis, const Vector3 &t) {
    const float len2 = MathUtils::LengthSquared(axis);
    if (len2 < kSatParallelAxisEpsilonSq) return true; // 軸がほぼ平行（外積がほぼゼロ） -> 判定をスキップ

    const float dist = std::abs(MathUtils::Dot(t, axis));
    const float ra = ProjectRadius(a, axis);
    const float rb = ProjectRadius(b, axis);
    return dist <= (ra + rb);
}` },
  choices: [
    `中心間の距離（⟦dist⟧）も、2つの投影半径（⟦ra⟧ ⟦rb⟧）も、すべて軸との内積なので、同じく軸の長さ倍になる。両辺が同じ倍率なので大小関係は変わらない`,
    `外積で作った軸は、元の軸が単位ベクトルなら必ず長さ 1 になるから`,
    `⟦AbsDot⟧ の中で正規化しているから`,
    `誤差が出ても、交差判定では多少の誤りは問題にならないから`,
  ],
  answer: [0],
  exp: `軸を ⟦k⟧ 倍すると、⟦dist = |t·axis|⟧ も ⟦ra⟧ ⟦rb⟧ も ⟦k⟧ 倍になります。比べているのは ⟦dist <= ra + rb⟧ の**大小関係だけ**なので、⟦k > 0⟧ なら結果は変わりません。平方根を使う正規化を 9 回ぶん省けます。

単位ベクトル同士の外積の長さは ⟦sin θ⟧（θ は2本のなす角）なので、1 になるのは直交しているときだけです。2本の辺が**平行**だと外積は 0 ベクトルになり、分離軸として意味を持たないので判定を飛ばします（その方向の分離は面の法線で調べ済み）。**ほぼ平行**なときも、外積は丸め誤差がほとんどの向きに意味の無いベクトルになるので、長さの2乗がしきい値 ⟦kSatParallelAxisEpsilonSq⟧（⟦1e-6⟧、約 0.06 度）未満なら同じく飛ばします。

ただし、侵入の深さ（めり込み量）が必要な ⟦ComputeHit⟧ 側では、実際の長さが必要なので正規化した軸で計算しています。以前は長さがちょうど 0 のときだけ飛ばしていたため、ほぼ平行な辺で接触法線がおかしくなる不具合がありました（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 55, '⟦OverlapOnAxis⟧'],
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 53, 'ほぼ平行とみなすしきい値'],
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 368, '正規化して侵入量を求める版'],
  ],
},
{
  id: 'col-03', cat: 'collision', lv: 1, type: 'single',
  q: `AABB の A（min (0,0,0)、max (2,2,2)）と B（min (1.5,0.5,0.5)、max (3.5,1.5,1.5)）について、⟦ComputeHit(A, B)⟧ が返す法線と侵入量はどれですか。`,
  code: { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 222, src: R`
inline HitInfo ComputeHit(const Math::AABB &a, const Math::AABB &b) {
    const Vector3 ac = (a.min + a.max) * 0.5f;
    const Vector3 bc = (b.min + b.max) * 0.5f;
    const Vector3 ah = (a.max - a.min) * 0.5f;
    const Vector3 bh = (b.max - b.min) * 0.5f;

    const Vector3 d = bc - ac;
    const float px = (ah.x + bh.x) - std::abs(d.x);
    const float py = (ah.y + bh.y) - std::abs(d.y);
    const float pz = (ah.z + bh.z) - std::abs(d.z);

    if (px < 0.0f || py < 0.0f || pz < 0.0f) return MakeNoHit();

    if (px <= py && px <= pz) {
        const float sx = (d.x >= 0.0f) ? 1.0f : -1.0f;
        return MakeHit(Vector3{sx, 0.0f, 0.0f}, px);
    }
    if (py <= pz) {
        const float sy = (d.y >= 0.0f) ? 1.0f : -1.0f;
        return MakeHit(Vector3{0.0f, sy, 0.0f}, py);
    }

    const float sz = (d.z >= 0.0f) ? 1.0f : -1.0f;
    return MakeHit(Vector3{0.0f, 0.0f, sz}, pz);
}` },
  choices: [
    `法線 (1, 0, 0)、侵入量 0.5`,
    `法線 (−1, 0, 0)、侵入量 0.5`,
    `法線 (0, 1, 0)、侵入量 1.5`,
    `法線 (1, 0, 0)、侵入量 1.5`,
  ],
  answer: [0],
  exp: `- 中心: A = (1,1,1)、B = (2.5,1,1)、半分の大きさ: A = (1,1,1)、B = (1,0.5,0.5)
- 中心の差 d = (1.5, 0, 0)
- 各軸の重なり: px = (1 + 1) − 1.5 = **0.5**、py = (1 + 0.5) − 0 = 1.5、pz = 1.5

重なりが最も小さい軸（x）が「最も少ない移動で離せる方向」なので、そこを法線に選びます。向きは d の符号から A → B の向き **(1, 0, 0)** です。

最小侵入軸を選ぶのは、押し戻し量を最小にして、不自然なワープを避けるためです。`,
  refs: [
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 222, 'AABB どうしの接触情報'],
  ],
},
{
  id: 'col-04', cat: 'collision', lv: 2, type: 'single',
  q: `球の中心が AABB の**内部**にある場合、「最も近い表面上の点」が中心そのものになって方向が決まりません。AABB（min (0,0,0)、max (4,4,4)）と球（中心 (1,2,2)、半径 0.5）について、⟦ComputeHit(球, AABB)⟧ が返す法線と侵入量はどれですか。`,
  code: { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 269, src: R`
        float minD = dxMin;
        Vector3 n{-1.0f, 0.0f, 0.0f};
        if (dxMax < minD) { minD = dxMax; n = Vector3{1.0f, 0.0f, 0.0f}; }
        if (dyMin < minD) { minD = dyMin; n = Vector3{0.0f, -1.0f, 0.0f}; }
        if (dyMax < minD) { minD = dyMax; n = Vector3{0.0f, 1.0f, 0.0f}; }
        if (dzMin < minD) { minD = dzMin; n = Vector3{0.0f, 0.0f, -1.0f}; }
        if (dzMax < minD) { minD = dzMax; n = Vector3{0.0f, 0.0f, 1.0f}; }

        return MakeHit(n, s.radius + minD);` },
  choices: [
    `法線 (−1, 0, 0)、侵入量 1.5`,
    `法線 (1, 0, 0)、侵入量 0.5`,
    `法線 (−1, 0, 0)、侵入量 0.5`,
    `法線 (0, 1, 0)、侵入量 2.5`,
  ],
  answer: [0],
  exp: `中心から各面までの距離は dxMin = 1、dxMax = 3、dyMin = dyMax = dzMin = dzMax = 2 です。最も近いのは **−x 側の面（距離 1）** なので、法線は (−1, 0, 0) です。

球を外へ押し出すには「面まで動かす距離（1）＋ 半径（0.5）」動かす必要があるので、侵入量は **1.5** です。

外側にある通常の場合は、最近接点から中心へのベクトルを正規化して法線にし、侵入量は ⟦半径 − 距離⟧ です。高速な物体がめり込んで中心が内部に入ってしまっても、押し出す方向を決められるようにするための分岐です。`,
  refs: [
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 248, '球と AABB'],
  ],
},
{
  id: 'col-05', cat: 'collision', lv: 2, type: 'single',
  q: `3D のブロードフェーズは一辺 16 の格子（空間ハッシュ）を使い、コライダーが重なるセルが 512 個を超えると「グローバルリスト」に入れます。x・z が −500〜500、y が −1〜0 の地面のコライダーはどう扱われますか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 130, src: R`
std::vector<IndexPair> BuildCandidatePairs3D(const TColliders &colliders) {
    constexpr float kCellSize = 16.0f;
    constexpr int kMaxCellsPerShape = 512;
    ...
        const int cellCount = cellsX * cellsY * cellsZ;
        if (cellsX <= 0 || cellsY <= 0 || cellsZ <= 0 || cellsX > kMaxCellsPerShape || cellsY > kMaxCellsPerShape || cellsZ > kMaxCellsPerShape || cellCount > kMaxCellsPerShape) {
            global.push_back(i);
            continue;
        }
    ...
    for (std::size_t gi = 0; gi < global.size(); ++gi) {
        const std::size_t g = global[gi];
        for (std::size_t a : active) {
            if (a == g) continue;
            uniquePairs.insert(MakeIndexPair(g, a));
        }
    }` },
  choices: [
    `x・z 方向にそれぞれ 64 セル、y 方向に 2 セルで合計 8192 セルになり上限を超えるので、グローバルリストに入る。格子には登録されず、有効なすべてのコライダーと候補ペアになる`,
    `512 セルまでを格子に登録し、残りの部分は判定しない`,
    `大きすぎるコライダーは判定の対象外になる`,
    `セルの大きさを自動で広げて、512 セル以内に収まるようにする`,
  ],
  answer: [0],
  exp: `セル番号は ⟦floor(座標 / 16)⟧ です。

- x: floor(−500/16) = floor(−31.25) = −32 〜 floor(500/16) = 31 → **64 セル**
- y: floor(−1/16) = −1 〜 floor(0/16) = 0 → **2 セル**
- z: x と同じ 64 セル → 合計 64 × 2 × 64 = **8192 セル** > 512

巨大なコライダーを全セルに登録すると、登録の手間もメモリも膨れ上がります。そこで格子には入れず、「全員と候補ペア」として扱います。地面のような大きなものは、どのみちほとんどの物体と近くにあるので、損は小さくなります。

候補ペアは ⟦unordered_set⟧ で重複を除きます（同じ2つが複数のセルで一緒になるため）。範囲が取れない形状（バウンディングを計算できないもの）もグローバルリストに入ります。`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 130, '⟦BuildCandidatePairs3D⟧'],
    ['KE/Objects/Collision/Collider.cpp', 67, '⟦ToCell⟧（floor による切り捨て）'],
    ['KE/Objects/Collision/Collider.cpp', 249, '2D 側はセルの大きさを平均サイズから決める'],
  ],
},
{
  id: 'col-06', cat: 'collision', lv: 1, type: 'single',
  q: `⟦Collider::MakePairKey(7, 3)⟧ の戻り値はどれですか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 1406, src: R`
std::uint64_t Collider::MakePairKey(ColliderID a, ColliderID b) {
    if (a > b) std::swap(a, b);
    return (static_cast<std::uint64_t>(a) << 32) | static_cast<std::uint64_t>(b);
}` },
  choices: [
    `⟦0x0000000300000007⟧`,
    `⟦0x0000000700000003⟧`,
    `⟦0x000000000000000A⟧`,
    `⟦0x0000000000000037⟧`,
  ],
  answer: [0],
  exp: `小さい方の ID を上位 32 ビット、大きい方を下位 32 ビットに入れます。⟦(7, 3)⟧ も ⟦(3, 7)⟧ も同じ ⟦0x0000000300000007⟧ になるので、**順番に関係なく同じペアを同じキーで表せます**。

キーは1つの 64 ビット整数なので、

- ⟦std::sort⟧ ＋ ⟦std::unique⟧ で重複を除ける
- ソート済み配列を ⟦std::binary_search⟧ で O(log n) 検索できる（前フレームに接触していたかの判定、col-07）
- ⟦key >> 32⟧ と ⟦key & 0xffffffff⟧ で元の2つの ID に戻せる`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 1406, '⟦MakePairKey⟧'],
  ],
},
{
  id: 'col-07', cat: 'collision', lv: 2, type: 'multi',
  q: `衝突イベント（⟦OnCollisionEnter⟧ ／ ⟦Stay⟧ ／ ⟦Exit⟧）の通知について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 1885, src: R`
    std::sort(curPairs3D_.begin(), curPairs3D_.end());
    curPairs3D_.erase(std::unique(curPairs3D_.begin(), curPairs3D_.end()), curPairs3D_.end());
    ...
    for (std::size_t i = 0; i < orderedEvents.size(); ++i) {
        const auto &event = orderedEvents[i];
        if (i > 0 && orderedEvents[i - 1].key == event.key) continue; // 同じペアは先勝ち
        const ColliderID a = static_cast<ColliderID>(event.key >> 32);
        const ColliderID b = static_cast<ColliderID>(event.key & 0xffffffffu);
        const bool wasHit = std::binary_search(prevPairs3D_.begin(), prevPairs3D_.end(), event.key);
        Dispatch3D(a, b, event.hitInfoA, event.hitInfoB, wasHit);
    }

    for (const auto key : prevPairs3D_) {
        if (std::binary_search(curPairs3D_.begin(), curPairs3D_.end(), key)) continue;
        const ColliderID a = static_cast<ColliderID>(key >> 32);
        const ColliderID b = static_cast<ColliderID>(key & 0xffffffffu);
        Dispatch3D(a, b, HitInfo3D{}, HitInfo3D{}, true);
    }

    prevPairs3D_ = curPairs3D_;` },
  choices: [
    `初めて接触したフレームでは、⟦Enter⟧ の直後に ⟦Stay⟧ も呼ばれる`,
    `前のフレームで接触していたペアが今のフレームの接触ペアに無ければ ⟦Exit⟧ が呼ばれる`,
    `前のフレームに接触していたかどうかは、ソート済みのペアキー配列を二分探索して調べる`,
    `⟦Enter⟧ が呼ばれたフレームでは ⟦Stay⟧ は呼ばれない`,
    `⟦Exit⟧ に渡される HitInfo には、最後に接触した位置や法線が入っている`,
  ],
  answer: [0, 1, 2],
  exp: `⟦Dispatch3D⟧ は「今接触しているか」と「前に接触していたか（⟦wasHit⟧）」で分岐します。

- 今あり・前なし → ⟦Enter⟧、続けて ⟦Stay⟧（同じフレーム）
- 今あり・前あり → ⟦Stay⟧
- 今なし・前あり → ⟦Exit⟧

Unity では Enter のフレームに Stay は呼ばれないので、移植するコードでは違いに注意が必要です。

⟦Exit⟧ は前フレームのペア一覧から呼ぶので、渡されるのは空の ⟦HitInfo3D{}⟧ です（接触点や法線は入っていない）。自分と相手のオブジェクト・コライダーだけは ⟦Dispatch3D⟧ の中で埋められます。

⟦Enter⟧ / ⟦Stay⟧ は、そのフレームのイベントを ⟦(ペアキー, 追加順)⟧ で並べ替え、同じペアは先頭（先に検出したもの）だけを使って、**ペアキーの順**に呼びます。以前は ⟦unordered_map⟧ の走査順で呼んでいて、順番が決まっていませんでした（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 1450, '⟦Dispatch3D⟧'],
    ['KE/Objects/Collision/Collider.cpp', 1885, 'ペアの整理と前フレームとの比較'],
    ['KE/Objects/Collision/Collider.cpp', 1908, 'キー順に ⟦Enter⟧ / ⟦Stay⟧ を通知'],
  ],
},
{
  id: 'col-08', cat: 'collision', lv: 3, type: 'single',
  q: `連続衝突判定（すり抜け防止）が有効なコライダーが、1フレームで距離 3.0 移動しました。形状の最小半径（⟦ComputeMinHalfExtent3D⟧）は 0.25 です。通常の判定とは別に、途中の位置で何回 ⟦testCollision⟧ が行われますか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 1870, src: R`
        // 1フレームの移動量が形状の最小半径以下なら、すり抜けは起きない（通常判定で検出できる）
        const float maxStep = ComputeMinHalfExtent3D(entry.info.shape);
        if (distance <= maxStep) continue;

        const int substeps = std::min(kMaxSweepSubsteps, static_cast<int>(std::ceil(distance / maxStep)));
        for (int i = 1; i < substeps; ++i) {
            const float t = static_cast<float>(i) / static_cast<float>(substeps);
            const Vector3 sweptPosition = entry.prevPosition + delta * t;
            entry.runtime.body->setTransform(
                reactphysics3d::Transform(ToRp3d(sweptPosition), currentTransform.getOrientation()));
            physicsWorld_->testCollision(entry.runtime.body, collector);
        }
        entry.runtime.body->setTransform(currentTransform);` },
  choices: [`11 回`, `12 回`, `15 回`, `16 回`],
  answer: [0],
  exp: `- 分割数 = min(16, ceil(3.0 / 0.25)) = min(16, **12**) = 12
- ループは ⟦i = 1 … 11⟧ なので、途中位置での判定は **11 回**

⟦i = 0⟧（前の位置）は前のフレームで、⟦i = 12⟧（今の位置）は通常の判定で調べ済みなので、その間だけを調べます。1回に動かす距離を最小半径以下にすれば、薄い壁を飛び越えることがありません。

- 分割数の上限 16（⟦kMaxSweepSubsteps⟧）は、テレポートのような巨大な移動で計算量が爆発しないための制限。上限に当たると、すり抜けの可能性は残る
- 最小半径の下限 0.05（⟦kMinSweepStep⟧）は、厚さ 0 の形状などで分割数が無限大にならないための保険
- 最後に姿勢を元に戻し、物理エンジンの状態を変えないようにしている`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 337, '⟦kMinSweepStep⟧ と ⟦kMaxSweepSubsteps⟧'],
    ['KE/Objects/Collision/Collider.cpp', 1874, '分割数の計算'],
  ],
},
{
  id: 'col-09', cat: 'collision', lv: 3, type: 'single',
  q: `ReactPhysics3D の接触コールバックで、コライダー ID の小さい方を ⟦eventA⟧ にそろえるとき、⟦HitInfo⟧ も一緒に入れ替えています。入れ替えないと何が起きますか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 1819, src: R`
                HitInfo3D hitInfoA{};
                HitInfo3D hitInfoB{};
                if (pair.getNbContactPoints() > 0) {
                    // getWorldNormal() は collider1(A) から collider2(B) へ向かうベクトル。
                    // エンジンの規約（2D側の ComputeHit と同じ）では、各コライダーが
                    // 受け取る法線は「相手から自分へ向かう方向（押し出し方向）」なので、
                    // B側はそのまま、A側は逆向きになる。
                    hitInfoB = MakeHitInfo(pair.getContactPoint(0));
                    hitInfoA = hitInfoB;
                    hitInfoA.normal = -hitInfoB.normal;
                } else {
                    hitInfoA.isHit = true;
                    hitInfoB.isHit = true;
                }

⊘                // Dispatch側は MakePairKey（ID昇順）で a/b を復元するため、
⊘                // ここでも小さいID側を a に揃えておく。これがずれると、RP3Dの
⊘                // collider1/collider2 の内部順序次第で HitInfo が入れ替わり、
⊘                // 逆向きの法線が届いてしまう。
                ColliderID eventA = idA;
                ColliderID eventB = idB;
                if (eventA > eventB) {
                    std::swap(eventA, eventB);
                    std::swap(hitInfoA, hitInfoB);
                }` },
  choices: [
    `通知側はペアキー（ID の小さい順）から a・b を復元するので、HitInfo がずれると各コライダーに相手用の HitInfo が届き、押し出し方向が逆向きの法線になる。ReactPhysics3D 内部の collider1/collider2 の順番次第で起きたり起きなかったりする`,
    `同じペアのイベントが2回通知される`,
    `⟦Exit⟧ が呼ばれなくなる`,
    `ペアキーの上位と下位が入れ替わり、⟦binary_search⟧ が失敗する`,
  ],
  answer: [0],
  exp: `イベントは ⟦(eventA, eventB, hitInfoA, hitInfoB)⟧ として記録され、後で ⟦MakePairKey⟧ のキーから ⟦a = 小さい ID⟧ ⟦b = 大きい ID⟧ を取り出して ⟦Dispatch3D(a, b, first, second)⟧ を呼びます。

ID だけ並べ替えて HitInfo をそのままにすると、「ID が大きいコライダー用の HitInfo」が小さい方に届きます。法線は「相手から自分へ向かう方向（自分を押し出す方向）」という規約なので、逆の HitInfo が届くと**押し出す向きが反対**になります。

しかも ReactPhysics3D がどちらを collider1 にするかは内部事情で決まるので、「ある組み合わせだけ時々おかしい」という見つけにくいバグになります。コメントはこの経緯を残しています。`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 1792, '接触コールバック ⟦onContact⟧'],
    ['KE/Objects/Collision/Collider.cpp', 1838, 'ID と HitInfo の入れ替え'],
  ],
},
{
  id: 'col-10', cat: 'collision', lv: 1, type: 'single',
  q: `コライダーには「属性」と「無視する属性」のビット集合があり、⟦ShouldTest(selfAttr, selfIgnore, otherAttr)⟧ は ⟦(selfIgnore & otherAttr).none()⟧ を返します。接触の通知では A→B と B→A の両方向でこれを確かめます。A が「Enemy」属性を無視する設定で、B が Enemy 属性、B 側は何も無視しない場合、A と B の接触はどうなりますか。`,
  choices: [
    `A→B の判定が false になるので、両方向とも true という条件を満たさず、接触は通知されない`,
    `B→A は true なので、B にだけ通知される`,
    `A にだけ通知される`,
    `属性は描画のレイヤー分けにだけ使われ、接触には影響しない`,
  ],
  answer: [0],
  exp: `接触コールバックでは

⟦if (!ShouldTest(A.attr, A.ignore, B.attr) || !ShouldTest(B.attr, B.ignore, A.attr)) continue;⟧

と、**どちらか一方でも無視していれば**ペアごと捨てます。片方にだけイベントが届くと、「当たったのに相手は反応しない」という非対称な状態になるためです。

属性はビット集合（⟦std::bitset⟧）なので、⟦&⟧ で共通するビットを取り、⟦none()⟧ で「1つも無い」を確かめるだけの軽い処理です。`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 312, '⟦ShouldTest⟧'],
    ['KE/Objects/Collision/Collider.cpp', 1814, '両方向でのチェック'],
  ],
},
{
  id: 'col-11', cat: 'collision', lv: 2, type: 'single',
  q: `物理ワールドの初期設定について、正しいものはどれですか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', line: 1956, src: R`
void Collider::EnsureWorldCreated() {
    if (!physicsWorld_) {
        reactphysics3d::PhysicsWorld::WorldSettings settings;
        settings.gravity = reactphysics3d::Vector3(0.0f, -9.81f, 0.0f);
        physicsWorld_ = physicsCommon_.createPhysicsWorld(settings);
    }
    if (B2_IS_NULL(world2D_)) {
        b2WorldDef def = b2DefaultWorldDef();
⊘        // 3D側の物理ワールドと同じ大きさの重力に揃える
        def.gravity = b2Vec2{0.0f, -9.81f};
⊘        // Box2Dの既定値（1.0 m/s）だと、その速度未満で衝突した場合に反発係数を設定していても
⊘        // 一切反発しない（ジッター防止のための仕様）。小さい落下距離での動作確認等、低速の衝突でも
⊘        // 反発係数の効果が見えるよう、ほぼ常に反発が有効になる程度まで下げておく
        def.restitutionThreshold = 0.01f;
        world2D_ = b2CreateWorld(&def);
    }
}` },
  choices: [
    `3D は ReactPhysics3D、2D は Box2D のワールドを使い、どちらも重力は −9.81。Box2D の反発の閾値は既定の 1.0 m/s から 0.01 m/s に下げ、ゆっくりした衝突でも反発係数が効くようにしている`,
    `3D と 2D の両方を ReactPhysics3D で扱い、2D は z = 0 に固定している`,
    `重力は 3D が −9.81、2D は画面座標に合わせて +9.81（下向きが正）にしている`,
    `反発の閾値を上げて、小さな衝突で物体が跳ね続ける（ジッター）のを防いでいる`,
  ],
  answer: [0],
  exp: `剛体シミュレーションは外部ライブラリに任せ、3D は ReactPhysics3D、2D は Box2D を使っています。どちらのワールドも、必要になったときに初めて作られます。

Box2D の ⟦restitutionThreshold⟧ は「この速さ未満の衝突では反発しない」という値です。既定の 1.0 m/s はジッター（細かい跳ね返りが止まらない）を防ぐためのものですが、小さな落下だと反発係数を設定しても全く跳ねないので、0.01 まで下げています。代わりに、積み重ねた物体などで細かい跳ねが起きやすくなるという面もあります。

なお、自前の狭域判定（SAT など、⟦Objects/Collision/⟧）は、剛体の物理挙動とは別の「当たっているかを知るための判定」として使われています。`,
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 1956, '⟦EnsureWorldCreated⟧'],
  ],
},
]);
