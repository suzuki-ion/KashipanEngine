// 描画（影・ライト・バッチ）
QUIZ.add([
{
  id: 'render-01', cat: 'render', lv: 2, type: 'single',
  q: `カスケードシャドウマップ（4分割）の分割距離を求めるコードです。カメラの near = 0.1、ライトの影の距離 = 100（far より小さい）のとき、1つ目のカスケードの終わり ⟦splitDistances[1]⟧ はおよそいくつですか。`,
  code: { file: 'KE/Graphics/Renderer/RendererShadow.cpp', line: 241, src: R`
                    // カスケード分割距離（対数分割と均等分割のブレンド）
                    const float maxDistance = std::clamp(light->GetShadowDistance(), cameraNear + 0.01f, cameraFar);
                    float splitDistances[kShadowCascadeCount + 1];
                    splitDistances[0] = cameraNear;
                    constexpr float kSplitLambda = 0.75f;
                    for (std::uint32_t i = 1; i <= kShadowCascadeCount; ++i) {
                        const float p = static_cast<float>(i) / static_cast<float>(kShadowCascadeCount);
                        const float logDistance = cameraNear * std::pow(maxDistance / cameraNear, p);
                        const float uniformDistance = cameraNear + (maxDistance - cameraNear) * p;
                        splitDistances[i] = kSplitLambda * logDistance + (1.0f - kSplitLambda) * uniformDistance;
                    }` },
  choices: [`約 6.69`, `約 0.56`, `約 25.08`, `約 12.8`],
  answer: [0],
  exp: `i = 1 のとき p = 1/4 です。

- 対数分割: 0.1 × (100 / 0.1)^0.25 = 0.1 × 1000^0.25 ≈ 0.1 × 5.623 ≈ **0.562**
- 均等分割: 0.1 + 99.9 × 0.25 ≈ **25.075**
- 合成: 0.75 × 0.562 + 0.25 × 25.075 ≈ 0.422 + 6.269 ≈ **6.69**

透視投影では手前ほど画面上で大きく見えるので、対数分割にすると「カスケード内のテクセル密度」が画面上で均等に近づきます。ただし純粋な対数分割だと最初のカスケードが極端に短く（約0.56）なりすぎるため、均等分割と λ = 0.75 で混ぜる **PSSM（Practical Split Scheme）** を使っています。`,
  refs: [
    ['KE/Graphics/Renderer/RendererShadow.cpp', 241, '分割距離の計算'],
    ['KE/Graphics/Renderer/Renderer.h', 72, '⟦kShadowCascadeCount = 4⟧'],
  ],
},
{
  id: 'render-02', cat: 'render', lv: 3, type: 'multi',
  q: `カメラを動かしたり回したりしても影の輪郭がちらつかない（シマーリングしない）ように、このエンジンのカスケードシャドウで行っている工夫を**すべて**選んでください。`,
  code: { file: 'KE/Graphics/Renderer/RendererShadow.cpp', line: 264, src: R`
⊘                        // スライスを内包する球で正射影範囲をフィットさせる（カメラの回転に対して影が安定する）
                        Vector3 center(0.0f, 0.0f, 0.0f);
                        for (const auto &corner : corners) center = center + corner;
                        center = center * (1.0f / 8.0f);
                        float radius = 0.0f;
                        for (const auto &corner : corners) radius = std::max(radius, (corner - center).Length());
                        radius = std::ceil(radius * 16.0f) / 16.0f;
                        radius = std::max(radius, 0.5f);
                        ...
⊘                        // 投影原点をテクセル単位にスナップしてカメラ移動時の影のちらつきを抑える
                        const float halfResolution = static_cast<float>(resolution) * 0.5f;
                        const float offsetX = viewProjection.m[3][0] * halfResolution;
                        const float offsetY = viewProjection.m[3][1] * halfResolution;
                        viewProjection.m[3][0] += (std::round(offsetX) - offsetX) / halfResolution;
                        viewProjection.m[3][1] += (std::round(offsetY) - offsetY) / halfResolution;` },
  choices: [
    `視錐台スライスの8頂点をぴったり囲む箱ではなく、それを内包する**球**で正射影の範囲を決める`,
    `球の半径を 1/16 単位に切り上げ、わずかな変動で範囲が変わらないようにする`,
    `投影の原点がシャドウマップのテクセル境界にそろうよう、平行移動成分をスナップする`,
    `ライトの向きをカメラの向きに合わせて毎フレーム回転させる`,
    `カメラとの距離に応じて、シャドウマップの解像度を毎フレーム変える`,
  ],
  answer: [0, 1, 2],
  exp: `ちらつきの原因は「シャドウマップのテクセルと世界の対応が、フレームごとに少しずつずれる」ことです。

- **球でフィット**: 箱（AABB）だとカメラが回転するたびに大きさが変わり、1テクセルあたりのワールドサイズが変動します。球なら回転しても直径が変わりません
- **半径の切り上げ**: 浮動小数の誤差で半径が毎フレーム揺れるのを防ぎます
- **テクセルスナップ**: カメラが平行移動しても、シャドウマップが常にテクセル単位でずれるようにします（render-03）

あわせて、深度バイアスを「1テクセルのワールドサイズ ÷ 深度範囲 × バイアス設定」でカスケードごとに決め、カスケードの大きさにかかわらずワールド空間で一定のバイアスにしています（ピーターパン現象の防止）。ライト方向を回転させたり、解像度を変えたりはしていません。`,
  refs: [
    ['KE/Graphics/Renderer/RendererShadow.cpp', 264, '球によるフィット'],
    ['KE/Graphics/Renderer/RendererShadow.cpp', 270, '半径の 1/16 切り上げ'],
    ['KE/Graphics/Renderer/RendererShadow.cpp', 285, 'テクセルスナップ'],
    ['KE/Graphics/Renderer/RendererShadow.cpp', 296, 'テクセルに比例する深度バイアス'],
  ],
},
{
  id: 'render-03', cat: 'render', lv: 3, type: 'single',
  q: `前の問題のテクセルスナップのコードで、平行移動成分として ⟦viewProjection.m[3][0]⟧ と ⟦m[3][1]⟧ を使い、⟦halfResolution⟧ を掛けている理由として正しいものはどれですか。`,
  choices: [
    `行ベクトル規約（⟦v * M⟧）の行列なので平行移動は4行目にある。それに「解像度 / 2」を掛けると、ワールド原点が NDC 上でずれている量を**テクセル単位**で表せる。端数を丸めて差分を戻せば、原点がテクセル境界にそろう`,
    `列ベクトル規約の行列なので、4行目は射影の w 成分であり、それを解像度で割って正規化している`,
    `⟦m[3][0]⟧ はライトの向きの x 成分で、ライトの向きを量子化している`,
    `⟦halfResolution⟧ を掛けるのは、シャドウマップの半分だけを使うためである`,
  ],
  answer: [0],
  exp: `このエンジンの行列は**行ベクトル規約**で、平行移動成分は4行目（⟦m[3][0..2]⟧）にあります（math-04）。

NDC の x は −1 〜 +1 の幅 2 で、これが ⟦resolution⟧ 個のテクセルに対応します。つまり NDC での 1 は ⟦resolution / 2⟧ テクセルです。

1. ⟦offsetX = m[3][0] × halfResolution⟧ … ワールド原点の投影位置をテクセル単位で表した値
2. ⟦round(offsetX) − offsetX⟧ … テクセル境界までの端数
3. それを ⟦halfResolution⟧ で割って NDC に戻し、平行移動成分に足す

こうすると、カメラがどれだけ動いても、シャドウマップは常に**テクセルの整数倍**でしかずれないので、輪郭の階段状のパターンが移動に合わせて揺れなくなります。`,
  refs: [
    ['KE/Graphics/Renderer/RendererShadow.cpp', 281, 'スナップ処理'],
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 132, '⟦MakeTranslate⟧（4行目が平行移動）'],
  ],
},
{
  id: 'render-04', cat: 'render', lv: 1, type: 'single',
  q: `1920×1080 の描画先に Forward+ のライトカリングを行います。タイル数（横×縦）と、コンピュートシェーダーの ⟦Dispatch⟧ の引数の組み合わせとして正しいものはどれですか。`,
  code: { file: 'KE/Graphics/Renderer/RendererLighting.cpp', line: 165, src: R`
        const std::uint32_t groupX = (tileCountX + kLightCullingGroupSizeX - 1) / kLightCullingGroupSizeX;
        const std::uint32_t groupY = (tileCountY + kLightCullingGroupSizeY - 1) / kLightCullingGroupSizeY;
        commandList->Dispatch(std::max(1u, groupX), std::max(1u, groupY), 1);` },
  choices: [
    `120×68 タイル、⟦Dispatch(15, 9, 1)⟧`,
    `120×67 タイル、⟦Dispatch(15, 9, 1)⟧`,
    `120×68 タイル、⟦Dispatch(120, 68, 1)⟧`,
    `240×135 タイル、⟦Dispatch(30, 17, 1)⟧`,
  ],
  answer: [0],
  exp: `タイルは 16×16 ピクセル（⟦kTileSize = 16⟧）で、端数は切り上げます。

- 横: ⟦(1920 + 15) / 16⟧ = **120**
- 縦: ⟦(1080 + 15) / 16⟧ = 1095 / 16 = **68**（1080 / 16 = 67.5 なので最後の行は半端なタイル）

1スレッドが1タイルを担当し、スレッドグループは 8×8 です。

- groupX = ⟦(120 + 7) / 8⟧ = **15**
- groupY = ⟦(68 + 7) / 8⟧ = **9**（9 × 8 = 72 なので、4行ぶんのスレッドは画面外）

画面外のスレッドは ⟦valid = false⟧ になり書き込みはしませんが、render-06 の理由でループとバリアには参加させています。`,
  refs: [
    ['KE/Graphics/Renderer/RendererLighting.cpp', 99, 'タイル数の計算'],
    ['KE/Graphics/Renderer/RendererLighting.cpp', 165, 'グループ数と ⟦Dispatch⟧'],
    ['KE/Graphics/Renderer/Renderer.h', 83, '⟦kTileSize = 16⟧'],
  ],
},
{
  id: 'render-05', cat: 'render', lv: 2, type: 'single',
  q: `ライトカリングの結果バッファ ⟦gTileLightIndices⟧ には、各タイルの「ヒット数」に続けて「ライトの参照」が書き込まれます。SpotLight 配列の 5 番目（index = 5）のライトがヒットした場合、書き込まれる値はどれですか。`,
  code: { file: 'SH/LightCulling/LightCullingCS.hlsl', line: 11, src: R`
#define LIGHT_TAG_POINT  0u
#define LIGHT_TAG_SPOT   1u
#define LIGHT_TAG_SPHERE 2u
#define LIGHT_TAG_DISC   3u
#define LIGHT_TAG_RECT   4u
#define LIGHT_TAG_TUBE   5u
#define LIGHT_TAG_BOX    6u
#define LIGHT_TAG_SHIFT  29u` },
  choices: [`⟦0x20000005⟧`, `⟦0x00000015⟧`, `⟦0x10000005⟧`, `⟦0x50000001⟧`],
  answer: [0],
  exp: `上位 3 ビットにライトの種類（タグ）、下位 29 ビットにその種類の配列内インデックスを詰めています。

⟦(1u << 29) | 5⟧ = 0x20000000 | 5 = **0x20000005**

- ライトの種類ごとに別の StructuredBuffer があるので、「どの配列の何番目か」を 32 ビット1つで表すための工夫
- 3 ビットで 8 種類まで表せる（現在は Point〜Box の 7 種類）
- 1種類あたり 2^29 ≈ 5.4 億個まで表せるので、インデックスの上限は実質的に問題にならない

タイルの領域は ⟦1 + kMaxLightsPerTile⟧ 要素で、先頭がヒット数、その後にこの値が並びます。ピクセルシェーダー（ObjectPS.hlsl）は同じタグ定義でこれをデコードするので、両者の値を必ず一致させる必要があります。Directional ライトは全画面に影響するため、カリングの対象外です。`,
  refs: [
    ['SH/LightCulling/LightCullingCS.hlsl', 1, 'ファイル冒頭の設計説明'],
    ['SH/LightCulling/LightCullingCS.hlsl', 145, 'タイル領域の先頭 ⟦tileBase⟧'],
    ['KE/Graphics/Renderer/RendererLighting.cpp', 142, 'バッファの要素数'],
  ],
},
{
  id: 'render-06', cat: 'render', lv: 3, type: 'single',
  q: `ライトカリングのメインループには ⟦GroupMemoryBarrierWithGroupSync()⟧ が2回あります。ループ末尾の**2つ目**を削除すると何が起こりますか。`,
  code: { file: 'SH/LightCulling/LightCullingCS.hlsl', line: 141, src: R`
[numthreads(LIGHT_CULLING_GROUP_SIZE_X, LIGHT_CULLING_GROUP_SIZE_Y, 1)]
void main(uint3 id : SV_DispatchThreadID, uint lane : SV_GroupIndex)
{
    bool valid = id.x < gTileCountX && id.y < gTileCountY;
    uint tileBase = (id.y * gTileCountX + id.x) * (1 + gMaxLightsPerTile);
    float2 tileMin = float2(id.xy * gTileSize);
    float2 tileMax = min(float2((id.xy + 1) * gTileSize), gScreenSize);
    uint total = gPointLightCount + gSpotLightCount + gSphereLightCount + gDiscLightCount + gRectLightCount + gTubeLightCount + gBoxLightCount;
    uint count = 0;
    for (uint base = 0; base < total; base += kLightCullingGroupThreadCount) {
        float3 center; float radius;
        uint tag = base + lane < total ? LoadBounds(base + lane, center, radius) : 0xffffffffu;
        float2 lo = 0, hi = 0;
        if (tag != 0xffffffffu) ProjectSphereToScreenRect(center, radius, lo, hi);
        sRects[lane] = float4(lo, hi); sTags[lane] = tag;
        GroupMemoryBarrierWithGroupSync();
        // 画面外のタイルや上限に達したタイルも、両方の同期バリアに参加する。
        // ライトの順序と gMaxLightsPerTile による打ち切りは、従来のシェーダーと同じ。
        if (valid) {
            for (uint j = 0; j < min(kLightCullingGroupThreadCount, total - base) && count < gMaxLightsPerTile; ++j) {
                float4 rect = sRects[j];
                if (sTags[j] == 0xffffffffu || rect.z < tileMin.x || rect.x > tileMax.x || rect.w < tileMin.y || rect.y > tileMax.y) continue;
                gTileLightIndices[tileBase + 1 + count++] = sTags[j];
            }
        }
        GroupMemoryBarrierWithGroupSync();
    }
    if (valid) gTileLightIndices[tileBase] = count;
}` },
  choices: [
    `先に判定を終えたスレッドが次の周回で ⟦sRects⟧ ⟦sTags⟧ を上書きしてしまい、まだ前の周回のデータを読んでいる別スレッドが、違うライトの矩形で判定してしまう`,
    `何も起きない。1つ目のバリアで書き込みの完了は保証されているので、2つ目は性能のためだけにある`,
    `シェーダーのコンパイルに失敗する。バリアはループ内に偶数個必要だから`,
    `⟦gTileLightIndices⟧ への書き込みが他のスレッドグループに見えなくなる`,
  ],
  answer: [0],
  exp: `このシェーダーは、64 個のライトを1組として次の手順を繰り返します。

1. グループ内の 64 スレッドが1つずつライトを読み、画面上の矩形に投影して ⟦groupshared⟧ に書く
2. **バリア1**: 全員の書き込みが終わるのを待つ（終わる前に読むと未完成のデータを使う）
3. 各スレッドが、自分のタイルと 64 個の矩形の重なりを判定する
4. **バリア2**: 全員が読み終わるのを待つ（終わる前に次の周回の書き込みが始まると、データを上書きしてしまう）

1つ目は「書いてから読む」、2つ目は「読んでから書く」順序を守るためのもので、どちらも必要です。

また、バリアは**グループの全スレッドが到達しないと先へ進めない**ため、画面外のタイル（⟦valid = false⟧）のスレッドも ⟦return⟧ せずにループとバリアに参加させています。投影結果を共有しているので、64 個のスレッドがそれぞれ同じライトを投影し直す必要がありません。`,
  refs: [
    ['SH/LightCulling/LightCullingCS.hlsl', 90, '⟦groupshared⟧ の宣言'],
    ['SH/LightCulling/LightCullingCS.hlsl', 156, '1つ目のバリア'],
    ['SH/LightCulling/LightCullingCS.hlsl', 166, '2つ目のバリア'],
  ],
},
{
  id: 'render-07', cat: 'render', lv: 2, type: 'open',
  q: `ライトカリングシェーダーの冒頭コメントには「保守的に判定する」と書かれています。何が保守的なのか、その結果どのような影響があるかを説明してください。`,
  model: `- 深度プリパスを使わないので、タイルに写っている物体の深度範囲（最小・最大 Z）でライトを絞り込まない。ライトの境界球を画面上の矩形に投影し、**矩形がタイルと重なれば登録**する
- そのため、画面上では重なっていても、実際のピクセルからは奥行き方向に遠いライトも登録される（偽陽性）。逆に、影響するはずのライトが漏れること（偽陰性）は起きない
- 境界球がカメラの近くや背後にあって投影できない場合（⟦clip.w <= 0.0001⟧）は、画面全体を覆う矩形として扱う
- 影響: 見た目は正しいが、ピクセルシェーダーが余分なライトをループで処理するぶん負荷が増える。1タイルあたりの上限 ⟦kMaxLightsPerTile = 1024⟧ を超えたライトは打ち切られる`,
  exp: `「保守的」とは、間違えるなら**多めに含める側**に倒す、という意味です。漏れは見た目の誤り（ライトが急に消える）に直結しますが、多すぎるのはコストが増えるだけです。

より厳密にするには、深度プリパスでタイルごとの深度範囲を求め、視錐台（タイル）とライトの球を3次元で判定する方法（2.5D カリング、クラスタードシェーディング）があります。`,
  refs: [
    ['SH/LightCulling/LightCullingCS.hlsl', 1, '設計コメント'],
    ['SH/LightCulling/LightCullingCS.hlsl', 68, '投影できない場合は画面全体'],
    ['KE/Graphics/Renderer/Renderer.h', 85, '⟦kMaxLightsPerTile = 1024⟧'],
  ],
},
{
  id: 'render-08', cat: 'render', lv: 2, type: 'single',
  q: `描画リストのソート比較関数 ⟦CompareSortableEntry⟧ は、パイプライン・メッシュ・インデックス範囲・マテリアルの順で比較しますが、**テクスチャは比較に含めていません**。その理由として最も適切なものはどれですか。`,
  code: { file: 'KE/Scene/Components/Render/SceneRenderer.cpp', line: 488, src: R`
bool CompareSortableEntry(const SortableEntry &a, const SortableEntry &b) {
    if (a.kindOrder != b.kindOrder) return a.kindOrder < b.kindOrder;
    if (a.entry.target != b.entry.target) {
        const std::int32_t aPriority = a.entry.target ? a.entry.target->GetRenderOrderPriority() : 0;
        const std::int32_t bPriority = b.entry.target ? b.entry.target->GetRenderOrderPriority() : 0;
        if (aPriority != bPriority) return aPriority < bPriority;
        return a.entry.target < b.entry.target;
    }
    if (a.pipelinePriority != b.pipelinePriority) return a.pipelinePriority < b.pipelinePriority;
    if (a.renderPriority != b.renderPriority) return a.renderPriority < b.renderPriority;
    if (a.entry.pipelineName != b.entry.pipelineName) return a.entry.pipelineName < b.entry.pipelineName;
    if (a.entry.meshHandle != b.entry.meshHandle) return a.entry.meshHandle < b.entry.meshHandle;
    if (a.entry.indexStart != b.entry.indexStart) return a.entry.indexStart < b.entry.indexStart;
    if (a.entry.indexCount != b.entry.indexCount) return a.entry.indexCount < b.entry.indexCount;
    return a.entry.materialHandle < b.entry.materialHandle;
}` },
  choices: [
    `テクスチャはバインドレス（インデックスで参照）なので、テクスチャが変わってもデスクリプタを差し替える必要がなく、描画の状態切り替えにならないため`,
    `テクスチャはマテリアルの中で必ず1枚に固定されているため`,
    `テクスチャのハンドルは毎フレーム変わるので、ソートしても意味がないため`,
    `テクスチャの比較は GPU 側で自動的に行われるため`,
  ],
  answer: [0],
  exp: `描画リストのソートの目的は、**状態の切り替え（パイプライン・頂点/インデックスバッファ・定数バッファ）が少なくなる順番**に並べ、同じものが続く範囲をまとめてインスタンシング描画することです。

テクスチャは SRV ヒープの予約レンジにまとめて置かれ、シェーダーはインデックスで ⟦gTextures[i]⟧ を参照します（gpures-03）。テクスチャが違うだけなら追加のバインドは要らないので、ソートキーに入れる必要がありません。

比較の順番にも意味があります。

- ⟦kindOrder⟧ → 描画先（RenderOrderPriority → ポインタ）: 別の描画先の結果をポストエフェクトで使う場合に、その描画先が先に描き終わっていることを保証する
- ⟦pipelinePriority⟧ → ⟦renderPriority⟧: 不透明物 → 半透明物の順など、見た目に関わる順番
- 残り: 状態切り替えを減らすための並び

ソートには ⟦std::stable_sort⟧ を使い、キーが同じ要素は元の順番を保ちます。`,
  refs: [
    ['KE/Scene/Components/Render/SceneRenderer.cpp', 488, '⟦CompareSortableEntry⟧'],
    ['KE/Scene/Components/Render/SceneRenderer.cpp', 1195, '⟦std::stable_sort⟧'],
  ],
},
{
  id: 'render-09', cat: 'render', lv: 2, type: 'single',
  q: `同じ形状のバッチに StructuredBuffer を割り当てるキーは ⟦BatchKeySequencer::Next⟧ で作ります。1回の ⟦RenderSceneContent⟧ の中で、同じ coreKey ⟦"X"⟧ に対して ⟦Next⟧ を3回呼んだときの戻り値はどれですか。`,
  code: { file: 'KE/Graphics/Renderer/RendererInternal.h', line: 577, src: R`
class BatchKeySequencer {
public:
    std::string Next(const std::string &coreKey) {
        auto &count = counts_[coreKey];
        std::string key = (count == 0) ? coreKey : (coreKey + "|#" + std::to_string(count));
        ++count;
        return key;
    }

private:
    std::unordered_map<std::string, std::uint32_t> counts_;
};` },
  choices: [
    `⟦"X"⟧、⟦"X|#1"⟧、⟦"X|#2"⟧`,
    `⟦"X|#0"⟧、⟦"X|#1"⟧、⟦"X|#2"⟧`,
    `⟦"X"⟧、⟦"X"⟧、⟦"X"⟧`,
    `⟦"X|#1"⟧、⟦"X|#2"⟧、⟦"X|#3"⟧`,
  ],
  answer: [0],
  exp: `1回目は coreKey そのもの、2回目以降は ⟦"|#n"⟧ を付けます。

インスタンシングでは、バッチごとにワールド行列などを StructuredBuffer に詰め、⟦DrawIndexedInstanced⟧ 1回で描きます。このバッファはキーで取り出して再利用し、**内容が前回と同じなら書き込みを省略**します（⟦GetOrUpdateStructuredBuffer⟧）。

- 同じ形状のバッチが1回の描画に複数あっても、連番で別々のバッファになる
- 描画リストの並びは決定的なので、同じ内容なら毎フレーム同じキーになり、書き込みの省略が効く
- シーケンサーを**フレームをまたいで使い回してはいけない**（連番が増え続け、本来同じバッチが別のキーになってしまう）。そのため ⟦RenderSceneContent⟧ の冒頭で毎回作り直している`,
  refs: [
    ['KE/Graphics/Renderer/RendererInternal.h', 577, '⟦BatchKeySequencer⟧'],
    ['KE/Graphics/Renderer/RendererDraw.cpp', 55, '決定的なキーと書き込み省略についてのコメント'],
    ['KE/Graphics/Renderer/RendererDraw.cpp', 306, '⟦DrawIndexedInstanced⟧'],
  ],
},
{
  id: 'render-10', cat: 'render', lv: 2, type: 'single',
  q: `ポストエフェクトを3パス続けて適用するとき、各パスの入力と出力の扱いとして正しいものはどれですか。`,
  choices: [
    `各パスの前に ⟦ScreenBuffer::NextPass()⟧ で書き込み先を切り替え、直前のパスの結果を SRV（⟦Pixel:gTexture⟧、サンプラーは LinearClamp）として読みながら、もう一方のバッファへ書き込む（ピンポンバッファ）`,
    `1枚のバッファを SRV と RTV の両方として同時にバインドし、その場で書き換える`,
    `パスごとに新しいテクスチャを作成し、全パスが終わったらまとめて解放する`,
    `3パスぶんのシェーダーを1つのピクセルシェーダーに連結して、1回で描画する`,
  ],
  answer: [0],
  exp: `同じリソースを、読み込み（SRV）と書き込み（RTV）に同時に使うことはできません。そこで2枚のバッファを交互に使い、「前のパスで書いたものを読み、もう一方に書く」を繰り返します。

⟦RenderPostProcess⟧ はパスごとに ⟦NextPass()⟧ → 前の結果を ⟦gTexture⟧ にバインド → 追加のテクスチャ・サンプラー・定数バッファをバインド → 描画、を行います。独自の描画処理を持つエフェクトは ⟦RenderCustomInterface⟧ に任せます。

エディターのプレビューなどで最終結果を表示するときは ⟦GetPreviewSrvHandle⟧ を使います。何パス適用したかで最終結果がどちらのバッファにあるかが変わるため、その時点の最終結果を指す SRV を安定して返すようにしています。`,
  refs: [
    ['KE/Graphics/Renderer/RendererPostProcess.cpp', 156, '⟦RenderPostProcess⟧'],
    ['KE/Graphics/ScreenBuffer.h', 96, '⟦NextPass⟧'],
    ['KE/Graphics/ScreenBuffer.h', 111, '⟦GetPreviewSrvHandle⟧'],
  ],
},
]);
