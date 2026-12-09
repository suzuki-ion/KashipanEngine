// コードレビュー（review-01〜13: 以前のコードにあった問題点。修正済みで、解説に修正内容と今のコードを載せている）
// （review-14〜20: 現在のコードに残っている問題点。解説に直し方の例を載せている）
QUIZ.add([
{
  id: 'review-01', cat: 'review', lv: 2, type: 'single',
  q: `修正前の ⟦HeapSRV⟧（⟦HeapRTV⟧ ⟦HeapDSV⟧ ⟦HeapSampler⟧ も同じ）のデストラクタは、中で基底クラスのデストラクタを明示的に呼んでいました。これにはどんな問題がありますか。`,
  code: { file: 'KE/Core/DirectX/DescriptorHeaps/HeapSRV.h', before: true, src: R`
    virtual ~HeapSRV() {
        LogScope scope;
        Log(Translation("instance.destroying"), LogSeverity::Debug);
        DescriptorHeapBase::~DescriptorHeapBase();
        Log(Translation("instance.destroyed"), LogSeverity::Debug);
    }` },
  choices: [
    `派生クラスのデストラクタ本体が終わると、基底クラスのデストラクタは**自動でもう一度**呼ばれる。同じ基底部分を2回破棄することになり、未定義動作になる`,
    `明示的に呼んだので自動の呼び出しは省略される。書き方は冗長だが動作に問題はない`,
    `基底のデストラクタは virtual なので、明示的に呼ぶと派生のデストラクタが再帰的に呼ばれ、無限ループになる`,
    `基底のデストラクタを先に呼ばないとメンバーが解放されないので、この書き方が必要`,
  ],
  answer: [0],
  exp: `C++ では、派生クラスのデストラクタの本体が終わった後、**メンバーと基底クラスのデストラクタがコンパイラによって自動で呼ばれます**。明示的に呼ぶと、基底の ⟦descriptorHeap_⟧（ComPtr）や空きインデックスの ⟦std::vector⟧ が2回破棄されます。

⟦DescriptorHeapBase::~DescriptorHeapBase()⟧ のようにクラス名を付けて呼ぶと仮想呼び出しにはならないので、無限ループにはなりません。

修正前にクラッシュしていなかったのは、**たまたま**です。

- 1回目の破棄で ⟦ComPtr::Reset()⟧ によりポインタが nullptr になっている
- MSVC の ⟦std::vector⟧ は破棄時に内部ポインタを nullptr に戻すので、2回目は何もしない

別のメンバー（生ポインタを ⟦delete⟧ するものなど）を足した時点で二重解放になっていました。

**修正内容**: 4つのヒープすべてで明示的な呼び出しの行を消し、「基底のデストラクタは本体の後に自動で呼ばれるので呼ばない」という理由をコメントに残しました。あわせて、⟦HeapSRV.h⟧ のクラスの説明コメントが「レンダーターゲットビュー用」のままになっていたのを「CBV/SRV/UAV 用」に直しています。`,
  expCode: { file: 'KE/Core/DirectX/DescriptorHeaps/HeapSRV.h', line: 14, after: true, src: R`
    virtual ~HeapSRV() {
        LogScope scope;
        Log(Translation("instance.destroying"), LogSeverity::Debug);
        // 基底クラス（DescriptorHeapBase）のデストラクタはこの本体の後に自動で呼ばれる。
        // ここで明示的に呼ぶと基底部分を二重に破棄してしまう（未定義動作）ため呼ばない
        Log(Translation("instance.destroyed"), LogSeverity::Debug);
    }` },
  refs: [
    ['KE/Core/DirectX/DescriptorHeaps/HeapSRV.h', 14, 'デストラクタ（修正後）'],
    ['KE/Core/DirectX/DescriptorHeaps/HeapRTV.h', 15, '同じ修正'],
    ['KE/Core/DirectX/DescriptorHeaps/HeapDSV.h', 15, '同じ修正'],
    ['KE/Core/DirectX/DescriptorHeaps/HeapSampler.h', 17, '同じ修正'],
    ['KE/Core/DirectX/DescriptorHeaps/HeapSRV.h', 7, 'クラスの説明（修正後）'],
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 11, '基底のデストラクタ'],
  ],
},
{
  id: 'review-02', cat: 'review', lv: 2, type: 'single',
  q: `⟦EngineSettings.json⟧ の ⟦defaultEnableVSync⟧ を false にしてエンジンを起動したとします。修正前のコードでは、ウィンドウ用スワップチェーンの最初の Present はどうなると考えられますか。`,
  code: { file: 'KE/Core/DirectX/DX12SwapChain.cpp', before: true, src: R`
    if (swapChainType_ == SwapChainType::ForHwnd) {
        syncInterval = enableVSync_ ? 1 : 0;
        presentFlags = enableVSync_ ? 0 : DXGI_PRESENT_ALLOW_TEARING;
    }
...
    swapChainDesc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
    swapChainDesc.Flags = DXGI_SWAP_CHAIN_FLAG_ALLOW_MODE_SWITCH;` },
  choices: [
    `スワップチェーンを ⟦DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING⟧ 付きで作っていないので、⟦DXGI_PRESENT_ALLOW_TEARING⟧ 付きの Present は ⟦DXGI_ERROR_INVALID_CALL⟧ で失敗する。エンジンはログを出して例外を投げる`,
    `フラグが無視され、VSync なしで普通に表示される`,
    `DXGI が自動で VSync ありの Present に切り替える`,
    `問題なく動き、可変リフレッシュレートのモニターではティアリングが常に発生する`,
  ],
  answer: [0],
  exp: `⟦DXGI_PRESENT_ALLOW_TEARING⟧ を使うには、次の条件をすべて満たす必要があります。満たさないと Present が ⟦DXGI_ERROR_INVALID_CALL⟧ を返します。

- スワップチェーンを ⟦DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING⟧ 付きで作成している
- SyncInterval が 0
- 排他フルスクリーンではない

修正前は作成時のフラグが ⟦ALLOW_MODE_SWITCH⟧ だけで、⟦ResizeBuffers⟧ のフラグも同じでした。全プロジェクトの設定が ⟦true⟧（既定値）だったので、問題が表に出ていませんでした。

**修正内容**:
1. スワップチェーンを作る前に ⟦IDXGIFactory5::CheckFeatureSupport(DXGI_FEATURE_PRESENT_ALLOW_TEARING, ...)⟧ で対応しているかを調べ、⟦tearingSupported_⟧ に覚えておく
2. 対応していれば、作成時と ⟦ResizeBuffers⟧ 時の両方のフラグに ⟦DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING⟧ を足す（ResizeBuffers のフラグは作成時と一致させる必要がある）
3. Present では「VSync 無効」かつ「対応している」ときだけ ⟦DXGI_PRESENT_ALLOW_TEARING⟧ を付ける。対応していない環境では ⟦presentFlags = 0⟧ のまま、VSync なしで表示する`,
  expCode: [
    { file: 'KE/Core/DirectX/DX12SwapChain.cpp', line: 195, after: true, src: R`
    if (swapChainType_ == SwapChainType::ForHwnd) {
        syncInterval = enableVSync_ ? 1 : 0;
        // DXGI_PRESENT_ALLOW_TEARINGは、スワップチェーンをALLOW_TEARINGフラグ付きで作成した場合にしか
        // 指定できない（指定するとPresentがDXGI_ERROR_INVALID_CALLで失敗する）
        presentFlags = (!enableVSync_ && tearingSupported_) ? DXGI_PRESENT_ALLOW_TEARING : 0;
    }` },
    { file: 'KE/Core/DirectX/DX12SwapChain.cpp', line: 295, after: true, src: R`
    // VSync無効時にティアリングを許可して表示できるよう、対応環境ではALLOW_TEARING付きで作成する
    BOOL allowTearing = FALSE;
    tearingSupported_ = sDXGIFactory &&
        SUCCEEDED(sDXGIFactory->CheckFeatureSupport(DXGI_FEATURE_PRESENT_ALLOW_TEARING, &allowTearing, sizeof(allowTearing))) &&
        allowTearing == TRUE;
    if (tearingSupported_) {
        swapChainDesc.Flags |= DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING;
    }` },
  ],
  refs: [
    ['KE/Core/DirectX/DX12SwapChain.cpp', 199, 'Present のフラグ（修正後）'],
    ['KE/Core/DirectX/DX12SwapChain.cpp', 295, '作成時に対応を調べてフラグを足す'],
    ['KE/Core/DirectX/DX12SwapChain.cpp', 244, '⟦ResizeBuffers⟧ 時のフラグ（作成時と一致させる）'],
    ['KE/Core/DirectX/DX12SwapChain.h', 156, '⟦tearingSupported_⟧'],
    ['KE/Core/DirectXCommon.cpp', 239, '⟦defaultEnableVSync⟧ を反映'],
  ],
},
{
  id: 'review-03', cat: 'review', lv: 3, type: 'single',
  q: `修正前の ⟦IGraphicsResource::TransitionTo⟧ は、リソースごとに決めた「状態のリスト（⟦transitionStates_⟧）」の中の位置だけで今の状態を覚えていました。リストが ⟦{PIXEL_SHADER_RESOURCE, RENDER_TARGET}⟧ のリソースに対して、次の順に呼んだとします。

1. ⟦TransitionTo(RENDER_TARGET)⟧
2. ⟦TransitionTo(COPY_SOURCE)⟧（読み戻しのため。リストに無い状態）
3. ⟦TransitionTo(RENDER_TARGET)⟧

修正前のコードでは、3 で何が起こりますか。`,
  code: { file: 'KE/Graphics/Resources/IGraphicsResource.cpp', before: true, src: R`
    const D3D12_RESOURCE_STATES before = GetCurrentState();
    if (before == desiredState) {
        return true;
    }
...
    commandList_->ResourceBarrier(1, &barrierDesc);

    // 追跡配列内に desiredState がある場合はインデックスを同期
    for (uint32_t i = 0; i < static_cast<uint32_t>(transitionStates_.size()); ++i) {
        if (transitionStates_[i] == desiredState) {
            currentStateIndex_ = i;
            return true;
        }
    }

⊘    // 配列に無い場合は追跡は更新できないが、バリア自体は発行済み
    return true;` },
  choices: [
    `2 の後も追跡上は RENDER_TARGET のままなので、3 は「すでに RENDER_TARGET」と判断してバリアを出さずに戻る。実際の GPU 上の状態は COPY_SOURCE のままで描画することになる`,
    `3 で正しく COPY_SOURCE → RENDER_TARGET のバリアが出る`,
    `2 の時点でリストに無い状態なので、バリアも出さずに false を返す`,
    `3 で RENDER_TARGET → RENDER_TARGET という無意味なバリアが出るが、害はない`,
  ],
  answer: [0],
  exp: `2 では RENDER_TARGET → COPY_SOURCE のバリアを**出している**のに、⟦currentStateIndex_⟧ は RENDER_TARGET の位置のままでした（コメントのとおり、リストに無い状態は追跡できない）。⟦GetCurrentState()⟧ は「リストのその位置の状態」を返していました。

その結果、3 では ⟦before == desiredState⟧ と判断されて何もしません。GPU 上は COPY_SOURCE のリソースにレンダーターゲットとして書き込むことになり、デバッグレイヤーでは状態の不一致エラー、デバッグレイヤー無しでは表示が壊れる原因になります。3 で別の状態（例: PIXEL_SHADER_RESOURCE）を指定した場合も、バリアの「変更前の状態」が実際と食い違います。

**修正内容**:
- リストの位置とは別に、**今の状態そのもの（⟦D3D12_RESOURCE_STATES currentState_⟧）を持つ**ようにした。⟦GetCurrentState()⟧ はこの値を返す
- ⟦TransitionTo⟧ は、リストに無い状態へ遷移したときも ⟦currentState_⟧ を必ず更新する。リストにある状態なら、位置（⟦currentStateIndex_⟧）も合わせる
- リストの位置は「次の状態へ進める」（⟦TransitionToNext⟧）の順番を決めるためだけに使う。⟦TransitionToNext⟧ もバリアの遷移前の状態には ⟦currentState_⟧ を使う

今のコードでは、上の 3 で COPY_SOURCE → RENDER_TARGET のバリアが正しく出ます。`,
  expCode: { file: 'KE/Graphics/Resources/IGraphicsResource.cpp', line: 138, after: true, src: R`
    const D3D12_RESOURCE_STATES before = GetCurrentState();
    if (before == desiredState) {
        return true;
    }
...
    commandList_->ResourceBarrier(1, &barrierDesc);

    // 実際の状態は、状態リストに含まれるかどうかに関わらず常に更新する
    // （リスト外の状態へ遷移した後も、次のバリアの遷移前状態を実際と一致させるため）
    currentState_ = desiredState;

    // 状態リスト内に desiredState がある場合は、TransitionToNext用の位置も同期する
    for (uint32_t i = 0; i < static_cast<uint32_t>(transitionStates_.size()); ++i) {
        if (transitionStates_[i] == desiredState) {
            currentStateIndex_ = i;
            break;
        }
    }
    return true;` },
  refs: [
    ['KE/Graphics/Resources/IGraphicsResource.cpp', 127, '⟦TransitionTo⟧'],
    ['KE/Graphics/Resources/IGraphicsResource.cpp', 166, '⟦TransitionToNext⟧（遷移前は ⟦currentState_⟧）'],
    ['KE/Graphics/Resources/IGraphicsResource.h', 94, '⟦GetCurrentState⟧（実際の状態を返す）'],
    ['KE/Graphics/Resources/IGraphicsResource.h', 147, '⟦currentState_⟧'],
  ],
},
{
  id: 'review-04', cat: 'review', lv: 2, type: 'single',
  q: `修正前の 4x4 行列の逆行列を求める関数は、行列式で割る部分が次のようになっていました。親オブジェクトのスケールを ⟦(0, 1, 1)⟧ にした状態で、子オブジェクトを「ワールド座標を保ったまま」付け替える処理（⟦local = world × 親のワールド行列の逆行列⟧）を行うとどうなりますか。`,
  code: { file: 'KE/Utilities/MathUtils/Matrix4x4.cpp', before: true, src: R`
    float det = 1.0f / (matrix.m[0][0] * c00 + matrix.m[0][1] * c01 + matrix.m[0][2] * c02 + matrix.m[0][3] * c03);` },
  choices: [
    `行列式が 0 なので ⟦det⟧ が無限大になり、逆行列の要素は無限大や NaN（⟦0 × ∞⟧）になる。子の Transform が NaN になり、親のスケールを戻しても子は元に戻らない`,
    `0 で割るとハードウェア例外が発生して、必ずクラッシュする`,
    `逆行列が単位行列になり、子は原点に移動する`,
    `スケールの 0 の成分だけが 0 のまま残り、残りの成分は正しく計算される`,
  ],
  answer: [0],
  exp: `どの軸かのスケールが 0 の行列は、空間を平面につぶしてしまうので**逆行列が存在しません**（行列式 = 0）。

- 浮動小数点の ⟦1.0f / 0.0f⟧ は（浮動小数点例外を有効にしていなければ）クラッシュせず ⟦+∞⟧ になる
- 余因子が 0 の要素は ⟦0 × ∞ = NaN⟧、それ以外は ⟦±∞⟧ になる
- NaN は計算に混ざると消えないので、子の位置・回転・スケールが NaN のまま保存される

「スケールを 0 にして隠す」演出や、エディターでスケール欄に 0 を入力したときに起こりえました。同じ関数はカメラのビュー行列（カメラのワールド行列の逆行列）やマウスでのオブジェクト選択にも使われています。

**修正内容**: 行列式が 0、または逆数が有限でない（∞ や NaN）ときは、割り算の結果を使わずに**単位行列を返す**ようにしました。3x3 版の ⟦Matrix3x3Inverse⟧ がもともと同じ扱いだったので、それにそろえています。

これで NaN が Transform に残ることは無くなりました。ただし単位行列は本当の逆行列ではありません（存在しないため）。厳密に扱いたい場面では、呼び出し側で行列式を調べて「ローカル行列を更新しない」などに分けるのが確実です。行列式がごく小さい（0 ではない）ときは今も大きな値になるので、⟦GameplayCommon.cpp⟧ のように結果が有限かを確かめてから使う書き方も有効です。`,
  expCode: { file: 'KE/Utilities/MathUtils/Matrix4x4.cpp', line: 116, after: true, src: R`
    const float determinant = matrix.m[0][0] * c00 + matrix.m[0][1] * c01 + matrix.m[0][2] * c02 + matrix.m[0][3] * c03;
    const float det = 1.0f / determinant;
    if (determinant == 0.0f || !std::isfinite(det)) {
        // 非正則（どれかの軸のスケールが0など）の場合は、Matrix3x3Inverseと同じく単位行列を返す。
        // そのまま割ると要素が∞やNaN（0×∞）になり、呼び出し側のTransform等にNaNが残り続けてしまう
        return Matrix4x4Identity();
    }` },
  refs: [
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 47, '⟦Matrix4x4Inverse⟧'],
    ['KE/Utilities/MathUtils/Matrix3x3.cpp', 32, '⟦Matrix3x3Inverse⟧（もともと単位行列を返していた）'],
    ['KE/Objects/Components/GameplayCommon.cpp', 139, '親の逆行列でローカル行列を求める例（結果が有限か確かめている）'],
    ['KE/Scene/Components/Render/SceneRenderer.cpp', 232, 'カメラのビュー行列'],
  ],
},
{
  id: 'review-05', cat: 'review', lv: 2, type: 'multi',
  q: `修正前の ⟦PriorityTaskDispatcher⟧ は、タスクを追加するたびに ⟦vector⟧ 全体を ⟦std::sort⟧ し、先頭を ⟦erase⟧ して取り出していました。改善案として**正しいものをすべて**選んでください。`,
  choices: [
    `優先度に加えて「追加した順の連番」も比べるようにすれば、同じ優先度のタスクは追加順に実行されるようになる`,
    `追加時に ⟦std::upper_bound⟧ で挿入位置を二分探索して ⟦insert⟧ すれば、全体のソートが要らなくなり、同じ優先度のタスクは追加順に並ぶ`,
    `⟦std::priority_queue⟧ にすると追加・取り出しとも O(log n) になる。ただしヒープは安定ではないので、追加順を守るには連番の比較も必要`,
    `⟦std::sort⟧ を ⟦std::stable_sort⟧ に変えれば、追加の計算量が O(log n) になる`,
    `⟦vector⟧ の先頭の ⟦erase⟧ は O(1) なので、取り出し側には問題が無い`,
  ],
  answer: [0, 1, 2],
  exp: `- ⟦std::sort⟧ は安定ではないので、同じ優先度のタスクの順番が保証されません。連番を第2キーにするのが一番確実です
- すでに並んでいる列に1つ足すだけなら、全体をソートし直す（O(n log n)）必要はありません。⟦upper_bound⟧ で「同じ優先度の最後の後ろ」を探して入れれば O(log n) の探索＋ O(n) の移動で済み、追加順も保たれます
- ⟦std::priority_queue⟧ は二分ヒープなので O(log n) ですが、同じ値の順番は保たれません
- ⟦stable_sort⟧ は順番を保つだけで、計算量は O(n log n) のままです
- ⟦vector⟧ の先頭を消すと残りを全部1つずつ詰めるので O(n) です。昇順ではなく降順に並べて**末尾から** ⟦pop_back⟧ すれば O(1) になります

タスク数が数十程度なら体感差はありませんが、起動時に数百のアセット読み込みを積む場合は差が出ます。

**修正内容**: 2つ目の案（⟦upper_bound⟧ で挿入位置を探して ⟦insert⟧）を採用し、入れ物を ⟦std::deque⟧ に変えて、先頭から ⟦pop_front⟧（O(1)）で取り出すようにしました。ワーカーに渡せなかったタスクは ⟦push_front⟧ で先頭に戻し、次の呼び出しで再試行します。`,
  expCode: { file: 'KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', line: 18, after: true, src: R`
	const auto insertPos = std::upper_bound(tasks_.begin(), tasks_.end(), priority,
		[](int value, const Task& element) {
			return value < element.priority;
		});
	tasks_.insert(insertPos, Task{ task, priority });
...
	while (!tasks_.empty() && hasIdleWorker_()) {
		// 最も優先度の高いタスクを取得
		Task task = std::move(tasks_.front());
		tasks_.pop_front();
		// タスクを追加（渡せなかった場合は失わないよう先頭に戻して、次の呼び出しで再試行する）
		if (!addTaskFunc_(task.func)) {
			tasks_.push_front(std::move(task));
			break;
		}
	}` },
  refs: [
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', 12, '⟦AddTask⟧（二分探索で挿入）'],
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', 25, '⟦ExecuteTasks⟧（先頭から ⟦pop_front⟧）'],
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.h', 41, '⟦std::deque<Task> tasks_⟧'],
  ],
},
{
  id: 'review-06', cat: 'review', lv: 3, type: 'single',
  q: `親 Q が非アクティブで、その子 P は自分のフラグ ⟦isActive_⟧ が true です（Q を非アクティブにしたとき、P のコンポーネントは ⟦Finalize⟧ 済み）。修正前の ⟦SetActive⟧ で ⟦P->SetActive(false)⟧、続けて ⟦P->SetActive(true)⟧ を呼ぶと、P のコンポーネントには何が起こりますか。`,
  code: { file: 'KE/Objects/EmptyObject.cpp', before: true, src: R`
void EmptyObject::SetActive(bool active) {
    if (isActive_ == active) return;
...
    isActive_ = active;
    InvalidateActiveStateCache();
    if (IsActive()) {
        Initialize();
    } else {
        Finalize();
    }` },
  choices: [
    `2回とも ⟦Finalize⟧ が呼ばれる。P はずっと実効的に非アクティブなのに、終了処理が重ねて呼ばれる（⟦SetActive(true)⟧ なのに ⟦Finalize⟧ が走る）`,
    `1回目は ⟦Finalize⟧、2回目は ⟦Initialize⟧ が呼ばれる`,
    `実効的な状態が変わらないので、どちらも何も呼ばれない`,
    `1回目は何も呼ばれず、2回目に ⟦Initialize⟧ が呼ばれる`,
  ],
  answer: [0],
  exp: `子孫に対しては「変更前の実効状態」と「変更後の実効状態」を比べていましたが、**自分自身（P）は変更後の ⟦IsActive()⟧ だけ**を見ていました。

- ⟦SetActive(false)⟧: フラグは変わる → ⟦IsActive()⟧ は false → ⟦Finalize⟧（Q のときに済んでいるので2回目）
- ⟦SetActive(true)⟧: フラグは変わる → でも親が非アクティブなので ⟦IsActive()⟧ は false → また ⟦Finalize⟧

⟦EmptyObject::Finalize⟧ は「ローカルに有効なコンポーネント」すべての ⟦FinalizeInterface⟧ を呼び、⟦FinalizeInterface⟧ は何も確認せずに ⟦Finalize()⟧ を呼びます。コンポーネントの終了処理が「1回だけ呼ばれる」前提（登録解除、ハンドルの解放など）だと、二重解除になります。

**修正内容**: 子孫と同じく、自分自身も変更前の実効状態（⟦selfWasActive⟧）を覚えておき、**実効状態が変わったときだけ** ⟦Initialize⟧ / ⟦Finalize⟧ を呼ぶようにしました。今のコードでは、上の例の P は2回とも実効的に非アクティブのままなので、何も呼ばれません（3つ目の選択肢の動きになります）。

コンポーネント側に「初期化済みか」のフラグを持たせて ⟦Finalize⟧ を冪等（何度呼んでも同じ結果）にしておくと、さらに安全です。`,
  expCode: { file: 'KE/Objects/EmptyObject.cpp', line: 244, after: true, src: R`
    const bool selfWasActive = IsActive();

    isActive_ = active;
    InvalidateActiveStateCache();
    const bool selfIsActive = IsActive();
    if (selfIsActive != selfWasActive) {
        if (selfIsActive) {
            Initialize();
        } else {
            Finalize();
        }
    }` },
  refs: [
    ['KE/Objects/EmptyObject.cpp', 235, '⟦SetActive⟧'],
    ['KE/Objects/EmptyObject.cpp', 409, '⟦EmptyObject::Finalize⟧'],
    ['KE/Objects/IObjectComponent.h', 144, '⟦FinalizeInterface⟧（確認なしで ⟦Finalize⟧）'],
  ],
},
{
  id: 'review-07', cat: 'review', lv: 3, type: 'single',
  q: `OBB 同士の接触情報（法線とめり込み量）を求める SAT では、辺どうしの外積を分離軸の候補にしています。修正前のコードは外積の長さが**ちょうど 0** のときだけ軸を飛ばしていました。2つの箱の辺が「ほぼ平行」なときに起こりうる問題はどれですか。`,
  code: { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', before: true, src: R`
inline bool GetOverlapOnAxisSAT(const Math::OBB &a, const Math::OBB &b, const Vector3 &axis, const Vector3 &t,
    float &outPenetration) {
    const float len2 = MathUtils::LengthSquared(axis);
    if (len2 == 0.0f) {
        outPenetration = std::numeric_limits<float>::infinity();
        return true;
    }

    const float invLen = 1.0f / std::sqrt(len2);
    const Vector3 nAxis = axis * invLen;` },
  choices: [
    `ほぼ平行な辺の外積は 0 にならず、ほとんどが丸め誤差でできた小さなベクトルになる。正規化すると向きがほぼでたらめな軸になり、その軸のめり込み量がたまたま最小だと、**接触法線が不自然な向き**になる（積んだ箱が横に滑る、震える）`,
    `⟦1.0f / std::sqrt(len2)⟧ が 0 除算になり、クラッシュする`,
    `ほぼ平行な軸は必ず「分離している」と判定されるので、箱同士が常にすり抜ける`,
    `計算が少し増えるだけで、結果は ⟦len2 == 0⟧ のときと同じになる`,
  ],
  answer: [0],
  exp: `単位ベクトル同士の外積の長さは ⟦sin θ⟧ です。θ がごく小さいと、外積の各成分は「ほぼ同じ値どうしの引き算」になり、有効桁がほとんど残りません（桁落ち）。長さは 0 ではないので判定は飛ばされず、正規化すると**向きに意味の無い単位ベクトル**ができます。

交差しているかどうか（true/false）だけなら、どんな向きの軸で調べても SAT としては正しい判定になるので、大きな問題にはなりにくいです。問題は「めり込みが最小の軸を接触法線にする」ComputeHit 側で、でたらめな軸が選ばれると、物理応答や押し戻しの向きがおかしくなります。

**修正内容**: しきい値 ⟦kSatParallelAxisEpsilonSq = 1e-6f⟧（⟦sin θ < 1e-3⟧、約 0.06 度）を定数にして、⟦len2⟧ がそれ未満なら軸を飛ばすようにしました。接触情報用の ⟦GetOverlapOnAxisSAT⟧ と、交差判定だけの ⟦OverlapOnAxis⟧ の両方で同じ定数を使っています。平行に近い辺の方向は、面の法線（各箱の3軸）の判定ですでに調べているので、飛ばしても判定漏れにはなりません。`,
  expCode: [
    { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 53, after: true, src: R`
inline constexpr float kSatParallelAxisEpsilonSq = 1e-6f;

inline bool OverlapOnAxis(const Math::OBB &a, const Math::OBB &b, const Vector3 &axis, const Vector3 &t) {
    const float len2 = MathUtils::LengthSquared(axis);
    if (len2 < kSatParallelAxisEpsilonSq) return true; // 軸がほぼ平行（外積がほぼゼロ） -> 判定をスキップ` },
    { file: 'KE/Objects/Collision/CollisionAlgorithms3D.h', line: 368, after: true, src: R`
inline bool GetOverlapOnAxisSAT(const Math::OBB &a, const Math::OBB &b, const Vector3 &axis, const Vector3 &t,
    float &outPenetration) {
    const float len2 = MathUtils::LengthSquared(axis);
    // ほぼ平行な辺の外積は向きが丸め誤差で決まるため、接触法線の候補にしない（kSatParallelAxisEpsilonSq参照）
    if (len2 < kSatParallelAxisEpsilonSq) {
        outPenetration = std::numeric_limits<float>::infinity();
        return true;
    }` },
  ],
  refs: [
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 53, 'しきい値の定数と説明'],
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 368, '接触情報用の軸判定'],
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 55, '交差判定だけの ⟦OverlapOnAxis⟧'],
    ['KE/Objects/Collision/CollisionAlgorithms3D.h', 396, '⟦ComputeHit(OBB, OBB)⟧'],
  ],
},
{
  id: 'review-08', cat: 'review', lv: 3, type: 'multi',
  q: `修正前のコードで、⟦RunParallelAndWait⟧ に渡したタスク（⟦taskForIndex⟧）の中で例外が投げられた場合について、正しいものを**すべて**選んでください。`,
  code: { file: 'KE/Utilities/Plugin/Thread/ThreadWorker.cpp', before: true, src: R`
			// タスクがある場合は実行
			if (hasTask_) {
				// タスクを実行
				if (currentTask_) {
					currentTask_();
				}
				hasTask_ = false;
			}` },
  choices: [
    `ワーカースレッドの関数の外へ例外が抜けるので、⟦std::terminate⟧ が呼ばれてプロセスが終了する`,
    `仮にワーカー側で例外を握りつぶすように直しても、⟦remaining.fetch_sub⟧ が実行されないので、⟦RunParallelAndWait⟧ は永遠に待ち続ける`,
    `⟦currentTask_()⟧ は ⟦mutex_⟧ をロックしたまま実行されるので、タスク実行中にそのワーカーへ ⟦AddTask⟧ しようとしたスレッドは、タスクが終わるまで止まる`,
    `例外はワーカースレッドから、⟦RunParallelAndWait⟧ を呼んだスレッドへ自動で投げ直される`,
    `⟦std::thread⟧ が例外を捕まえて、そのタスクだけを失敗扱いにする`,
  ],
  answer: [0, 1, 2],
  exp: `⟦std::thread⟧ で動かす関数から例外が抜けると、C++ の規則で ⟦std::terminate⟧ が呼ばれます。⟦std::async⟧ / ⟦std::future⟧ と違って、呼び出し元へ例外を届ける仕組みはありません。

修正前は、完了数を数えるラムダが ⟦taskForIndex(i)⟧ の**後に** ⟦fetch_sub⟧ していたので、例外が出ると減らす処理が飛ばされていました。また、ワーカーはロックを持ったままタスクを実行していました。

**修正内容**:
- ⟦RunParallelAndWait⟧ のラムダで ⟦try { taskForIndex(i); } catch (...)⟧ とし、最初の例外を ⟦std::exception_ptr⟧ に保存する。⟦fetch_sub⟧ は例外があっても必ず実行する
- 全タスクが終わったら、保存した例外を ⟦std::rethrow_exception⟧ で呼び出し元に投げ直す
- ワーカー側は、タスクを ⟦std::function⟧ ごと取り出すところまでをロックの中で行い、実行はロックの外で行う。⟦RunParallelAndWait⟧ 以外から積まれたタスクの例外もワーカーで受け止めてログに出す（プロセスは終了しない）

残っている注意点: ⟦PriorityTaskDispatcher⟧ にはロックが無いので、⟦RunParallelAndWait⟧ を**ワーカースレッドの中から**呼ぶとデータ競合になります。さらに全ワーカーが待ちに入ると、入れ子のタスクを受け取るワーカーがいなくなります。これは直さず、「メインスレッドから呼ぶこと」と関数の説明コメントに明記しました。`,
  expCode: [
    { file: 'KE/Utilities/Plugin/Plugins.h', line: 33, after: true, src: R`
		for (size_t i = 0; i < count; ++i) {
			addAsyncTask([&taskForIndex, &remaining, &exceptionMutex, &firstException, i]() {
				// 例外が出ても完了数は必ず減らす（減らさないと呼び出し元が永遠に待ち続ける）
				try {
					taskForIndex(i);
				} catch (...) {
					std::lock_guard<std::mutex> lock(exceptionMutex);
					if (!firstException) firstException = std::current_exception();
				}
				remaining.fetch_sub(1, std::memory_order_acq_rel);
				}, priority);
		}
...
		if (firstException) {
			std::rethrow_exception(firstException);
		}` },
    { file: 'KE/Utilities/Plugin/Thread/ThreadWorker.cpp', line: 29, after: true, src: R`
				// タスクはロックの外で実行するため、ここで取り出しておく
				// （実行中にロックを持ち続けると、AddTask等を呼んだスレッドがタスク完了まで止まってしまう）
				task = std::move(currentTask_);
				currentTask_ = nullptr;
			}

			if (task) {
				// タスクから例外が抜けるとstd::threadの規則でstd::terminateが呼ばれプロセスごと終了するため、
				// ワーカー側で受け止めてログに残す（RunParallelAndWaitは自前で例外を呼び出し元へ再送出する）
				try {
					task();
				} catch (const std::exception &exception) {` },
  ],
  refs: [
    ['KE/Utilities/Plugin/Plugins.h', 26, '⟦RunParallelAndWait⟧'],
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 35, 'タスクの実行（ロックの外、try/catch あり）'],
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', 12, 'ロックの無い ⟦AddTask⟧'],
  ],
},
{
  id: 'review-09', cat: 'review', lv: 3, type: 'single',
  q: `修正前の ⟦ThreadWorker⟧ のデストラクタは、⟦isRunning_⟧（⟦std::atomic<bool>⟧）を **ロックを取らずに** false にしてから ⟦notify_all⟧ していました。まれに起こりうる問題はどれですか。`,
  code: { file: 'KE/Utilities/Plugin/Thread/ThreadWorker.cpp', before: true, src: R`
			std::unique_lock<std::mutex> lock(mutex_);
			// タスクがあるか、作業者が走っていなければ待機(waitがtrueだったら通過)
			condition_.wait(lock, [this]() { return hasTask_.load() || !isRunning_;});
...
Plugin::ThreadWorker::~ThreadWorker() {
	// スレッドを停止
	isRunning_ = false;
	condition_.notify_all(); // 待機中のスレッドを起こす` },
  choices: [
    `ワーカーが「条件を調べて false だった」直後で、まだ眠りに入る前にデストラクタが割り込むと、⟦notify_all⟧ が誰にも届かずに失われる。ワーカーはその後眠り続け、⟦join⟧ が永遠に終わらない（終了時にフリーズする）`,
    `⟦isRunning_⟧ が atomic なので、ロックが無くても問題は起こらない`,
    `⟦notify_all⟧ でワーカーが2回起きて、同じタスクを2回実行する`,
    `デストラクタの ⟦join⟧ より先にワーカーが終わるので、⟦join⟧ が例外を投げる`,
  ],
  answer: [0],
  exp: `「**通知の取りこぼし（lost wakeup）**」と呼ばれる有名な問題です。述語付きの ⟦wait⟧ は、中で次のように動きます。

⟦while (!pred()) { /* ここで割り込まれると危ない */ wait(lock); }⟧

1. ワーカー: ロックを持ったまま述語を調べる → ⟦hasTask_⟧ も false、⟦isRunning_⟧ も true なので「待つ」
2. メイン: ⟦isRunning_ = false⟧ にする（**ロックを取らないので、ワーカーがロックを持っていても進める**）→ ⟦notify_all⟧（まだ誰も待っていないので空振り）
3. ワーカー: ⟦wait⟧ に入って眠る → もう誰も起こさない

atomic なのは「値の読み書きが壊れない」ことだけで、「述語を調べてから眠るまで」の間に変更が割り込まないことは保証しません。それを保証するのが、**同じミューテックスを持って書き換える**ことです。

**修正内容**: 停止フラグを ⟦mutex_⟧ を持った状態で書き換え、ロックを手放してから ⟦notify_all⟧ するようにしました。こうすると、メインはワーカーが眠りに入って（ロックを手放して）からでないと書き換えられないので、通知が必ず届きます。⟦AddTask⟧ の方はもともとロックの中で ⟦hasTask_⟧ を書き換えていたので、正しく書けていました。`,
  expCode: { file: 'KE/Utilities/Plugin/Thread/ThreadWorker.cpp', line: 59, after: true, src: R`
Plugin::ThreadWorker::~ThreadWorker() {
	// スレッドを停止
	{
		// 停止フラグは必ず mutex_ を持った状態で書き換える。ロック無しで書き換えると、ワーカーが
		// 「条件を調べて false だった」直後・眠りに入る前に割り込んだ場合に notify_all が誰にも届かず
		// （通知の取りこぼし）、ワーカーが眠り続けて join が終わらなくなる
		std::lock_guard<std::mutex> lock(mutex_);
		isRunning_ = false;
	}
	condition_.notify_all(); // 待機中のスレッドを起こす` },
  refs: [
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 22, '述語付きの ⟦wait⟧'],
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 59, 'デストラクタ（修正後）'],
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 74, '⟦AddTask⟧（ロック内で書き換えている）'],
  ],
},
{
  id: 'review-10', cat: 'review', lv: 3, type: 'multi',
  q: `修正前の、UUID を作る ⟦UUID128::InitUUID⟧ は、乱数の生成器を関数内の ⟦static⟧ 変数として持っていました。正しいものを**すべて**選んでください。`,
  code: { file: 'KE/Utilities/UUID128.h', before: true, src: R`
    void InitUUID() {
        static std::random_device rd;
        static std::mt19937_64 gen(rd());
        static std::uniform_int_distribution<int> dis(0, 15);
        static std::uniform_int_distribution<int> dis2(8, 11);` },
  choices: [
    `複数のスレッドから同時に呼ぶと、共有している ⟦gen⟧ の内部状態を同時に書き換えるデータ競合（未定義動作）になる。今はモデルの並列読み込みでも UUID の生成はメインスレッド側で行っているので、表に出ていない`,
    `関数内 ⟦static⟧ 変数の**初期化**そのものは、C++11 以降スレッドセーフに一度だけ行われる`,
    `⟦mt19937_64⟧ の種が ⟦rd()⟧ 1回分（32ビット）しかないので、起動ごとに作られる乱数列は最大でも 2^32 通りしかない`,
    `⟦std::random_device⟧ を使っているので、⟦gen⟧ が出す値も暗号的に安全な乱数になる`,
    `UUID を作るたびに ⟦random_device⟧ から種を取り直している`,
  ],
  answer: [0, 1, 2],
  exp: `- 初期化はスレッドセーフでも、その後の ⟦dis(gen)⟧ は ⟦gen⟧ の状態を書き換える操作なので、同時に呼ぶと競合します。同じ UUID が2つできたり、状態が壊れたりします。⟦ModelManager⟧ は解析（⟦ParseModelFile⟧）だけを並列にしていて、プレハブ生成（UUID を作る処理）はその後メインスレッドで行っています
- 種は最初の1回だけです。⟦rd()⟧ は ⟦unsigned int⟧（32ビット）を返すので、⟦mt19937_64⟧ の内部状態（約 2 万ビット）に比べて初期状態の種類がとても少なくなります。起動回数を N とすると、どこかで同じ種を引く確率はおよそ ⟦N² / 2^33⟧（N = 1 万回でおよそ 1%）。同じ種を引いた2つのセッションは**まったく同じ UUID の列**を作るので、別々に作ったシーンやプレハブを混ぜたときに ID が衝突しえます
- メルセンヌ・ツイスタは出力から内部状態を推測できるので、暗号用途には使えません

**修正内容**: 生成器を ⟦GetGenerator()⟧ の中の ⟦thread_local⟧ 変数にして（スレッドごとに1つ）、⟦std::seed_seq⟧ に ⟦rd()⟧ を8回分（256ビット）入れて初期化するようにしました。分布オブジェクトは軽いので、呼び出しごとのローカル変数にしています。UUID の文字列の形式（バージョン4・バリアント）は変えていません。

さらに進めるなら、Windows の ⟦CoCreateGuid⟧（OS の UUID 生成）を使う方法や、1桁ずつ ⟦dis(gen)⟧ を32回呼ぶ代わりに64ビット乱数2つからバージョンとバリアントのビットを書き換えて作る方法（速い）があります。`,
  expCode: { file: 'KE/Utilities/UUID128.h', line: 23, after: true, src: R`
    static std::mt19937_64 &GetGenerator() {
        thread_local std::mt19937_64 gen = [] {
            std::random_device rd;
            std::seed_seq seq{ rd(), rd(), rd(), rd(), rd(), rd(), rd(), rd() };
            return std::mt19937_64(seq);
        }();
        return gen;
    }

    void InitUUID() {
        std::mt19937_64 &gen = GetGenerator();
        std::uniform_int_distribution<int> dis(0, 15);
        std::uniform_int_distribution<int> dis2(8, 11);` },
  refs: [
    ['KE/Utilities/UUID128.h', 23, '⟦GetGenerator⟧（thread_local）'],
    ['KE/Utilities/UUID128.h', 32, '⟦InitUUID⟧'],
    ['KE/Assets/ModelManager.cpp', 222, '並列にしているのは解析だけ'],
  ],
},
{
  id: 'review-11', cat: 'review', lv: 1, type: 'multi',
  q: `次のうち、修正前のコードで**コメントと実際のコードが食い違っていた**ものをすべて選んでください。`,
  choices: [
    `⟦BlueNoiseGenerator.h⟧ の「コンピュートシェーダーには groupshared/GroupMemoryBarrier を使う前例が無く」— 実際はライトカリングの ⟦LightCullingCS.hlsl⟧ が groupshared と ⟦GroupMemoryBarrierWithGroupSync⟧ を使っている`,
    `⟦PipelineCreator.cpp⟧ の「gSamplers[6]（静的サンプラー）を検出していた場合のみ…samplers に積まれている」— 同じファイルの前の方では「gSamplers[6] は静的サンプラーでは実現できないので、動的なディスクリプタテーブルとして扱う」としていて、静的サンプラーとして積む処理は無い`,
    `⟦HeapSRV.h⟧ のクラス説明「レンダーターゲットビュー用デスクリプタヒープクラス」— 実際は ⟦D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV⟧ で作る CBV/SRV/UAV 用`,
    `⟦Collider.cpp⟧ の「hitMap の emplace（先勝ち）によって通常判定・より早い時刻のヒットが優先される」— ⟦emplace⟧ は同じキーがあると挿入しないので、先に追加した通常判定のイベントが残り、その後 CCD の途中位置を時刻の早い順に追加している`,
  ],
  answer: [0, 1, 2],
  exp: `どれも、後から実装を変えたときにコメントだけが取り残されたものでした。

- ブルーノイズ生成を書いた時点では本当に前例が無かったのかもしれませんが、ライトカリングで共有メモリを使うようになっていました。「FFT を共有メモリで書く」選択肢を検討し直すきっかけにもなります
- 静的サンプラーのコメントは、D3D12 の検証エラーを受けて動的テーブルに変えた後も残っていました。⟦samplers⟧ は、この経路では常に空です
- ⟦HeapSRV.h⟧ は ⟦HeapRTV.h⟧ をコピーして作ったときの説明が残ったと考えられます

最後の ⟦Collider.cpp⟧ のコメントは正しく、⟦emplace⟧ の「すでにあれば何もしない」性質をうまく使っていました（⟦operator[]⟧ や ⟦insert_or_assign⟧ だと後勝ちになります）。

古いコメントは、読む人に間違った前提を与えるので、コードが無いより害になることがあります。実装を変えたら、近くのコメントも一緒に見直すのが基本です。

**修正内容**: 食い違っていた3つは、今のコードに合わせてコメントを直しました。⟦Collider.cpp⟧ は、コールバックの順番を決まったものにするためにハッシュ表をやめた（同じカテゴリの別の問題を参照）ので、コメントも新しい方式（並べ替えて先勝ち）の説明に書き換えています。`,
  refs: [
    ['KE/Graphics/BlueNoiseGenerator.h', 21, 'コメント（修正後）'],
    ['SH/LightCulling/LightCullingCS.hlsl', 90, 'groupshared を使っている箇所'],
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 173, '静的サンプラーでは実現できない、という注記'],
    ['KE/Graphics/Pipeline/System/PipelineCreator.cpp', 242, 'コメント（修正後）'],
    ['KE/Core/DirectX/DescriptorHeaps/HeapSRV.h', 7, 'クラスの説明（修正後）'],
    ['KE/Objects/Collision/Collider.cpp', 1854, 'CCD のコメント（新しい方式に合わせて更新）'],
  ],
},
{
  id: 'review-12', cat: 'review', lv: 2, type: 'single',
  q: `修正前のコードで、3D のコライダーがそのフレームに起きた衝突のコールバック（Enter / Stay）を呼ぶ順番について、正しいものはどれですか。`,
  code: { file: 'KE/Objects/Collision/Collider.cpp', before: true, src: R`
    std::unordered_map<std::uint64_t, std::pair<HitInfo3D, HitInfo3D>> hitMap;
    hitMap.reserve(frameEvents3D_.size());
    for (const auto &event : frameEvents3D_) {
        const std::uint64_t key = MakePairKey(event.a, event.b);
        hitMap.emplace(key, std::make_pair(event.hitInfoA, event.hitInfoB));
    }

    for (const auto &[key, hitInfo] : hitMap) {
        const ColliderID a = static_cast<ColliderID>(key >> 32);
        const ColliderID b = static_cast<ColliderID>(key & 0xffffffffu);
        const bool wasHit = std::binary_search(prevPairs3D_.begin(), prevPairs3D_.end(), key);
        Dispatch3D(a, b, hitInfo.first, hitInfo.second, wasHit);
    }` },
  choices: [
    `ペアのキー順でも検出した順でもなく、ハッシュ表の中での配置（バケット数とハッシュ値）で決まる。関係の無いペアが1組増えてバケット数が変わるだけで、ほかのペアのコールバックの順番も入れ替わりうる`,
    `コライダー ID の小さいペアから順に呼ばれる`,
    `物理エンジンが衝突を検出した順（⟦frameEvents3D_⟧ の順）に呼ばれる`,
    `同じシーン・同じ操作でも、実行するたびに毎回ランダムに変わる`,
  ],
  answer: [0],
  exp: `⟦std::unordered_map⟧ を走査する順番は規格で決められていません。MSVC の実装では、同じ入力なら同じ順番になりますが、その順番はキーの大小とは関係がありません。

これが問題になるのは、コールバック同士が影響し合う場合です。

- 1つのアイテムに2人のプレイヤーが同じフレームで触れたとき、どちらが取るかがシーンの別の場所の状況で変わる
- ダメージと回復が同じフレームに入ったとき、死亡判定の結果が変わる

退出（Exit）の方は、ソート済みの ⟦prevPairs3D_⟧ を順に見ているので、もともとキー順で呼ばれていました。

**修正内容**: ハッシュ表をやめて、⟦frameEvents3D_⟧ を ⟦(ペアキー, 追加順)⟧ で並べ替え、キーが同じものは先頭だけを通知する（先勝ちを保つ）ようにしました。これで Enter / Stay は毎回キー順（コライダー ID の小さいペアから）に呼ばれ、ハッシュ表の確保も要らなくなりました。追加順を第2キーにしているので、安定でない ⟦std::sort⟧ でも先勝ちの結果は変わりません。`,
  expCode: { file: 'KE/Objects/Collision/Collider.cpp', line: 1904, after: true, src: R`
    std::sort(orderedEvents.begin(), orderedEvents.end(), [](const OrderedEvent3D &l, const OrderedEvent3D &r) {
        return l.key != r.key ? l.key < r.key : l.order < r.order;
    });

    for (std::size_t i = 0; i < orderedEvents.size(); ++i) {
        const auto &event = orderedEvents[i];
        if (i > 0 && orderedEvents[i - 1].key == event.key) continue; // 同じペアは先勝ち
        const ColliderID a = static_cast<ColliderID>(event.key >> 32);
        const ColliderID b = static_cast<ColliderID>(event.key & 0xffffffffu);
        const bool wasHit = std::binary_search(prevPairs3D_.begin(), prevPairs3D_.end(), event.key);
        Dispatch3D(a, b, event.hitInfoA, event.hitInfoB, wasHit);
    }` },
  refs: [
    ['KE/Objects/Collision/Collider.cpp', 1888, '順番を決める理由のコメント'],
    ['KE/Objects/Collision/Collider.cpp', 1892, '⟦OrderedEvent3D⟧（キー・追加順・ヒット情報）'],
    ['KE/Objects/Collision/Collider.cpp', 1908, 'キー順に Enter / Stay を呼ぶ'],
    ['KE/Objects/Collision/Collider.cpp', 1917, 'Exit はソート済みの順'],
  ],
},
{
  id: 'review-13', cat: 'review', lv: 2, type: 'open',
  q: `修正前は、スクリプトの属性（⟦[SerializeField, Range(1, 10)]⟧ など）を分解する ⟦ParseMetadataString⟧（⟦ScriptComponent.cpp⟧）と、エディターツールの属性（⟦[EditorWindow("..."), MenuItem("...", "...")]⟧）を分解する ⟦ParseToolMetadataString⟧（⟦EditorToolManager.cpp⟧）が、ほぼ同じ処理を別々に書いていました。このままだと何が困るか、どう直すとよいかを説明してください。`,
  code: { file: 'KE/Scene/Components/Script/EditorToolManager.cpp', before: true, src: R`
/// @brief 1つのメタデータブロック文字列を属性トークンへ分解する
/// @details ` + '`[EditorWindow("..."), MenuItem("...", "...")]`' + R` のように1ブロックへ複数属性を書けるため、
///          括弧・引用符の外にあるカンマでのみ分割する（ScriptComponentの属性解析と同じ規則）
void ParseToolMetadataString(const std::string &metadata, std::vector<ToolAttributeToken> &out) {
    std::vector<std::string> parts;
    std::string current;
    int parenDepth = 0;
    bool inQuote = false;
    char quoteChar = '"';` },
  model: `**困ること**
- 片方だけ直すと、規則がずれる。コメントに「ScriptComponentの属性解析と同じ規則」と書いてあっても、それを保証する仕組みが無い
- 例えば今はどちらも、引用符の中の ⟦\\"⟧（エスケープした引用符）を考慮していない。これを直すとき、2か所を同じように直す必要がある
- テストも2つ分必要になる

**直し方**
- 「括弧・引用符の外のカンマで分割し、⟦名前(引数, ...)⟧ をトークンにする」部分を、共通のユーティリティ（例: ⟦AttributeParser.h⟧ の ⟦ParseAttributeTokens⟧）に切り出す
- ⟦AttributeToken⟧ と ⟦ToolAttributeToken⟧ は同じ形なら1つの型にまとめる。用途ごとの意味づけ（⟦SerializeField⟧ か ⟦MenuItem⟧ か）は、呼び出し側で行う
- 共通化した関数に、入れ子の括弧・引用符・エスケープ・空白などのテストを用意する（1か所直せば両方の属性に効き、テストも1つで済む）

**ポイント**: コピーした時点では同じでも、片方だけにバグ修正や機能追加が入って少しずつずれていくのが、重複コードの一番の問題です。`,
  exp: `**実際の修正**: 共通部分をヘッダーだけのファイル ⟦Scene/Components/Script/ScriptAttributeParser.h⟧ に切り出し、⟦AttributeToken⟧ も1つの型にまとめました。⟦ScriptComponent.cpp⟧ と ⟦EditorToolManager.cpp⟧ はどちらもこれを使います（⟦ToolAttributeToken⟧ は互換のための別名として残しています）。解析の規則は以前と同じで、エスケープした引用符への対応はまだ入れていません。入れるときは、このファイルの1か所を直せば両方に効きます。`,
  expCode: [
    { file: 'KE/Scene/Components/Script/ScriptAttributeParser.h', line: 33, after: true, src: R`
/// @brief 1つのメタデータブロック文字列を属性トークンへ分解して out に追加する
/// @details 1つのブロックへ複数の属性をカンマ区切りで書けるため、括弧・引用符の外にあるカンマでのみ分割する。
///          スクリプトの属性（ScriptComponent）とエディターツールの属性（EditorToolManager）の両方で使う
///          共通の解析規則（以前は両方のファイルに同じ処理を別々に書いていた）
inline void ParseMetadataString(const std::string &metadata, std::vector<AttributeToken> &out) {` },
    { file: 'KE/Scene/Components/Script/EditorToolManager.cpp', line: 103, after: true, src: R`
// 属性メタデータの分解は、スクリプトの属性（ScriptComponent）と共通の処理を使う
using ToolAttributeToken = ScriptAttributeParser::AttributeToken;

std::vector<ToolAttributeToken> ParseToolAttributeTokens(const std::vector<std::string> &metadataList) {
    return ScriptAttributeParser::ParseAttributeTokens(metadataList);
}` },
  ],
  refs: [
    ['KE/Scene/Components/Script/ScriptAttributeParser.h', 37, '共通の ⟦ParseMetadataString⟧'],
    ['KE/Scene/Components/Script/ScriptAttributeParser.h', 96, '⟦ParseAttributeTokens⟧'],
    ['KE/Objects/Components/ScriptComponent.cpp', 76, 'スクリプト側（共通処理を使う）'],
    ['KE/Scene/Components/Script/EditorToolManager.cpp', 104, 'エディターツール側（共通処理を使う）'],
  ],
},
{
  id: 'review-14', cat: 'review', lv: 3, type: 'single',
  q: `【現在のコードに残っている問題】同じフォントを使う TextRenderer A と B があります。A は「HELLO」を表示していて、描画用のデータ（文字ごとの位置と UV）は作成済みです。その後、B が初めて使う漢字を大量に表示し、フォントアトラスが ⟦GrowAtlas⟧ で 512 から 1024 に広がりました。A のテキストは変えていません。A の表示はどうなりますか。`,
  code: { file: 'KE/Assets/FontManager.cpp', line: 314, src: R`
⊘/// @brief アトラスを2倍に拡張する（既存のベイク結果は全て破棄し、次回アクセス時に再ベイクさせる）
void GrowAtlas(FontEntry &font) {
    font.atlasSize *= 2;
    font.atlasPixels.assign(static_cast<size_t>(font.atlasSize) * font.atlasSize, 0);
    font.packCursorX = 0;
    font.packCursorY = 0;
    font.packRowHeight = 0;
    font.glyphs.clear();
    font.hasSolidGlyph = false;
}` },
  choices: [
    `A は古いアトラス用の UV を持ったまま描き続ける。新しいアトラスには A の文字が焼かれておらず（全部捨てられた）、同じ UV の位置には何も無いか別の文字があるので、A の文字が消えたり、別の文字の一部が表示されたりする。A のテキストが変わるまで直らない`,
    `UV は 0〜1 に正規化されているので、アトラスが 2 倍になっても同じ文字を指し、A の表示は変わらない`,
    `⟦GrowAtlas⟧ が、同じフォントを使うすべての TextRenderer に作り直しを通知するので、次のフレームで A も正しく表示される`,
    `アトラスを広げるときに古い内容を左上へコピーしているので、A の文字は左上の 512×512 の中に残っていて、正しく表示される`,
  ],
  answer: [0],
  exp: `TextRenderer は、文字ごとの描画データ（⟦localInstances_⟧）を作るときに、その時点の ⟦GlyphInfo⟧ の UV をコピーして持ちます。作り直すのは ⟦instancesDirty_⟧ が立ったとき（テキストや揃え方を変えたとき）だけです。

一方 ⟦GrowAtlas⟧ は、ピクセルを全部 0 にして、焼いた文字の情報（⟦glyphs⟧）も捨てます。つまり:

- UV は「512 のアトラス上のどこか」を 0〜1 で表した値なので、1024 のアトラスでは別の場所を指す
- しかも新しいアトラスには、A の文字はまだ焼かれていない（次に誰かが要求したときに焼き直す）

A は自分のテキストが変わらない限り作り直さないので、**文字が消えたり、別の文字の切れ端が出たりしたまま**になります。同じ TextRenderer の中では、1回目のループで全文字を焼いてから2回目のループで UV を読み直すので問題になりませんが、**別の** TextRenderer には誰も知らせません。

**直し方の例**
- フォントごとに「アトラスの世代番号」を持ち、⟦GrowAtlas⟧ で1つ進める。TextRenderer は描画前に、自分が作ったときの世代と比べ、違えば ⟦MarkInstancesDirty()⟧ して作り直す
- または、アトラスを広げるときに既存のピクセルを新しいアトラスの左上へコピーし、既存の ⟦GlyphInfo⟧ の UV を 1/2 に直す（文字を捨てない）`,
  expCode: [
    { file: 'KE/Objects/Components/Render/TextRenderer.h', line: 740, src: R`
        instance.u0 = glyph.u0; instance.v0 = glyph.v0; instance.u1 = glyph.u1; instance.v1 = glyph.v1;` },
    { file: 'KE/Objects/Components/Render/TextRenderer.h', line: 794, src: R`
        if (!instancesDirty_) return;
        instancesDirty_ = false;` },
  ],
  refs: [
    ['KE/Assets/FontManager.cpp', 315, '⟦GrowAtlas⟧'],
    ['KE/Assets/FontManager.cpp', 582, '入らなければアトラスを広げる'],
    ['KE/Objects/Components/Render/TextRenderer.h', 740, 'UV を描画データへコピー'],
    ['KE/Objects/Components/Render/TextRenderer.h', 794, '作り直すのは dirty のときだけ'],
  ],
},
{
  id: 'review-15', cat: 'review', lv: 3, type: 'single',
  q: `【現在のコードに残っている問題】スキニングで、法線をボーン行列の左上 3×3 でそのまま変換しています。ボーンに x 方向だけ 2 倍の拡大（非一様スケール）がかかっているとき、法線 (1, 1, 0)/√2 の面（傾き 45° の斜面）の変換後の法線はどうなりますか。`,
  code: { file: 'SH/Skinning/SkinningCS.hlsl', line: 89, src: R`
        float4x4 boneMatrix = gBoneMatrices[boneIndices[i]];
        skinnedPosition += mul(float4(blendedPosition, 1.0f), boneMatrix).xyz * weight;
        skinnedNormal += mul(blendedNormal, (float3x3) boneMatrix) * weight;
        // タンジェントはBlendShapeの差分を持たないため、バインドポーズのタンジェントをそのまま回転する
        skinnedTangent += mul(src.tangent, (float3x3) boneMatrix) * weight;` },
  choices: [
    `このコードでは (2, 1, 0) 方向になるが、正しい法線は (1, 2, 0) 方向。面は x 方向に引き伸ばされて緩やかになるのに、法線は逆に x 側へ倒れてしまう`,
    `このコードでも正しい (1, 2, 0) 方向になる。最後に正規化しているので、スケールの影響は消える`,
    `このコードでも正しい (1, 1, 0) 方向のまま。法線は向きだけなので、スケールでは変わらない`,
    `このコードでは長さが 2 倍の (2, 2, 0) になるだけで、正規化すれば正しい`,
  ],
  answer: [0],
  exp: `斜面 y = −x（法線 (1, 1)）を x 方向に 2 倍すると、点 (x, −x) は (2x, −x) に移り、y = −X/2 という**緩やかな**斜面になります。その法線は (1, 2) 方向（より上向き）です。

- **このコード**: 法線にも同じ行列を掛けるので (1, 1) → (2, 1)。正規化しても方向は (2, 1) で、**x 側に倒れる**（間違い）
- **正しい方法**: 法線には「逆行列の転置」を掛ける。x を 2 倍する行列の逆転置は x を 1/2 倍するので、(1, 1) → (0.5, 1) ∝ **(1, 2)**

回転と一様なスケールだけなら、3×3 をそのまま掛けて正規化しても正しい向きになります。そのため、非一様スケールのボーン（伸び縮みする表現や、モデル側の設定ミス）があるときだけライティングがおかしくなる、気づきにくい問題です。タンジェントは面に沿うベクトルなので、そのまま掛けて正しく変換されます。

**直し方の例**
- ボーンごとに逆転置行列（または余因子行列）も CPU で計算して渡し、法線にはそれを掛ける
- 非一様スケールをボーンに使わない、と仕様で決めてインポート時に警告する`,
  refs: [
    ['SH/Skinning/SkinningCS.hlsl', 91, '法線の変換'],
    ['SH/Skinning/SkinningCS.hlsl', 101, '最後に正規化'],
  ],
},
{
  id: 'review-16', cat: 'review', lv: 2, type: 'single',
  q: `【現在のコードに残っている問題】ICOSphere の UV は、各頂点の向きから計算しています。地球の地図のようなテクスチャを貼ったとき、どのような問題が起きますか。`,
  code: { file: 'KE/Assets/PrimitiveMeshGenerator.cpp', line: 442, src: R`
    verts.reserve(mesh.positions.size());
    for (const auto &normal : mesh.positions) {
        const float u = std::atan2(normal.z, normal.x) / (2.0f * pi) + 0.5f;
        const float v = std::acos(std::clamp(normal.y, -1.0f, 1.0f)) / pi;
        verts.push_back(MakeVertex(normal * radius, normal, u, v));
    }` },
  choices: [
    `−X 側の経線（⟦atan2⟧ が +π から −π へ飛ぶ所）をまたぐ三角形は、頂点の U が 0.9 付近と 0.1 付近になる。その間で U が逆向きに補間され、テクスチャ1枚分がその細い帯に押し縮められて、縦に継ぎ目の模様が出る`,
    `⟦acos⟧ の結果が 0〜π なので、南半球にはテクスチャが貼られない`,
    `⟦atan2⟧ は −π/2〜π/2 しか返さないので、球の半分にしかテクスチャが貼られない`,
    `頂点を共有しているので UV も共有され、問題は起きない`,
  ],
  answer: [0],
  exp: `⟦atan2(z, x)⟧ は −π〜π を返し、−X 方向（x < 0、z ≈ 0）で +π から −π へ不連続に飛びます。U にすると 1.0 から 0.0 へ飛ぶ所です。

例えば、正二十面体の頂点 (−t, 0, 1) は U ≈ 0.91、(−t, 0, −1) は U ≈ 0.09、(−1, t, 0) は U = 1.0 になります。この3点でできる三角形では、U が 0.09〜1.0 の範囲で補間されるので、**テクスチャのほぼ全幅**がこの小さな三角形に逆向きに詰め込まれ、継ぎ目に沿って縞模様が出ます。

UVSphere（asset-01）は経度 0° と 360° の列を別の頂点にして、U = 0 と U = 1 を持たせているので、この問題がありません。

**直し方の例**
- 三角形ごとに U の差が 0.5 を超えるかを調べ、小さい側の頂点を複製して U に 1 を足す（継ぎ目の頂点を分ける）
- 極の付近も、頂点を三角形ごとに複製して U を三角形の中心の経度に合わせると、ねじれが減る`,
  refs: [
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 444, '頂点ごとに U を計算'],
    ['KE/Assets/PrimitiveMeshGenerator.cpp', 357, '比較: UVSphere は列ごとに U を持つ'],
  ],
},
{
  id: 'review-17', cat: 'review', lv: 2, type: 'single',
  q: `【現在のコードに残っている問題】ブルームの抽出で使う輝度の係数です。純粋な緑 (0, 1.5, 0) のピクセルについて、正しい説明はどれですか（しきい値 1.0、ソフトニー 0.5）。`,
  code: { file: 'SH/PostEffect/BloomPrefilterPS.hlsl', line: 7, src: R`
static const float3 kLuma = float3(0.299f, 0.587f, 0.114f);

float3 Prefilter(float3 c) {
    float l = dot(kLuma, c);` },
  choices: [
    `ブルームでの輝度は 0.88（Rec.601 の係数）で、しきい値に届かず弱めにしか光らない。FXAA や ColorAdjust が使う Rec.709 の係数なら 1.07 で、同じ色でも「明るいかどうか」の判定がエフェクトごとに食い違う`,
    `どのエフェクトも同じ係数なので、輝度は 1.07 でしきい値を超え、フルに光る`,
    `輝度は RGB の最大値の 1.5 なので、しきい値を超えてフルに光る`,
    `輝度は RGB の平均の 0.5 なので、まったく光らない`,
  ],
  answer: [0],
  exp: `- **Rec.601**（ブルーム・Dither・DotMatrix）: 0.587 × 1.5 = **0.88** → ソフトニーの範囲（0.5〜1.0）なので ⟦((0.88 − 0.5) / 0.5)²⟧ ≈ 0.58 倍しか通らない
- **Rec.709**（FXAA・ColorAdjust）: 0.7152 × 1.5 = **1.07** → しきい値を超えて全部通る

Rec.601 は昔の SD テレビの規格の係数で、ガンマ補正後の値に使うものです。sRGB の色域で、ポストエフェクトのような線形な値の明るさを求めるなら **Rec.709**（sRGB と同じ原色）の係数が合っています。違いは特に緑と青で大きく、青 (0, 0, 1) は 601 で 0.114、709 で 0.072 です。

1つのエンジンの中で「明るさ」の定義がばらばらだと、「FXAA ではエッジとして扱うのに、ブルームでは光らない」のような説明しにくい差が出ます。

**直し方の例**: 共通のヘッダー（例: ⟦Common/Color.hlsli⟧）に ⟦Luminance(float3)⟧ を1つ用意し、すべてのポストエフェクトからそれを呼ぶ。`,
  expCode: { file: 'SH/PostEffect/FXAAPS.hlsl', line: 18, src: R`
// Luma計算（Rec.709）
float Luma(float3 rgb) {
    return dot(rgb, float3(0.2126, 0.7152, 0.0722));
}` },
  refs: [
    ['SH/PostEffect/BloomPrefilterPS.hlsl', 7, 'ブルーム（Rec.601）'],
    ['SH/PostEffect/DitherPS.hlsl', 15, 'Dither（Rec.601）'],
    ['SH/PostEffect/DotMatrixPS.hlsl', 18, 'DotMatrix（Rec.601）'],
    ['SH/PostEffect/FXAAPS.hlsl', 20, 'FXAA（Rec.709）'],
    ['SH/PostEffect/ColorAdjustPS.hlsl', 20, 'ColorAdjust（Rec.709）'],
  ],
},
{
  id: 'review-18', cat: 'review', lv: 2, type: 'single',
  q: `【現在のコードに残っている問題】Shake コンポーネントで、ある軸を無効にすると、その軸のずれ（⟦currentValue⟧）を 0 へ戻します。ずれが 1.0 の状態で無効にしてから 0.1 秒後のずれは、60 fps と 120 fps でそれぞれいくつになりますか。`,
  code: { file: 'KE/Objects/Components/Shake.cpp', line: 105, src: R`
float Shake::UpdateAxisRuntime(AxisRuntime &state, bool enabled, float amplitude, float speed, EaseType easeType, float dt) {
    if (!enabled || amplitude == 0.0f || speed <= 0.0f) {
        // 無効化された軸は、目標値追従をリセットしつつ現在値を滑らかに0へ戻す
        state.previousValue = 0.0f;
        state.targetValue = 0.0f;
        state.timer = 0.0f;
        state.currentValue = Lerp(state.currentValue, 0.0f, 0.2f);
        if (std::abs(state.currentValue) < 0.0001f) state.currentValue = 0.0f;
        return state.currentValue;
    }

    const float stepDuration = 1.0f / speed;
    state.timer += dt;` },
  choices: [
    `60 fps で約 0.26、120 fps で約 0.07。毎フレーム 20% ずつ近づけるので、フレームレートが高いほど速く戻る`,
    `どちらも約 0.26。⟦dt⟧ で補正されているので、フレームレートに関係なく同じ`,
    `どちらも 0。無効にした瞬間に 0 へ戻る`,
    `60 fps で約 0.07、120 fps で約 0.26。フレームレートが高いほどゆっくり戻る`,
  ],
  answer: [0],
  exp: `⟦Lerp(x, 0, 0.2)⟧ は「毎フレーム、残りの 20% を詰める」＝ 1フレームで 0.8 倍です。⟦dt⟧ を使っていないので、0.1 秒で何フレーム進むかで結果が変わります。

- 60 fps: 6 フレーム → 0.8⁶ ≈ **0.26**
- 120 fps: 12 フレーム → 0.8¹² ≈ **0.07**

同じ関数の有効な側（揺れの計算）は ⟦state.timer += dt⟧ と時間で進めているのに、無効にした後の戻りだけがフレーム単位になっています。高リフレッシュレートのモニターや、処理落ちしたときに、揺れの収まり方が変わってしまいます。

**直し方の例**: 「1/60 秒あたり 0.8 倍」を時間に直して、⟦Lerp(x, 0, 1 − pow(0.8, dt × 60))⟧ とする。または減衰の速さ k を決めて ⟦x × exp(−k × dt)⟧ とする。どちらもフレームレートに関係なく、同じ時間で同じだけ戻ります。`,
  refs: [
    ['KE/Objects/Components/Shake.cpp', 111, 'フレーム単位の減衰'],
    ['KE/Objects/Components/Shake.cpp', 117, '有効な側は ⟦dt⟧ で進める'],
  ],
},
{
  id: 'review-19', cat: 'review', lv: 3, type: 'single',
  q: `【現在のコードに残っている問題】モーションブラーのサンプル数 ⟦gSamples⟧ は、インスペクターで 2〜32 に設定できます。**3** に設定したとき、ブラーの結果はどうなりますか（速度は十分に大きいものとします）。`,
  code: { file: 'SH/PostEffect/MotionBlurPS.hlsl', line: 23, src: R`
    uint samples = max(gSamples, 1u);
    if (blurPixels <= 0.1 || samples <= 1u) {
        return float4(cur, sourceColor.a);
    }

    float2 dir = (speedPixels > 1e-6) ? (velPixels / speedPixels) : float2(0.0, 0.0);
    float2 deltaUv = dir * (blurPixels * gInvResolution);

    float3 accum = 0.0;
    float wsum = 0.0;

    for (uint i = 0; i < samples; ++i) {
        float t = (samples == 1u) ? 0.0 : (float(i) / float(samples - 1u));
        float o = t * 2.0 - 1.0;
        float2 suv = uv + deltaUv * o;
        float3 s = gSceneTexture.Sample(gSampler, suv).rgb;

        float w = 1.0 - abs(o);
        accum += s * w;
        wsum += w;
    }

    float3 outColor = (wsum > 0.0) ? (accum / wsum) : cur;` },
  choices: [
    `まったくぼけない。3つのサンプルの位置は o = −1, 0, +1 で、重みは 0, 1, 0 になり、中央（元のピクセル）だけが使われる`,
    `3つのサンプルを均等に混ぜた、弱めのブラーになる`,
    `両端の2つだけが使われ、二重にずれた像になる`,
    `重みの合計が 0 になり、0 除算で画面が黒くなる`,
  ],
  answer: [0],
  exp: `サンプル位置 ⟦o⟧ は −1〜+1 を両端込みで等分し、重みは三角形（テント）の ⟦1 − |o|⟧ です。**両端のサンプルの重みは必ず 0** になります。

- 3 サンプル: o = −1, 0, +1 → 重み 0, 1, 0 → 中央だけ ＝ **元の色のまま**
- 2 サンプル: o = −1, +1 → 重み 0, 0 → ⟦wsum⟧ = 0 で ⟦cur⟧ を返す ＝ やはり**ぼけない**
- 既定の 8 サンプル: 両端の2つが無駄になり、実際に効くのは 6 サンプル

設定画面で選べる値のうち 2 と 3 は「ぼかしが効かない」設定になっていて、8 でも 1/4 のテクスチャ読み込みが結果に寄与しません。

**直し方の例**: 区間の中心に置く ⟦o = ((i + 0.5) / samples) × 2 − 1⟧ にすると、両端の重みも 0 になりません（3 サンプルなら o = −2/3, 0, +2/3、重み 1/3, 1, 1/3）。`,
  refs: [
    ['SH/PostEffect/MotionBlurPS.hlsl', 34, 'サンプルのループ'],
    ['KE/Objects/Components/PostProcessing/MotionBlurEffect.h', 33, '既定 8 サンプル'],
    ['KE/Objects/Components/PostProcessing/MotionBlurEffect.h', 79, '2〜32 に制限'],
  ],
},
{
  id: 'review-20', cat: 'review', lv: 2, type: 'single',
  q: `【現在のコードに残っている問題】AudioSource のピッチは、インスペクターで −24〜+24 半音に設定できます。+24 半音（周波数比 4.0）にしたとき、どうなりますか。`,
  code: { file: 'KE/Assets/AudioManager.cpp', line: 767, src: R`
    HRESULT hr = sXaudio2->CreateSourceVoice(&playEntry.voice, &it->second.wfex, XAUDIO2_VOICE_USEFILTER,
        XAUDIO2_DEFAULT_FREQ_RATIO, nullptr, &sendList, effectChainPtr);
...
    PlayEntry& p = *sPlays[idx];
    if (!p.voice) return false;
    const float ratio = SemitonesToFrequencyRatio(pitch);
    p.voice->SetFrequencyRatio(ratio);
    return true;` },
  choices: [
    `ボイスを作るときに周波数比の上限を ⟦XAUDIO2_DEFAULT_FREQ_RATIO⟧（2.0）にしているので、4.0 は許されない。+12 半音より高い音にはならないのに、⟦SetPitch⟧ は結果を確認せず true を返す`,
    `4倍の速さ・2オクターブ上の音で再生される`,
    `XAudio2 が自動でボイスを作り直し、上限を 4.0 に広げて再生する`,
    `ピッチ 24 は 24 倍の周波数比として扱われ、音が聞こえなくなる`,
  ],
  answer: [0],
  exp: `⟦CreateSourceVoice⟧ の4つ目の引数 ⟦MaxFrequencyRatio⟧ は「このボイスで ⟦SetFrequencyRatio⟧ に渡してよい最大値」です。ここに ⟦XAUDIO2_DEFAULT_FREQ_RATIO⟧（xaudio2.h で **2.0f**）を渡しているので、+12 半音（2.0）より上は範囲外です。

- インスペクターでは +24 まで設定できる（AudioSource）
- 実際には +12 を超える値は効かない（範囲外の指定）
- ⟦SetPitch⟧ は ⟦SetFrequencyRatio⟧ の戻り値（HRESULT）を見ずに true を返すので、呼んだ側は失敗に気づけない

**直し方の例**
- ⟦MaxFrequencyRatio⟧ に、許すピッチの上限に合わせた値（+24 半音なら 4.0）を渡す。上限を大きくすると XAudio2 が内部で確保するバッファが増えるので、必要な分だけにする
- ⟦SetFrequencyRatio⟧ の戻り値を確認し、失敗したら false を返す
- インスペクターの範囲と、実際に出せる範囲をそろえる`,
  refs: [
    ['KE/Assets/AudioManager.cpp', 768, '上限 ⟦XAUDIO2_DEFAULT_FREQ_RATIO⟧'],
    ['KE/Assets/AudioManager.cpp', 973, '⟦SetPitch⟧'],
    ['KE/Objects/Components/AudioSource.h', 322, 'インスペクターの範囲（−24〜+24）'],
  ],
},
]);
