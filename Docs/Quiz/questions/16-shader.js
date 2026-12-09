// シェーダーとポストエフェクト（影の参照・陰影・スキニング・ブルーム・被写界深度・FXAA・モーションブラー・SDF文字）
QUIZ.add([
{
  id: 'shader-01', cat: 'shader', lv: 2, type: 'single',
  q: `点光源の影は、6面分のシャドウマップを ⟦Texture2DArray⟧ のスライスとして持っています。ライトの位置が (1, 0, 1)、影を調べるピクセルのワールド座標が (−2, 5, 3)、このライトの先頭スライス（⟦data.params.y⟧）が 8 のとき、参照されるスライス番号はどれですか。`,
  code: { file: 'SH/Common/ShadowMap.hlsli', line: 206, src: R`
    // ライトからピクセルへの方向の主軸で面を選択する（C++側の面順 +X,-X,+Y,-Y,+Z,-Z と一致させる）
    float3 v = worldPos - lightPosition;
    float3 a = abs(v);
    uint face;
    if (a.x >= a.y && a.x >= a.z) {
        face = (v.x >= 0.0f) ? 0 : 1;
    } else if (a.y >= a.z) {
        face = (v.y >= 0.0f) ? 2 : 3;
    } else {
        face = (v.z >= 0.0f) ? 4 : 5;
    }

    float slopeFactor = ShadowSlopeFactor(normal, -v);
    uint baseSlice = (uint)data.params.y;
    return ShadowProjectAndSample(data, face, baseSlice + face, worldPos, slopeFactor, true);` },
  choices: [`10（+Y 面）`, `9（−X 面）`, `11（−Y 面）`, `12（+Z 面）`],
  answer: [0],
  exp: `ライトからピクセルへの方向は v = (−2, 5, 3) − (1, 0, 1) = **(−3, 5, 2)** です。

- 絶対値は (3, 5, 2) で、y が最大 → 2番目の分岐
- v.y = 5 ≥ 0 なので **face = 2（+Y 面）**
- スライス = 先頭 8 + 2 = **10**

キューブマップを ⟦TextureCube⟧ でハードウェアに選ばせる代わりに、「方向ベクトルの成分の絶対値が最大の軸」で面を自分で選んでいます。こうすると、すべてのライトの影を1枚の ⟦Texture2DArray⟧ にまとめられます（Directional はカスケード4枚、Spot・Disc・Rect は1枚、Point・Sphere・Tube は6枚）。

⟦>=⟧ で比べているので、|x| と |y| が同じときは x の面が選ばれます。C++ 側で6面を描くときの面の順番（+X, −X, +Y, −Y, +Z, −Z）と一致させておく必要があります。`,
  refs: [
    ['SH/Common/ShadowMap.hlsli', 200, '⟦ComputePointShadowFactor⟧'],
    ['SH/Common/ShadowMap.hlsli', 210, '主軸による面の選択'],
  ],
},
{
  id: 'shader-02', cat: 'shader', lv: 2, type: 'multi',
  q: `影の係数を求める ⟦ShadowProjectAndSample⟧ の後半です。この処理について**正しいものをすべて**選んでください（⟦slopeFactor⟧ は ⟦ShadowSlopeFactor⟧ の結果で、面がライトに正対しているとき 2.5、すれすれのとき 9.5 です）。`,
  code: { file: 'SH/Common/ShadowMap.hlsli', line: 145, src: R`
    float bias;
    if (isPerspective) {
⊘        // 透視投影はNDC深度が非線形（遠方ほど1NDCあたりのワールド距離が大きい）ため、
⊘        // ビュー深度（lightClip.w）で割ることで距離によらずテクセル比例のバイアスになる
        const float kMinBiasClipW = 1e-3f;
        bias = data.params.w * slopeFactor / max(lightClip.w, kMinBiasClipW);
    } else {
⊘        // 正射影はカスケードごとに事前計算した係数（1テクセルのワールドサイズ/深度レンジ）を使う
        bias = data.cascadeBiasScales[vpIndex] * slopeFactor;
    }
    float depthRef = ndc.z - bias;

    float lightSize = data.pcssParams.x;
    if (lightSize > 0.0f) {
        return ShadowPcss((float)slice, uv, depthRef, data.params.xx, lightSize, isPerspective);
    }
    float pcf = ShadowPcf3x3((float)slice, uv, depthRef, data.params.xx);
    return lerp(0.5f, 1.0f, saturate(pcf));` },
  choices: [
    `完全に影の中でも戻り値は 0.5 で、ライトの寄与は半分残る`,
    `⟦lightSize⟧ が 0 のときは、周囲 3×3（9サンプル）の PCF で影の境界をぼかす`,
    `透視投影のライトでは、ライトから遠い（⟦lightClip.w⟧ が大きい）ほど、NDC 深度に対するバイアスは小さくなる`,
    `面がライトに正対しているほど、バイアスを大きくする`,
    `正射影（Directional）のライトでも、⟦lightClip.w⟧ で割ってバイアスを決めている`,
  ],
  answer: [0, 1, 2],
  exp: `- **戻り値は 0.5〜1.0**: ⟦lerp(0.5, 1.0, …)⟧ なので、真っ暗にはなりません。ライトの寄与 ⟦(diffuse + specular) * shadow⟧ が半分残り、影の中も形が分かる見た目にしています
- **3×3 PCF**: ⟦lightSize⟧ が 0 のときは固定の 9 サンプル。0 より大きいときは光源の大きさに応じて半影を広げる PCSS（shader-04）を使います
- **透視投影のバイアス**: 透視投影の NDC 深度は非線形で、遠いほど「NDC 深度 1 あたりのワールド距離」が大きくなります。そこで ⟦lightClip.w⟧（ライトからの距離）で割り、ワールド空間ではテクセルの大きさに比例したバイアスになるようにしています。NDC 上の値としては遠いほど小さくなります
- **傾きとの関係は逆**: ⟦ShadowSlopeFactor⟧ は ⟦2.5 + 7 × (1 − N·L)⟧ で、**すれすれ**の面ほど大きくなります（シャドウアクネ対策）
- **正射影**は w が常に 1 なので割っても意味がありません。カスケードごとに事前計算した係数 ⟦cascadeBiasScales⟧ を使います`,
  refs: [
    ['SH/Common/ShadowMap.hlsli', 50, '⟦ShadowSlopeFactor⟧（2.5〜9.5）'],
    ['SH/Common/ShadowMap.hlsli', 134, '⟦ShadowProjectAndSample⟧'],
    ['SH/Common/ShadowMap.hlsli', 57, '⟦ShadowPcf3x3⟧'],
  ],
},
{
  id: 'shader-03', cat: 'shader', lv: 2, type: 'single',
  q: `PCSS のサンプル位置を作る ⟦VogelDiskSample⟧ です。半径を ⟦(index + 0.5) / count⟧ そのものではなく、その**平方根**にしている理由はどれですか。`,
  code: { file: 'SH/Common/ShadowMap.hlsli', line: 69, src: R`
⊘/// @brief Vogel disk（黄金角スパイラル）で単位円内に均等分布したサンプルオフセットを生成する
⊘/// @details 外部データ（Poisson disk等の固定テーブル）を持たずに再現可能なサンプルパターンとして使う
inline float2 VogelDiskSample(int index, int count, float rotation) {
    const float kGoldenAngle = 2.39996323f; // ラジアン
    float r = sqrt((index + 0.5f) / count);
    float theta = index * kGoldenAngle + rotation;
    float s, c;
    sincos(theta, s, c);
    return float2(r * c, r * s);
}` },
  choices: [
    `半径 r までの円の面積は r² に比例する。r² を等間隔にすると、どの面積にも同じ数のサンプルが入り、円の中に均等に散らばる。r を等間隔にすると中心付近に密集してしまう`,
    `平方根を取らないと、半径が 1 を超えて円の外に出てしまうから`,
    `黄金角（約137.5°）で回すとき、半径を平方根にしないと同じ角度のサンプルが重なってしまうから`,
    `⟦sqrt⟧ は GPU では割り算より速いので、計算を軽くするため`,
  ],
  answer: [0],
  exp: `半径 r の円の面積は πr² です。半径を ⟦i / n⟧ で等間隔に増やすと、内側の小さな輪にも外側の大きな輪にも同じ数の点が入るので、**中心付近が密、外側が疎**になります。

r² を等間隔（⟦r = sqrt((i + 0.5) / n)⟧）にすると、「半径 r より内側にある点の数」が面積に比例し、円の中に均等に散らばります。角度を黄金角 ⟦2.39996…⟧ ラジアン（約137.5°）ずつ回すことで、どの方向にも偏りません（ひまわりの種の並びと同じ）。

- ⟦(index + 0.5) / count⟧ はもともと 1 未満なので、平方根が無くても円の外には出ません
- ⟦+ 0.5⟧ は、最初の点がちょうど中心（r = 0）に来ないようにするためです

固定の Poisson disk テーブルを持たずに、任意のサンプル数で同じ品質のパターンを作れるのが利点です。フィルタ用は ⟦kFilterRotationRadians⟧（90°）だけ回して、探索用とずらしています。`,
  refs: [
    ['SH/Common/ShadowMap.hlsli', 71, '⟦VogelDiskSample⟧'],
    ['SH/Common/ShadowMap.hlsli', 120, 'フィルタ時は 90° 回して使う'],
  ],
},
{
  id: 'shader-04', cat: 'shader', lv: 3, type: 'single',
  q: `PCSS（光源の大きさに応じたソフトシャドウ）の計算です。透視投影のライトで、⟦lightSize⟧ = 2、シャドウマップは 1024×1024（⟦texel.x⟧ = 1/1024）です。ブロッカー探索の結果、ブロッカーの平均深度が 0.4、受け手の深度 ⟦depthRef⟧ が 0.6 でした。最後のフィルタ半径 ⟦filterRadiusUv⟧ は何テクセル分ですか。`,
  code: { file: 'SH/Common/ShadowMap.hlsli', line: 82, src: R`
inline float ShadowPcss(float slice, float2 uv, float depthRef, float2 texel, float lightSize, bool isPerspective) {
...
    const float kRadiusScale = 6.0f;
    const float kMaxRadiusTexels = 24.0f;
    const float kMinBlockerDepth = 1e-4f;
    const float kOrthographicPenumbraScale = 4.0f;
    const float kFilterRotationRadians = 1.5707963f;
    float baseRadiusUv = lightSize * texel.x * kRadiusScale;
    float searchRadiusUv = clamp(baseRadiusUv, texel.x, texel.x * kMaxRadiusTexels);
...
    float avgBlockerDepth = blockerSum / blockerCount;
...
    float penumbraRatio = isPerspective
        ? saturate((depthRef - avgBlockerDepth) / max(avgBlockerDepth, kMinBlockerDepth))
        : saturate((depthRef - avgBlockerDepth) * kOrthographicPenumbraScale);
    float filterRadiusUv = clamp(baseRadiusUv * penumbraRatio, texel.x, texel.x * kMaxRadiusTexels);` },
  choices: [`6 テクセル`, `12 テクセル`, `3 テクセル`, `24 テクセル`],
  answer: [0],
  exp: `- 基準の半径: ⟦lightSize × texel × 6⟧ = 2 × 6 = **12 テクセル**（探索半径も 12。1〜24 の範囲内）
- 半影の割合: ⟦(0.6 − 0.4) / 0.4⟧ = **0.5**
- フィルタ半径: 12 × 0.5 = **6 テクセル**（1〜24 の範囲内なのでそのまま）

PCSS は次の3段階です。

1. **ブロッカー探索**: 受け手より手前にある深度（遮るもの）を12点で探し、その平均深度を求める。1つも無ければ影なし（1.0）
2. **半影の推定**: 「光源・遮るもの・受け手」の相似な三角形から、半影の幅は ⟦(受け手 − 遮るもの) / 遮るもの⟧ に比例する。遮るものから受け手が離れるほど影がぼける（足元の影はくっきり、高い所の物の影はぼやける）
3. **可変半径の PCF**: 求めた半径で12点を比較して平均する

正射影（Directional）は深度が線形なので相似の式が使えず、差に 4 を掛ける簡易式です。半径は最大 24 テクセルに抑え、ぼけすぎてサンプル間が飛び飛びになるのを防いでいます。`,
  refs: [
    ['SH/Common/ShadowMap.hlsli', 82, '⟦ShadowPcss⟧'],
    ['SH/Common/ShadowMap.hlsli', 112, '半影の割合（相似則）'],
  ],
},
{
  id: 'shader-05', cat: 'shader', lv: 2, type: 'single',
  q: `トゥーン用のパイプライン（⟦ObjectToon⟧ が定義される）で描くとき、ライトの方向と**直交する**面（N·L = 0）の明るさの係数はいくつになりますか。`,
  code: { file: 'SH/Object/ObjectPS.hlsl', line: 115, src: R`
float HalfLambert(float3 normal, float3 lightDir, Material mat) {
    float NdotL = dot(normalize(normal), normalize(lightDir));
    float halfLambert = pow(NdotL * 0.5f + 0.5f, 2.0f);
#ifdef ObjectToon
    // なめらかな階調ではなく、影・中間・明部の3段階へ量子化する（トゥーン調）。
    // 境界はsmoothstepでわずかにぼかし、バンド間のジャギーを抑える。
    // MultiToneモジュール選択時はTONE_HOOKがここを多段影（2/3階調切替可能）ロジックへ差し替える
    /*{{TONE_HOOK_BEGIN}}*/
    const float kShadowLevel = 0.35f;
    const float kMidLevel = 0.7f;
    const float kLitLevel = 1.0f;
    const float kBandSoftness = 0.05f;
    float toon = kShadowLevel;
    toon = lerp(toon, kMidLevel, smoothstep(0.45f - kBandSoftness, 0.45f + kBandSoftness, halfLambert));
    toon = lerp(toon, kLitLevel, smoothstep(0.8f - kBandSoftness, 0.8f + kBandSoftness, halfLambert));
    return toon;
    /*{{TONE_HOOK_END}}*/
#else
    return halfLambert;
#endif
}` },
  choices: [`0.35（影の段）`, `0.7（中間の段）`, `0.5（ちょうど半分の明るさ）`, `1.0（明部の段）`],
  answer: [0],
  exp: `N·L = 0 のとき、ハーフランバートは ⟦(0 × 0.5 + 0.5)²⟧ = **0.25** です（**2乗している**のがポイント）。

- 1つ目の ⟦smoothstep(0.40, 0.50, 0.25)⟧ = 0 → 0.35 のまま
- 2つ目の ⟦smoothstep(0.75, 0.85, 0.25)⟧ = 0 → **0.35（影の段）**

2乗しない普通のハーフランバートなら 0.5 になり、中間の段（0.7）に入ります。2乗することで、明るい側を残したまま暗い側を早めに落とし、陰影のコントラストを上げています。

段の切り替わり（境界の中心）を N·L に直すと次のとおりです。

- 中間の段: ⟦(x·0.5 + 0.5)² = 0.45⟧ → x ≈ **0.34**（ライトとの角度 約70°）
- 明部の段: ⟦(x·0.5 + 0.5)² = 0.8⟧ → x ≈ **0.79**（約38°）

⟦/*{{TONE_HOOK_BEGIN}}*/⟧〜⟦END⟧ はシェーダーモジュール（MultiTone など）がこの区間を差し替えるための目印です。コメントなので、モジュールを合成せずにコンパイルしても無害です。`,
  refs: [
    ['SH/Object/ObjectPS.hlsl', 115, '⟦HalfLambert⟧ とトゥーンの段'],
    ['SH/Object/ObjectPS.hlsl', 158, 'トゥーン用のハイライト（⟦smoothstep(0.45, 0.55, spec)⟧）'],
  ],
},
{
  id: 'shader-06', cat: 'shader', lv: 1, type: 'single',
  q: `点光源の減衰です。⟦radius⟧ = 10、⟦decay⟧ = 2 のライトから距離 5 の位置にある面の減衰係数 ⟦atten⟧ はいくつですか。`,
  code: { file: 'SH/Object/ObjectPS.hlsl', line: 290, src: R`
                float3 toLight = light.position - input.worldPosition;
                float dist = length(toLight);
                if (light.radius <= 1e-5f) continue;
                if (dist > light.radius) continue;

                float3 lightDir = (dist > 1e-5f) ? (toLight / dist) : float3(0.0f, 1.0f, 0.0f);
                float atten = pow(saturate(-dist / light.radius + 1.0f), light.decay);
                if (atten <= 0.0f) continue;` },
  choices: [`0.25`, `0.5`, `0.04`, `0.75`],
  answer: [0],
  exp: `⟦1 − dist / radius⟧ = 1 − 5/10 = 0.5 を ⟦decay⟧ 乗して、0.5² = **0.25** です。

- ⟦decay⟧ = 1 なら 0.5（距離に対して直線的に暗くなる）
- 距離が ⟦radius⟧ ちょうどで 0 になり、それより遠い面は ⟦continue⟧ で計算自体を飛ばす

物理的に正しい逆2乗則（1/d²）は距離が無限でも 0 にならないので、「ここから先は影響しない」という範囲を作れません。この式は **半径でちょうど 0 になる**ので、Forward+ のタイルカリング（ライトの半径とタイルの交差判定）と矛盾せず、範囲外のライトを安心して捨てられます。Spot・Disc・Rect も同じ形の式で減衰します。`,
  refs: [
    ['SH/Object/ObjectPS.hlsl', 296, 'Point の減衰'],
    ['SH/Object/ObjectPS.hlsl', 328, 'Spot の減衰（同じ式 × コーンの減衰）'],
  ],
},
{
  id: 'shader-07', cat: 'shader', lv: 2, type: 'single',
  q: `GPU スキニングです。ある頂点のボーンとウェイトが「A: 0.5、B: 0.3、C: 0.2」（大きい順に並べ、合計 1 に正規化済み）で、今のフレームでは A・B・C それぞれの行列で変換すると、頂点の x 座標がそれぞれ 0、8、10 になるとします。SkinnedMeshRenderer の品質を **Bone2**（⟦gMaxBonesPerVertex⟧ = 2）にしたとき、出力される x 座標はいくつですか。`,
  code: { file: 'SH/Skinning/SkinningCS.hlsl', line: 75, src: R`
    uint boneCount = min(gMaxBonesPerVertex, 4);
...
    for (uint i = 0; i < boneCount; ++i)
    {
        float weight = boneWeights[i];
        if (weight <= 0.0f)
        {
            continue;
        }
        float4x4 boneMatrix = gBoneMatrices[boneIndices[i]];
        skinnedPosition += mul(float4(blendedPosition, 1.0f), boneMatrix).xyz * weight;
...
        totalWeight += weight;
    }

    SkinVertex outVertex;
    if (totalWeight > 0.0001f)
    {
        outVertex.position = float4(skinnedPosition / totalWeight, 1.0f);` },
  choices: [`3.0`, `2.4`, `4.4`, `0.0`],
  answer: [0],
  exp: `Bone2 なので、先頭の2つ（A・B）だけを使います。

- 加重和: 0 × 0.5 + 8 × 0.3 = **2.4**
- ウェイトの合計: 0.5 + 0.3 = **0.8**
- ⟦skinnedPosition / totalWeight⟧ = 2.4 / 0.8 = **3.0**

最後に合計ウェイトで割っているので、捨てたボーンの分（C の 0.2）は残りの2本に比例配分されます（A: 0.625、B: 0.375）。割らないと 2.4 になり、頂点が原点の方へ縮んでしまいます。Bone4 なら 2.4 + 10 × 0.2 = 4.4、Bone1 なら A だけで 0.0 です。

C++ 側（⟦SkinnedMeshRenderer⟧）は、モデル読み込み時に頂点ごとのウェイトを**大きい順に並べて上位4本**を取り、合計が 1 になるよう正規化しています。そのため「先頭の N 本」はいつも影響の大きいボーンになり、品質を下げても見た目の崩れが小さくなります。`,
  expCode: { file: 'KE/Objects/Components/Render/SkinnedMeshRenderer.cpp', line: 126, src: R`
        std::sort(list.begin(), list.end(), [](const auto &a, const auto &b) { return a.first > b.first; });
        if (list.size() > 4) list.resize(4);
        float total = 0.0f;
        for (const auto &pr : list) total += pr.first;` },
  refs: [
    ['SH/Skinning/SkinningCS.hlsl', 82, 'ボーンのループ'],
    ['SH/Skinning/SkinningCS.hlsl', 98, '合計ウェイトで割る'],
    ['KE/Objects/Components/Render/SkinnedMeshRenderer.cpp', 227, '品質（Bone1/2/4/Auto）→ ⟦maxBonesPerVertex⟧'],
  ],
},
{
  id: 'shader-08', cat: 'shader', lv: 1, type: 'single',
  q: `ブレンドシェイプ（モーフターゲット）の合成です。ある頂点の差分 ⟦deltaPosition⟧ が (0, 0.4, 0) のブレンドシェイプに、ウェイト 50 を設定しました。スキニング前の頂点はいくら動きますか。`,
  code: { file: 'SH/Skinning/SkinningCS.hlsl', line: 55, src: R`
    // BlendShape（モーフターゲット）をバインドポーズへ加重合成してから通常のスキニングを行う
    float3 blendedPosition = src.position.xyz;
    float3 blendedNormal = src.normal;
    for (uint b = 0; b < gBlendShapeCount; ++b)
    {
        float weight = gBlendShapeWeights[b] * 0.01f;
        if (weight == 0.0f)
        {
            continue;
        }
        BlendShapeDelta delta = gBlendShapeDeltas[b * gVertexCount + vertexIndex];
        blendedPosition += delta.deltaPosition * weight;
        blendedNormal += delta.deltaNormal * weight;
    }` },
  choices: [`y 方向に 0.2`, `y 方向に 20`, `y 方向に 0.4`, `y 方向に 0.004`],
  answer: [0],
  exp: `ウェイトは **0〜100**（Unity と同じ表し方）で受け取り、⟦× 0.01⟧ で 0〜1 に直しています。50 × 0.01 = 0.5 なので、0.4 × 0.5 = **0.2** 動きます。

- 差分は ⟦[shapeIndex × 頂点数 + vertexIndex]⟧ の位置に並んだ1本のバッファから読みます（全ブレンドシェイプを連結）
- ブレンドシェイプは**スキニングより先に**、バインドポーズの上で足し合わせます。そのため表情などの変形は、その後ボーンの動きに合わせて一緒に回転・移動します
- 法線の差分も同じウェイトで足し、スキニング後に正規化します`,
  refs: [
    ['SH/Skinning/SkinningCS.hlsl', 38, '差分バッファの並び'],
    ['SH/Skinning/SkinningCS.hlsl', 40, 'ウェイトは 0〜100'],
  ],
},
{
  id: 'shader-09', cat: 'shader', lv: 2, type: 'single',
  q: `スキニングに使うボーン行列を、⟦逆バインドポーズ × ジョイントの現在の行列⟧ の順に掛けています。この順番が正しい理由はどれですか。`,
  code: { file: 'KE/Objects/Components/Render/SkinnedMeshRenderer.cpp', line: 210, src: R`
            for (std::size_t i = 0; i < jointNames_.size(); ++i) {
                auto it = skeleton.jointNameToIndexMap.find(jointNames_[i]);
                if (it == skeleton.jointNameToIndexMap.end()) continue;
                SkeletonTransform *transform = skeleton.joints[static_cast<std::size_t>(it->second)].transform.get();
                if (!transform) continue;
                boneMatrices[i] = inverseBindPoses_[i] * transform->GetWorldMatrix();
            }` },
  choices: [
    `行ベクトル規約（⟦v * M⟧）なので、左の行列から順に効く。まず逆バインドポーズで頂点を「そのジョイントから見た座標」に直し、次にジョイントの今の姿勢で動かす。バインドポーズのままなら積は単位行列になり、頂点は動かない`,
    `列ベクトル規約（⟦M * v⟧）なので、右の行列が先に効く。先にジョイントの姿勢で動かし、最後に逆バインドポーズでモデルの原点に戻している`,
    `行列の積は掛ける順番を入れ替えても同じ結果になるので、どちらの順番でもよい`,
    `逆バインドポーズは「親ジョイントの逆行列」なので、子から親へさかのぼる順に掛けている`,
  ],
  answer: [0],
  exp: `このエンジンは行ベクトル規約で、シェーダーも ⟦mul(float4(pos, 1), boneMatrix)⟧ と「ベクトル × 行列」で掛けます。行ベクトル規約では **左の行列から順に**効きます。

1. ⟦inverseBindPose⟧: モデルのバインドポーズ（Tポーズなど）上の頂点を、そのジョイントのローカル座標へ移す
2. ⟦GetWorldMatrix()⟧: ジョイントの今の姿勢で、ローカル座標から動かした先へ移す

アニメーションしていない（今の姿勢 = バインドポーズ）ときは「逆行列 × 元の行列 = 単位行列」なので、頂点はそのまま動きません。これは検算に便利です。

列ベクトル規約（OpenGL や glTF の数式）では同じ意味の式が ⟦jointMatrix * inverseBindMatrix⟧ と逆順に書かれるので、資料から移植するときに取り違えやすい箇所です。行列の積は一般に交換できません。`,
  refs: [
    ['KE/Objects/Components/Render/SkinnedMeshRenderer.cpp', 215, 'ボーン行列'],
    ['SH/Skinning/SkinningCS.hlsl', 90, 'シェーダー側の ⟦mul(float4, matrix)⟧'],
  ],
},
{
  id: 'shader-10', cat: 'shader', lv: 2, type: 'single',
  q: `ブルームの縮小ピラミッドを用意する処理です。画面が 1920×1080、⟦iterations⟧ = 4 のとき、最も小さい段の大きさはどれですか。`,
  code: { file: 'KE/Objects/Components/PostProcessing/BloomEffect.h', line: 242, src: R`
        std::uint32_t width = std::max(1u, baseWidth / 2u);
        std::uint32_t height = std::max(1u, baseHeight / 2u);
        for (std::uint32_t i = 0; i < levels; ++i) {
            auto ensureLevel = [&](LevelRT &level) {
                if (!level.rt || !level.srv || level.width != width || level.height != height) {
                    level.rt = std::make_unique<RenderTargetResource>(width, height, format);
                    level.srv = std::make_unique<ShaderResourceResource>(level.rt.get());
                    level.width = width;
                    level.height = height;
                }
            };
            ensureLevel(pyramid_[i]);
            ensureLevel(pyramidBlur_[i]);
            ensureLevel(pyramidAccum_[i]);

            width = std::max(1u, width / 2u);
            height = std::max(1u, height / 2u);
        }` },
  choices: [`120×67`, `240×135`, `120×68`, `60×33`],
  answer: [0],
  exp: `最初の段が**半分の解像度**から始まり、段ごとに半分にします（整数の割り算なので切り捨て）。

- 0段目: 960×540
- 1段目: 480×270
- 2段目: 240×135
- 3段目: **120×67**（135 / 2 = 67.5 → 67）

- 各段に「縮小（⟦pyramid_⟧）」「ぼかし（⟦pyramidBlur_⟧）」「合成用（⟦pyramidAccum_⟧）」の3枚があるので、中間のレンダーターゲットは 4 × 3 = **12 枚**です
- 大きさが変わらない限り作り直さないので、毎フレームの確保は起きません
- ⟦iterations⟧ は 1〜16 に丸められます。小さい段ほど広い範囲がぼけるので、段数を増やすと光のにじみが大きく広がります`,
  refs: [
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 230, '段数を 1〜16 に丸める'],
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 242, 'ピラミッドの大きさ'],
  ],
},
{
  id: 'shader-11', cat: 'shader', lv: 2, type: 'single',
  q: `前の問題と同じブルーム（⟦iterations⟧ = 4）を1回かけるとき、⟦DrawInstanced⟧ は全部で何回呼ばれますか。⟦drawTo⟧ は中で ⟦DrawInstanced(3, 1, 0, 0)⟧ を1回呼ぶヘルパーです。`,
  code: { file: 'KE/Objects/Components/PostProcessing/BloomEffect.h', line: 156, src: R`
        // Prefilter: シーン色 -> pyramid[0]
        drawTo(pyramid_[0], kPrefilter, [&](ShaderVariableBinder &binder) {
...
        // ぼかし: pyramid[0] -> pyramidBlur[0]
        drawTo(pyramidBlur_[0], kBlur, [&](ShaderVariableBinder &binder) {
...
        for (std::uint32_t i = 1; i < levels; ++i) {
            drawTo(pyramid_[i], kDownsample, [&](ShaderVariableBinder &binder) {
...
            drawTo(pyramidBlur_[i], kBlur, [&](ShaderVariableBinder &binder) {
...
        const std::uint32_t last = levels - 1;
        drawTo(pyramidAccum_[last], kUpsample, [&](ShaderVariableBinder &binder) {
...
        for (std::uint32_t i = last; i >= 1; --i) {
            const std::uint32_t dst = i - 1;
            drawTo(pyramidAccum_[dst], kUpsample, [&](ShaderVariableBinder &binder) {
...
        // Composite: シーン色 + ブルームをオーナーの書き込み面へ
...
        commandList->DrawInstanced(3, 1, 0, 0);` },
  choices: [`13 回`, `9 回`, `12 回`, `16 回`],
  answer: [0],
  exp: `段数を L = 4 として数えます。

- 抽出（Prefilter）: 1
- 最初の段のぼかし: 1
- 縮小 + ぼかし: (L − 1) × 2 = 6
- 最下段の拡大: 1
- 拡大しながら加算（i = 3, 2, 1）: L − 1 = 3
- 最終合成（Composite）: 1

合計 **13 回**（一般には 4L + 1 回）です。

どのパスも頂点バッファを使わず、3頂点だけで画面全体を覆う**全画面三角形**（⟦FullScreenTriangleVS⟧）を描きます。四角形（2枚の三角形）にしないのは、対角線上のピクセルが2回処理されるのを避けるためです。拡大のパスでは、1つ下の段の合成結果（⟦gLowTexture⟧）と、同じ段のぼかし（⟦gHighTexture⟧）を足しながら上の段へ戻ります。`,
  refs: [
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 126, '⟦drawTo⟧ ヘルパー'],
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 166, '縮小 + ぼかしのループ'],
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 181, '拡大のループ'],
  ],
},
{
  id: 'shader-12', cat: 'shader', lv: 2, type: 'single',
  q: `ブルームの明るい部分の抽出（Prefilter）です。⟦gThreshold⟧ = 1.0、⟦gSoftKnee⟧ = 0.5 のとき、色 (0.8, 0.8, 0.8) のピクセルは何になりますか。`,
  code: { file: 'SH/PostEffect/BloomPrefilterPS.hlsl', line: 7, src: R`
static const float3 kLuma = float3(0.299f, 0.587f, 0.114f);

float3 Prefilter(float3 c) {
    float l = dot(kLuma, c);

    float knee = gThreshold * gSoftKnee;
    float soft = l - gThreshold + knee;
    soft = saturate(soft / (knee + 1e-5));
    soft = soft * soft;
    float cutoff = max(soft, step(gThreshold, l));

    return c * cutoff;
}` },
  choices: [
    `約 (0.29, 0.29, 0.29)（元の色 × 0.36）`,
    `(0, 0, 0)（しきい値 1.0 未満なので完全に捨てる）`,
    `(0.8, 0.8, 0.8)（そのまま通す）`,
    `約 (0.24, 0.24, 0.24)（元の色 × 0.3）`,
  ],
  answer: [0],
  exp: `- 輝度 l = 0.8（灰色なので係数の合計 1.0 × 0.8）
- ⟦knee⟧ = 1.0 × 0.5 = 0.5
- ⟦soft⟧ = (0.8 − 1.0 + 0.5) / 0.5 = 0.6 → 2乗して **0.36**
- ⟦step(1.0, 0.8)⟧ = 0 なので ⟦cutoff⟧ = 0.36 → 0.8 × 0.36 ≈ **0.29**

**ソフトニー**は、しきい値でいきなり 0 から 1 に切り替えず、⟦しきい値 − knee⟧（ここでは 0.5）から 2次曲線でなめらかに立ち上げる仕組みです。輝度 0.5 で 0、1.0 でちょうど 1 になり、つながりが滑らかなので、明るさがしきい値付近で揺れてもブルームがちらつきません。

しきい値を超えたピクセルは ⟦cutoff = 1⟧ で**色をそのまま**通します（しきい値の分を引きません）。そのため輝度 3.0 の光源はそのまま 3.0 の明るさでにじみます。輝度の係数は Rec.601 です（review-17）。`,
  refs: [
    ['SH/PostEffect/BloomPrefilterPS.hlsl', 9, '⟦Prefilter⟧'],
    ['KE/Objects/Components/PostProcessing/BloomEffect.h', 28, '既定値（threshold 1.0 / softKnee 0.5 / intensity 0.8）'],
  ],
},
{
  id: 'shader-13', cat: 'shader', lv: 2, type: 'single',
  q: `被写界深度（DoF）のぼけ量（CoC）を求めるシェーダーです。既定値（⟦focusDistance⟧ = 10、⟦focusRange⟧ = 2、⟦nearBlurDistance⟧ = 5、⟦farBlurDistance⟧ = 10）で、カメラからの距離が 16 のピクセルの出力 (r, g) はどれですか。`,
  code: { file: 'SH/PostEffect/DepthOfFieldCoCPS.hlsl', line: 21, src: R`
    float linearDepth = LinearizeDepth(rawDepth);
    float focusStart = gFocusDistance - gFocusRange * 0.5f;
    float focusEnd = gFocusDistance + gFocusRange * 0.5f;

    float farCoC = 0.0f;
    float nearCoC = 0.0f;
    if (linearDepth > focusEnd) {
        farCoC = saturate((linearDepth - focusEnd) / max(gFarBlurDistance, 1e-4f));
    } else if (linearDepth < focusStart) {
        nearCoC = saturate((focusStart - linearDepth) / max(gNearBlurDistance, 1e-4f));
    }

    return float4(farCoC, nearCoC, 0.0f, 1.0f);` },
  choices: [`(0.5, 0)`, `(0.6, 0)`, `(0, 0.5)`, `(1.0, 0)`],
  answer: [0],
  exp: `- ピントが合う範囲: 10 ± 2/2 → **9〜11**
- 距離 16 は 11 より奥 → 遠景のぼけ: ⟦(16 − 11) / 10⟧ = **0.5**
- 近景のぼけは 0 → 出力は **(0.5, 0)**

r に遠景、g に近景のぼけ量を**分けて**出力しているのは、手前のぼけと奥のぼけを別々にぼかして合成するためです。1つの値にまとめると、手前のぼけた物の縁が、くっきりした背景の上ににじみ出る表現が作りにくくなります。

- 距離 6.5 なら近景: ⟦(9 − 6.5) / 5⟧ = 0.5 → (0, 0.5)
- 深度バッファが 1.0（空など何も描かれていない所）は、最大の遠景ぼけ (1, 0) として扱います`,
  refs: [
    ['SH/PostEffect/DepthOfFieldCoCPS.hlsl', 14, 'CoC の計算'],
    ['KE/Objects/Components/PostProcessing/DepthOfFieldEffect.h', 32, '既定値'],
  ],
},
{
  id: 'shader-14', cat: 'shader', lv: 2, type: 'single',
  q: `深度バッファの値（0〜1）をカメラからの距離に戻す ⟦LinearizeDepth⟧ です。near = 0.1、far = 100 のとき、深度バッファの値が **0.99** のピクセルは、カメラからおよそどれくらいの距離にありますか。`,
  code: { file: 'SH/PostEffect/DepthOfFieldCoCPS.hlsl', line: 10, src: R`
float LinearizeDepth(float nonLinearDepth) {
    return (gNearClip * gFarClip) / (gFarClip - nonLinearDepth * (gFarClip - gNearClip));
}` },
  choices: [`約 9.1`, `約 99`, `約 90`, `約 50`],
  answer: [0],
  exp: `⟦(0.1 × 100) / (100 − 0.99 × 99.9)⟧ = 10 / (100 − 98.901) = 10 / 1.099 ≈ **9.1** です。

透視投影の深度は距離に対して**非線形**で、手前に精度が集中します。

- 0.9 → 約 1.0
- 0.99 → 約 9.1
- 0.999 → 約 50
- 1.0 → 100（far）

0.999〜1.0 のわずかな幅に 50〜100 の範囲が詰め込まれているので、遠くの物ほど深度の差が小さくなり、Z ファイティング（重なった面のちらつき）が起きやすくなります。near を小さくしすぎると、この偏りがさらに強くなります。

被写界深度やモーションブラーのように「距離」で判断する処理では、必ずこの関数で線形な距離に戻してから使います。`,
  refs: [
    ['SH/PostEffect/DepthOfFieldCoCPS.hlsl', 10, '⟦LinearizeDepth⟧'],
    ['SH/PostEffect/MotionBlurVelocityPS.hlsl', 14, 'モーションブラーにも同じ関数'],
  ],
},
{
  id: 'shader-15', cat: 'shader', lv: 2, type: 'single',
  q: `FXAA は、エッジが弱いピクセルを最初に除外します。既定値（⟦gEdgeThreshold⟧ = 0.01、⟦gEdgeThresholdMin⟧ = 0.001）で、上下左右と中央の輝度の「最大 − 最小」（⟦lumaRange⟧）が **0.015** のピクセルについて、正しいものはどれですか。`,
  code: { file: 'SH/PostEffect/FXAAPS.hlsl', line: 41, src: R`
    float lumaMin = min(lumaM, min(min(lumaN, lumaS), min(lumaW, lumaE)));
    float lumaMax = max(lumaM, max(max(lumaN, lumaS), max(lumaW, lumaE)));
    float lumaRange = lumaMax - lumaMin;

⊘    // エッジが弱ければそのまま返す
    if (lumaRange < max(gEdgeThreshold, lumaMax * gEdgeThresholdMin)) {
        return float4(rgbM, sourceColor.a);
    }` },
  choices: [
    `周りが暗い（⟦lumaMax⟧ = 0.5）ならエッジとして処理されるが、HDR の明るい所（⟦lumaMax⟧ = 20）ではそのまま返される`,
    `⟦lumaMax⟧ に関係なく、常にエッジとして処理される`,
    `⟦lumaMax⟧ に関係なく、常にそのまま返される`,
    `周りが暗い（⟦lumaMax⟧ = 0.5）ならそのまま返されるが、明るい所（⟦lumaMax⟧ = 20）ではエッジとして処理される`,
  ],
  answer: [0],
  exp: `しきい値は ⟦max(0.01, lumaMax × 0.001)⟧ です。

- ⟦lumaMax⟧ = 0.5: ⟦max(0.01, 0.0005)⟧ = 0.01 → 0.015 は 0.01 以上なので**処理する**
- ⟦lumaMax⟧ = 20: ⟦max(0.01, 0.02)⟧ = 0.02 → 0.015 < 0.02 なので**そのまま返す**

明るい所ほど、同じ輝度差でも人の目には目立ちにくくなります（ウェーバーの法則）。そこで最大輝度に比例するしきい値も用意し、HDR の明るい部分で小さなノイズまでぼかさないようにしています。最初に4近傍だけで安く判定し、エッジでないピクセル（画面の大部分）はここで終わるので、対角の4サンプル以降の重い処理を省けます。

なお、元祖の FXAA では「最大輝度に掛ける側」を ⟦EDGE_THRESHOLD⟧、「絶対値の下限」を ⟦EDGE_THRESHOLD_MIN⟧ と呼ぶので、このエンジンの名前とは役割が逆です。資料と見比べるときは注意してください。`,
  refs: [
    ['SH/PostEffect/FXAAPS.hlsl', 46, '早期終了の条件'],
    ['KE/Objects/Components/PostProcessing/FXAAEffect.h', 12, '既定値'],
  ],
},
{
  id: 'shader-16', cat: 'shader', lv: 2, type: 'multi',
  q: `モーションブラーの速度を求めるパスです。次のうち、ブラーが**かかる**ものをすべて選んでください。`,
  code: { file: 'SH/PostEffect/MotionBlurVelocityPS.hlsl', line: 31, src: R`
    float2 ndcXY = input.uv * float2(2.0f, -2.0f) + float2(-1.0f, 1.0f);
    float4 clipPos = float4(ndcXY, rawDepth, 1.0f);
...
    float4 worldPos4 = mul(clipPos, gInvViewProjection);
    float4 prevClipPos = mul(worldPos4, gPrevViewProjection);
...
    float2 prevNdc = prevClipPos.xy / prevClipPos.w;
    float2 prevUv = prevNdc * float2(0.5f, -0.5f) + 0.5f;

    float2 velocityUv = input.uv - prevUv;` },
  choices: [
    `カメラを横に振ったときの、止まっている背景の建物`,
    `カメラに追従して、画面の中央に映り続けているプレイヤー（カメラと一緒に移動している）`,
    `止まっているカメラの前を横切る車`,
    `カメラを横に振ったときの空（深度バッファが 1.0 の部分）`,
  ],
  answer: [0, 1],
  exp: `このパスはオブジェクトごとの速度を持たず、**深度からワールド座標を復元し、前のフレームのカメラで投影し直した位置との差**を速度にしています。つまり「その点が止まっていたら、カメラの動きで画面上をどれだけ動いたか」だけが分かります。

- **背景の建物**: 実際に止まっているので、カメラの動きの分だけ正しくぶれる
- **追従しているプレイヤー**: 画面上では止まっているのに、「止まっている物」とみなして計算するため、カメラの移動量の分だけ**ぶれてしまう**
- **横切る車**: カメラが止まっていれば ⟦gPrevViewProjection⟧ が今と同じなので、速度は 0（ぶれない）
- **空（深度 1.0）**: 復元が不安定なので速度 0 にしている（遠平面の 95% より奥も 0）

オブジェクト自身の動きも反映するには、頂点シェーダーで前のフレームの位置も出力し、オブジェクトごとの速度をバッファに書く仕組みが別に必要です。`,
  refs: [
    ['SH/PostEffect/MotionBlurVelocityPS.hlsl', 1, 'カメラの動きだけを扱うという方針'],
    ['SH/PostEffect/MotionBlurVelocityPS.hlsl', 20, '空・遠景は速度 0'],
    ['SH/PostEffect/MotionBlurVelocityPS.hlsl', 56, '±0.25 にクランプ'],
  ],
},
{
  id: 'shader-17', cat: 'shader', lv: 3, type: 'single',
  q: `SDF 文字の縁取りです。フォントは 64 ピクセルの高さで焼き、SDF の値は「輪郭で 128、1ピクセル離れるごとに ⟦128 / 6⟧ ずつ変わる」ように作っています（0〜255 をシェーダーでは 0〜1 として読む）。⟦outlineWidth⟧ = 0.25 のとき、縁取りの太さは焼いた解像度でおよそ何ピクセルですか。`,
  code: { file: 'SH/Text/TextSDFPS.hlsl', line: 51, src: R`
    float aa = max(fwidth(distance), 1e-5f);
...
    float fillThreshold = 0.5f - ch.boldWeight;
    float fillCoverage = smoothstep(fillThreshold - aa, fillThreshold + aa, distance);
    float outlineThreshold = fillThreshold - max(ch.outlineWidth, 0.0f);
    float outlineCoverage = smoothstep(outlineThreshold - aa, outlineThreshold + aa, distance);
    float outlineOnlyCoverage = saturate(outlineCoverage - fillCoverage);` },
  choices: [`約 3 ピクセル`, `0.25 ピクセル`, `約 16 ピクセル`, `約 6 ピクセル`],
  answer: [0],
  exp: `1ピクセルあたりの SDF の変化は、0〜1 の値にすると ⟦(128 / 6) / 255⟧ ≈ **0.0837** です。縁取りはしきい値を 0.25 下げるので、0.25 / 0.0837 ≈ **3.0 ピクセル**外側まで塗ります。

- ⟦fontSize⟧ = 32 で表示すると、焼いた 64 ピクセルの半分の大きさなので、画面上では約 1.5 ピクセルになります
- SDF の余白（⟦kSdfPadding⟧）は 6 ピクセルなので、⟦outlineWidth⟧ を約 0.5 より大きくしても、それ以上は太くなりません（余白の外は値が 0 で、距離の情報が無い）
- 太字（⟦<b>⟧）はしきい値を 0.10 下げる（約 1.2 ピクセル太らせる）だけで実現しています

⟦fwidth(distance)⟧ は「隣のピクセルとの SDF の値の差」なので、文字を拡大・縮小しても常に画面上で約1ピクセル幅のなめらかな縁（アンチエイリアス）になります。縁取りだけの部分は「縁取りまでの覆い具合 − 塗りの覆い具合」で求め、塗りと重ならないようにしています。`,
  expCode: { file: 'KE/Assets/FontManager.cpp', line: 557, src: R`
    const float pixelDistScale = 128.0f / static_cast<float>(kSdfPadding);` },
  refs: [
    ['SH/Text/TextSDFPS.hlsl', 64, '塗りと縁取りのしきい値'],
    ['KE/Assets/FontManager.h', 31, '⟦kBakePixelHeight = 64⟧ / ⟦kSdfPixelRange = 6⟧'],
    ['KE/Objects/Components/Render/TextRenderer.h', 735, '太字の量 ⟦kBoldWeight = 0.10⟧'],
  ],
},
]);
