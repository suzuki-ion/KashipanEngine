// パイプラインとシェーダー
QUIZ.add([
{
  id: 'pipe-01', cat: 'pipeline', lv: 2, type: 'single',
  q: `パイプライン名 ⟦Object3D.Toon.Solid.BlendTranslucent⟧ を ⟦TryResolvePipelineVariant⟧ で解決したとき（クック済みデータ無し）、合成されるパイプラインの設定として正しいものはどれですか。`,
  code: { file: 'KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', line: 102, src: R`
    const std::string depthStencilPreset = isWorld ? "DepthEnable"
        : (base != "Object3D") ? "DepthDisable"
        : (blendPreset == "Translucent") ? "DepthEnableToMaskZero" : "DepthEnable";
⊘    // TranslucentのBlend方程式はNormalと同一（SrcAlpha/InvSrcAlpha）のため、同じBlendStateプリセットを再利用する
    const std::string blendStatePreset = (blendPreset == "Translucent") ? "Normal" : blendPreset;
⊘    // 既存の静的Pipelines/*.jsonと同じ規則: BlendStateがNormal/None（不透明・非合成）は先に描き、
⊘    // それ以外（Add等の透明合成系、Translucent）は通常描画より後段（RenderPriority=2）で描く
    const int renderPriority = (blendPreset == "Normal" || blendPreset == "None") ? 1 : 2;` },
  choices: [
    `ラスタライザ Solid／BlendState Normal／深度 DepthEnableToMaskZero（テストのみ・書き込み無し）／RenderPriority 2／ピクセルシェーダー ⟦Object3D.Toon.Pixel⟧`,
    `ラスタライザ Solid／BlendState Translucent／深度 DepthEnable／RenderPriority 1／ピクセルシェーダー ⟦Object3D.Pixel⟧`,
    `ラスタライザ Solid／BlendState Normal／深度 DepthDisable／RenderPriority 2／ピクセルシェーダー ⟦Object3D.Toon.Pixel⟧`,
    `ラスタライザ DoubleSidedCulling／BlendState Normal／深度 DepthEnableToMaskZero／RenderPriority 1／ピクセルシェーダー ⟦Object3D.Toon.Pixel⟧`,
  ],
  answer: [0],
  exp: `パイプライン名を「⟦.⟧」で区切ったトークンから、JSON のパイプライン定義をその場で組み立てる仕組みです。

- ⟦Solid⟧ → ラスタライザのプリセット
- ⟦BlendTranslucent⟧ → 計算式は通常のアルファブレンドと同じなので、BlendState は **Normal** を使い回す
- Object3D かつ Translucent → 深度は**テストするが書き込まない**（⟦DepthEnableToMaskZero⟧）。半透明の後ろにある物体も描けるようにするため
- Normal/None 以外のブレンドは **RenderPriority 2**（不透明物を描いた後）
- ⟦Toon⟧ があり、追加のシェーダーモジュールが無いので ⟦Object3D.Toon.Pixel⟧ プリセットを使う

半透明どうしは自動でソートされないので、重なり順は RenderPriority で手動調整する必要がある、とコメントに書かれています。`,
  refs: [
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 36, '⟦TryResolvePipelineVariant⟧'],
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 102, '深度・ブレンド・優先度の決定'],
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 119, 'ピクセルシェーダープリセットの選択'],
  ],
},
{
  id: 'pipe-02', cat: 'pipeline', lv: 2, type: 'multi',
  q: `次のパイプライン名のうち、⟦TryResolvePipelineVariant⟧ で**解決できずに失敗するものをすべて**選んでください（クック済みデータは無いものとします）。`,
  code: { file: 'KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', line: 45, src: R`
    const std::vector<std::string> tokens = SplitByDot(pipelineName);
    if (tokens.size() < 3) return result; ⊘// Base + Raster + Blend が最低限必要
    ...
    for (size_t i = 1; i < tokens.size(); ++i) {
        const std::string &token = tokens[i];
        if (token == "Toon") {
            if (base != "Object3D") return result; ⊘// Object2D向けのToonプリセットは存在しない
            isToon = true;
        } else if (token == "World") {
            ...
            if (base != "Object2D") return result;
            isWorld = true;
        } else if (token == "Solid" || token == "DoubleSidedCulling") {
            if (!rasterPreset.empty()) return result; ⊘// 重複指定
            rasterPreset = token;
        } else if (token.rfind("Blend", 0) == 0 && token.size() > 5) {
            const std::string suffix = token.substr(5);
            if (!BlendSuffixes().count(suffix)) return result;
            if (!blendPreset.empty()) return result; ⊘// 重複指定
            blendPreset = suffix;
        } else if (const auto *def = findModule(token); def && (IsTwoDimensionalSlot(def->slot) == (base == "Object2D"))) {
⊘            // 3D系モジュールはObject3D、2D系（Composite2D/Alpha2D）モジュールはObject2Dのパイプライン名でのみ受理する
            if (!seenModuleTokens.insert(token).second) return result; ⊘// 重複指定
            moduleTokens.push_back(token);
        } else {
            return result; ⊘// 未知トークン
        }
    }
    if (rasterPreset.empty() || blendPreset.empty()) return result;` },
  choices: [
    `⟦Object2D.Toon.Solid.BlendNormal⟧`,
    `⟦Object3D.Solid⟧`,
    `⟦Object3D.Solid.DoubleSidedCulling.BlendAdd⟧`,
    `⟦Object3D.World.Solid.BlendNormal⟧`,
    `⟦Object2D.World.Solid.BlendNormal⟧`,
    `⟦Object3D.BlendAdd.Solid⟧`,
  ],
  answer: [0, 1, 2, 3],
  exp: `- ⟦Object2D.Toon…⟧ → Toon は Object3D 専用なので失敗
- ⟦Object3D.Solid⟧ → トークンが3つ未満（Blend が無い）なので失敗
- ⟦Solid.DoubleSidedCulling⟧ → ラスタライザの重複指定で失敗
- ⟦Object3D.World…⟧ → World は Object2D 専用なので失敗（エディターで 2D オブジェクトを 3D 空間に置くためのバリアント）
- ⟦Object2D.World.Solid.BlendNormal⟧ → 成功
- ⟦Object3D.BlendAdd.Solid⟧ → **成功**。2つ目以降のトークンは順番を問わず、「種類ごとに1回だけ」を確かめているだけです

ブレンドの接尾辞として使えるのは Add／Exclusion／Multiply／None／Normal／Screen／Subtract／Translucent です。最初にクック済みのパイプライン表を引き、見つかればそれを優先して返します。`,
  refs: [
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 46, 'トークン数のチェック'],
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 69, 'Toon は Object3D 専用'],
    ['KE/Graphics/Pipeline/System/PipelineVariantResolver.cpp', 75, 'World は Object2D 専用'],
  ],
},
{
  id: 'pipe-03', cat: 'pipeline', lv: 3, type: 'single',
  q: `⟦ShaderCompiler⟧ のバイトコードキャッシュについて正しい説明はどれですか。`,
  code: { file: 'KE/Graphics/Pipeline/System/ShaderCompiler.cpp', line: 315, src: R`
        std::string cacheKey = "ShaderBytecode-v1|" + DxcIdentity();
        for (const auto &argument : wstrArgs) {
            const auto text = ConvertString(argument);
            cacheKey += "|" + std::to_string(text.size()) + ":" + text;
        }
        cacheKey += "|cwd=" + ContentCache::PathText(std::filesystem::current_path());
        if (!cookOutput_ && shaderCacheDirectory_.empty()) shaderCacheDirectory_ = ContentCache::Directory(ProjectPaths::ProjectRoot(), "Shaders");
        const auto cachePath = shaderCacheDirectory_ / (ContentCache::Digest(cacheKey) + ".cache");` },
  choices: [
    `キーは「DXC の識別子＋すべてのコンパイル引数（長さ付きで連結）＋カレントディレクトリ」から作る。ソースとインクルードファイルの中身はキーに入れず、「依存ファイルとそのハッシュ」としてキャッシュに記録し、読み込むときに一致を確かめる`,
    `ソースファイルの更新日時だけを比べ、新しければ再コンパイルする`,
    `キーはファイル名とエントリポイントだけなので、マクロ定義を変えても同じキャッシュが使われる`,
    `インクルードファイルの変更は検出できないため、手動でキャッシュを消す必要がある`,
  ],
  answer: [0],
  exp: `キャッシュの有効性を2段階で確かめています。

1. **キー**: DXC のバージョン（⟦DxcIdentity()⟧）、⟦-E⟧ ⟦-T⟧ ⟦-D⟧ などの全引数、カレントディレクトリ。そのダイジェストがキャッシュファイル名になる
2. **依存の検証**: コンパイル時に ⟦RecordingIncludeHandler⟧ が、実際に読み込んだインクルードファイルとハッシュを記録する。次回は記録されたファイルのハッシュを計算し直し、1つでも違えばキャッシュを使わない

各引数を ⟦"|" + 長さ + ":" + 文字列⟧ で連結しているのは、区切り文字の曖昧さをなくすためです。単に ⟦|⟧ でつなぐと、⟦["a|b", "c"]⟧ と ⟦["a", "b|c"]⟧ が同じキーになってしまいます。

さらに、依存ファイルのハッシュとコンパイラが実際に受け取ったバイト列が食い違ったとき（コンパイル中にファイルが書き換えられたとき）は ⟦cacheable = false⟧ にして、その結果は保存しません。`,
  refs: [
    ['KE/Graphics/Pipeline/System/ShaderCompiler.cpp', 315, 'キャッシュキーの組み立て'],
    ['KE/Graphics/Pipeline/System/ShaderCompiler.cpp', 37, '⟦RecordingIncludeHandler⟧'],
    ['KE/Graphics/Pipeline/System/ShaderCompiler.cpp', 352, 'ソース本体のハッシュ検証'],
  ],
},
{
  id: 'pipe-04', cat: 'pipeline', lv: 1, type: 'multi',
  q: `⟦ShaderCompiler⟧ が DXC に渡しているコンパイル引数を**すべて**選んでください。`,
  code: { file: 'KE/Graphics/Pipeline/System/ShaderCompiler.cpp', line: 280, src: R`
        wstrArgs.emplace_back(wFilePath);   // ソース名
        wstrArgs.emplace_back(L"-E");
        wstrArgs.emplace_back(wEntry);      // エントリーポイント
        wstrArgs.emplace_back(L"-T");
        wstrArgs.emplace_back(wTarget);     // ターゲットプロファイル
⊘        // デバッグ情報、行優先レイアウト。最適化は無効。
        if (!cookOutput_) {
            wstrArgs.emplace_back(L"-Zi");
            wstrArgs.emplace_back(L"-Qembed_debug");
        }
        wstrArgs.emplace_back(L"-Zpr");
        wstrArgs.emplace_back(L"-Od");` },
  choices: [
    `⟦-Zpr⟧（行列を行優先でパックする）`,
    `⟦-Od⟧（最適化を無効にする）`,
    `⟦-I⟧ ＋ ソースファイルのあるディレクトリ`,
    `⟦-O3⟧`,
    `⟦-spirv⟧`,
    `⟦-WX⟧（警告をエラーとして扱う）`,
  ],
  answer: [0, 1, 2],
  exp: `- ⟦-Zpr⟧: C++ 側の ⟦Matrix4x4⟧ は行優先で、⟦v * M⟧ の行ベクトル規約です（math-04）。HLSL 側も行優先でパックすれば、転置せずにそのままアップロードできます
- ⟦-Od⟧: 最適化を無効にしています（コメントにも明記）。PIX などでのデバッグはしやすい反面、GPU 側の実行速度は落ちます
- ⟦-I <ソースのディレクトリ>⟧: 相対パスの ⟦#include⟧ を解決するため
- ⟦-Zi -Qembed_debug⟧: クック出力（配布用）でないときだけ、デバッグ情報を埋め込みます
- ⟦-D⟧ でマクロも渡します

⟦-O3⟧ ⟦-spirv⟧ ⟦-WX⟧ は指定していません。警告はログに Warning として出すだけで、ビルドは失敗させません。`,
  refs: [
    ['KE/Graphics/Pipeline/System/ShaderCompiler.cpp', 290, '⟦-Zpr⟧ と ⟦-Od⟧'],
  ],
},
{
  id: 'pipe-05', cat: 'pipeline', lv: 3, type: 'single',
  q: `ルートシグネチャをシェーダーのリフレクションから自動生成するとき、ピクセルシェーダーだけが次の3つを使っていたとします。生成されるルートパラメータはどれですか。

- ⟦cbuffer Material : register(b0)⟧
- ⟦Texture2D gTextures[] : register(t0)⟧（境界無し配列）
- ⟦SamplerState gSamplers[6] : register(s0)⟧`,
  code: { file: 'KE/Graphics/Pipeline/System/PipelineCreator.cpp', line: 167, src: R`
                if (rb.Type() == D3D_SIT_CBUFFER) {
⊘                    // CBV は RootDescriptor としてステージ別に追加
                    cbvRootDescriptors.push_back({ rb.BindPoint(), rb.Space() , s });
                    continue;
                }
⊘                // SRV/UAV/Sampler は DescriptorTable にまとめる（ステージ別）
                ...
                D3D12_DESCRIPTOR_RANGE_TYPE rtype = getRangeType(rb.Type());
⊘                // レジスタ単位で DescriptorTable を分割する
                RangeBuildKey key{ rtype, rb.Space(), s, rb.BindPoint() };
                ...
                D3D12_DESCRIPTOR_RANGE range{};
                range.RangeType = key.type;
                range.NumDescriptors = rb.BindCount() == 0 ? UINT_MAX : rb.BindCount();` },
  choices: [
    `ルート CBV×1（b0、ピクセルシェーダーから可視）＋ デスクリプタテーブル×2（t0: NumDescriptors = UINT_MAX、s0: NumDescriptors = 6）`,
    `ルート定数×1 ＋ デスクリプタテーブル×1（t0 と s0 を1つのテーブルにまとめる）`,
    `ルート CBV×1 ＋ SRV のテーブル×1 ＋ 静的サンプラー×6`,
    `デスクリプタテーブル×1（b0・t0・s0 を連続して並べる）`,
  ],
  answer: [0],
  exp: `自動生成の規則は次の通りです。

- **cbuffer** → ステージごとに**ルート CBV**（ルートデスクリプタ）。space → レジスタ → ステージの順でソートし、重複を取り除いてから並べる
- **SRV / UAV / Sampler** → (種類, space, ステージ, 開始レジスタ) ごとに**1つのデスクリプタテーブル**。レジスタ単位で分けるので、リソースを個別にバインドでき、連続配置を前提にしない
- ⟦BindCount() == 0⟧（境界無し配列）→ ⟦NumDescriptors = UINT_MAX⟧。バインドレステクスチャ用

サンプラー配列が静的サンプラーでない理由はコメントにあります。⟦gSamplers[mat.samplerIndex]⟧ のように**実行時のインデックスで配列を引く**には、ヒープ上に実体のあるデスクリプタが必要で、静的サンプラーではできません（D3D12 検証エラー #690 で判明）。そこでサンプラーヒープの予約レンジを指すテーブルを1回バインドしています。`,
  refs: [
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 120, '自動生成の開始'],
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 173, '静的サンプラーを使わない理由'],
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 189, '境界無し配列 → UINT_MAX'],
  ],
},
{
  id: 'pipe-06', cat: 'pipeline', lv: 2, type: 'single',
  q: `入力レイアウトも頂点シェーダーのリフレクションから自動生成されます。生成される要素の性質として正しいものはどれですか。`,
  choices: [
    `すべての要素がスロット 0・頂点単位（PER_VERTEX_DATA）で、オフセットは ⟦D3D12_APPEND_ALIGNED_ELEMENT⟧（前の要素の直後）。そのため C++ 側の頂点構造体は、VS の入力と同じ順番でメンバを並べる必要がある`,
    `ワールド行列はスロット 1 のインスタンス単位データとして自動で追加される`,
    `オフセットは C++ 側の頂点構造体をリフレクションして計算される`,
    `形式はすべて ⟦R32G32B32A32_FLOAT⟧ に統一される`,
  ],
  answer: [0],
  exp: `VS の入力シグネチャ（セマンティクス・型・要素数）から ⟦D3D12_INPUT_ELEMENT_DESC⟧ を作り、⟦AlignedByteOffset = D3D12_APPEND_ALIGNED_ELEMENT⟧ で詰めて並べます。

オフセットを「直前の要素の直後」として自動で決めるので、**C++ の頂点構造体のメンバ順と VS 入力の宣言順が一致している**ことが暗黙の前提です。

インスタンスごとの行列は入力レイアウトではなく **StructuredBuffer** で渡し、シェーダー側で ⟦SV_InstanceID⟧ を使って読みます（render-09）。`,
  refs: [
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 312, '⟦APPEND_ALIGNED_ELEMENT⟧'],
  ],
},
{
  id: 'pipe-07', cat: 'pipeline', lv: 1, type: 'open',
  q: `⟦EngineData/AssetsTemplate/Default/KashipanEngine/Pipeline/⟧ にあるパイプライン JSON やシェーダーを修正しました。これだけでは既存のゲームプロジェクトに反映されません。その理由と、追加で必要な作業を説明してください。`,
  model: `- 新規プロジェクトを作るとき、⟦ProjectManager⟧ がテンプレート（⟦EngineData/AssetsTemplate/<テンプレート名>/⟧）の中身を ⟦GameProjects/<名前>/Assets/⟧ へ**丸ごとコピー**する
- そのため各プロジェクトは、パイプライン定義・シェーダー・マテリアルなどの**独立したコピー**を持っていて、テンプレートを変えても既存プロジェクトのファイルは変わらない
- 追加の作業: ⟦GameProjects/*/Assets/KashipanEngine/Pipeline/⟧ 以下の対応するファイルを探し、同じ変更を反映する`,
  exp: `プロジェクトごとにパイプラインを調整できる代わりに、エンジン側の修正を配る仕組みがありません。CLAUDE.md の「AssetsTemplate と Projects の関係」にも、パイプライン関連を変更したら既存プロジェクトへ同期する、という運用ルールとして書かれています。`,
  refs: [
    ['KE/Core/ProjectManager.h', 12, 'テンプレートのコピーに関するドキュメントコメント'],
    ['CLAUDE.md', 0, 'AssetsTemplate と Projects の関係'],
  ],
},
]);
