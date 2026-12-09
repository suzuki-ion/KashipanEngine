// DirectX 12 基盤
QUIZ.add([
{
  id: 'dx12-01', cat: 'dx12', lv: 2, type: 'single',
  q: `⟦DirectXCommon::ExecuteCommandLists⟧ の流れを踏まえると、このエンジンの CPU と GPU の関係として正しいものはどれですか。`,
  code: { file: 'KE/Core/DirectXCommon.cpp', line: 304, src: R`
void DirectXCommon::ExecuteCommandLists() {
    for (auto &sc : sSwapChains) {
        if (sc && sc->IsCreated() && sc->IsDrawing()) sc->EndDraw(Passkey<DirectXCommon>{});
    }

    std::vector<ID3D12CommandList*> lists;
    lists.reserve(recordedCommandLists_.size());
    for (auto* cl : recordedCommandLists_) {
        if (cl) lists.push_back(cl);
    }

    if (!lists.empty()) {
        dx12CommandQueue_->ExecuteCommandLists({}, lists);
    }

    for (auto &sc : sSwapChains) {
        if (sc && sc->IsCreated() && !sc->IsDrawing()) sc->Present({});
    }

    if (!lists.empty()) {
        WaitForFence();
    }

    recordedCommandLists_.clear();
}` },
  choices: [
    `毎フレーム、全描画先のコマンドリストを1回の ⟦ExecuteCommandLists⟧ でまとめて送り、Present の後にフェンスで GPU の完了を待つ。CPU が次のフレームを記録している間、GPU は前のフレームの処理を続けない`,
    `最大3フレームまで GPU を先行させるため、フェンス値はバックバッファの枚数分だけ保持している`,
    `フェンスは使わず、Present の VSync 待ちだけで CPU と GPU を同期している`,
    `描画先（ウィンドウ・ScreenBuffer）ごとに ⟦ExecuteCommandLists⟧ とフェンス待ちを行っている`,
  ],
  answer: [0],
  exp: `記録済みのコマンドリスト（スワップチェーン・ScreenBuffer・ShadowMapBuffer・コンピュート・Renderer から登録されたもの）は1つの配列に集められ、**1回の ⟦ExecuteCommandLists⟧** で送られます。その後すべてのスワップチェーンを Present し、最後に ⟦WaitForFence()⟧（Signal → Wait）で **GPU の完了を待ってから**フレームを終えます。

- 長所: 定数バッファや動的バッファを「フレーム数ぶん」多重化しなくても、前フレームのデータを GPU が読んでいる途中に書き換える危険がない。リソースの寿命管理もシンプル
- 短所: CPU と GPU が交互に動くため、両方を並列に動かすフレームパイプライン方式よりスループットは下がる

DescriptorHandleInfo が GPU の完了を待たずにデスクリプタを返却できる（gpures-02）のも、この「毎フレーム完全同期」が前提になっています。`,
  refs: [
    ['KE/Core/DirectXCommon.cpp', 304, '⟦ExecuteCommandLists⟧'],
    ['KE/Core/DirectXCommon.cpp', 274, '⟦WaitForFence⟧ = Signal + Wait'],
  ],
},
{
  id: 'dx12-02', cat: 'dx12', lv: 2, type: 'single',
  q: `⟦DX12Fence::Wait⟧ が、待つ前に ⟦GetCompletedValue() < currentValue_⟧ を確認している理由として最も適切なものはどれですか。`,
  code: { file: 'KE/Core/DirectX/DX12Fence.cpp', line: 35, src: R`
void DX12Fence::Signal(Passkey<DirectXCommon>, ID3D12CommandQueue *commandQueue) {
    currentValue_++;
    HRESULT hr = commandQueue->Signal(fence_.Get(), currentValue_);
    if (FAILED(hr)) {
        Log(Translation("engine.directx.fence.signal.failed"), LogSeverity::Critical);
        throw std::runtime_error("Failed to signal DX12 fence.");
    }
}

bool DX12Fence::Wait(Passkey<DirectXCommon>) {
    if (fence_->GetCompletedValue() < currentValue_) {
        HRESULT hr = fence_->SetEventOnCompletion(currentValue_, fenceEvent_);
        if (FAILED(hr)) {
            Log(Translation("engine.directx.fence.wait.failed"), LogSeverity::Critical);
            throw std::runtime_error("Failed to set event on completion for DX12 fence.");
        }
        WaitForSingleObject(fenceEvent_, INFINITE);
    }
    return true;
}` },
  choices: [
    `GPU がすでにその値まで処理を終えていれば待つ必要がないので、イベントの設定と ⟦WaitForSingleObject⟧（スレッドの待機）を省くため`,
    `⟦GetCompletedValue⟧ を呼ばないと、フェンス値が GPU 側で増えないため`,
    `⟦SetEventOnCompletion⟧ を同じ値で2回呼ぶとエラーになるため`,
    `マルチ GPU 環境で、別のアダプタのフェンスと区別するため`,
  ],
  answer: [0],
  exp: `フェンスは「GPU がコマンドキュー上のその地点まで処理したら値を書き込む」仕組みです。

1. ⟦Signal⟧: CPU 側の期待値 ⟦currentValue_⟧ を1増やし、キューの末尾に「この値を書け」という命令を積む
2. ⟦Wait⟧: ⟦GetCompletedValue()⟧（GPU が書き込んだ最新値）が期待値に届いていなければ、⟦SetEventOnCompletion⟧ でイベントを登録し、⟦WaitForSingleObject⟧ で眠って待つ

GPU がすでに追いついていれば、カーネルオブジェクトを使った待機は無駄なので省略しています。値は単調に増えるだけなので、「⟦<⟧ で比べる」だけで完了を判定できます。`,
  refs: [
    ['KE/Core/DirectX/DX12Fence.cpp', 35, '⟦Signal⟧'],
    ['KE/Core/DirectX/DX12Fence.cpp', 44, '⟦Wait⟧'],
  ],
},
{
  id: 'dx12-03', cat: 'dx12', lv: 1, type: 'single',
  q: `ウィンドウのクライアント領域が 1920×1200、目標アスペクト比が 16:9 のとき、⟦SetLetterboxViewportAndScissor⟧ が設定するビューポート（x, y, 幅, 高さ）はどれですか。`,
  code: { file: 'KE/Core/DirectX/DX12SwapChain.cpp', line: 94, src: R`
void DX12SwapChain::SetLetterboxViewportAndScissor(float targetAspectRatio) {
    targetAspectRatio_ = targetAspectRatio;
    float width = static_cast<float>(width_);
    float height = static_cast<float>(height_);
    float windowAspectRatio = width / height;

    float viewportX = 0.0f;
    float viewportY = 0.0f;
    float viewportWidth = width;
    float viewportHeight = height;

    if (windowAspectRatio > targetAspectRatio_) {
        viewportWidth = height * targetAspectRatio_;
        viewportX = (width - viewportWidth) * 0.5f;
    } else if (windowAspectRatio < targetAspectRatio_) {
        viewportHeight = width / targetAspectRatio_;
        viewportY = (height - viewportHeight) * 0.5f;
    }
    SetViewport(viewportX, viewportY, viewportWidth, viewportHeight, 0.0f, 1.0f);

    int32_t left = static_cast<int32_t>(std::floor(viewportX));
    int32_t top = static_cast<int32_t>(std::floor(viewportY));
    int32_t right = left + static_cast<int32_t>(std::ceil(viewportWidth));
    int32_t bottom = top + static_cast<int32_t>(std::ceil(viewportHeight));
    SetScissor(left, top, right, bottom);
}` },
  choices: [
    `(0, 60, 1920, 1080)`,
    `(0, 0, 1920, 1080)`,
    `(0, 120, 1920, 1080)`,
    `(-106.7, 0, 2133.3, 1200)`,
  ],
  answer: [0],
  exp: `ウィンドウ側のアスペクト比は 1920 / 1200 = **1.6** で、目標の 16/9 ≈ 1.778 より小さい（＝縦に長い）ので、2つ目の分岐に入ります。

- 高さ = 1920 / (16/9) = **1080**
- y = (1200 − 1080) / 2 = **60**

上下に 60px ずつの黒帯ができる「レターボックス」です。逆に横長のウィンドウなら幅を縮めて左右に帯を作ります（ピラーボックス）。シザー矩形は ⟦floor⟧ / ⟦ceil⟧ で整数化し、小数のビューポートでも端の1ピクセルが欠けないようにしています。`,
  refs: [
    ['KE/Core/DirectX/DX12SwapChain.cpp', 94, '⟦SetLetterboxViewportAndScissor⟧'],
  ],
},
{
  id: 'dx12-04', cat: 'dx12', lv: 2, type: 'single',
  q: `HWND 用のスワップチェーンで VSync を無効にしたとき、ティアリングに対応した環境（⟦tearingSupported_⟧ が true）で ⟦IDXGISwapChain::Present⟧ に渡される (SyncInterval, Flags) の組み合わせはどれですか。`,
  code: { file: 'KE/Core/DirectX/DX12SwapChain.cpp', line: 190, src: R`
void DX12SwapChain::Present(Passkey<DirectXCommon>) {
    if (!isCreated_) return;
    UINT syncInterval = 1;
    UINT presentFlags = 0;

    if (swapChainType_ == SwapChainType::ForHwnd) {
        syncInterval = enableVSync_ ? 1 : 0;
        // DXGI_PRESENT_ALLOW_TEARINGは、スワップチェーンをALLOW_TEARINGフラグ付きで作成した場合にしか
        // 指定できない（指定するとPresentがDXGI_ERROR_INVALID_CALLで失敗する）
        presentFlags = (!enableVSync_ && tearingSupported_) ? DXGI_PRESENT_ALLOW_TEARING : 0;
    }

    HRESULT hr = swapChain_->Present(syncInterval, presentFlags);` },
  choices: [
    `(0, ⟦DXGI_PRESENT_ALLOW_TEARING⟧)`,
    `(1, 0)`,
    `(0, 0)`,
    `(2, ⟦DXGI_PRESENT_RESTART⟧)`,
  ],
  answer: [0],
  exp: `VSync 無効時は SyncInterval = 0 で垂直同期を待たず、さらに ⟦DXGI_PRESENT_ALLOW_TEARING⟧ を付けて、可変リフレッシュレート（G-SYNC/FreeSync）環境でのティアリング（画面の上下で別フレームが混ざる表示）を許可しています。

- コンポジション用（WebView などに合成する）スワップチェーンは常に SyncInterval = 1 で Present する
- Present に失敗したときは HRESULT を、デバイス削除なら ⟦GetDeviceRemovedReason()⟧ も記録してから例外を投げる

⟦ALLOW_TEARING⟧ で Present するには、**スワップチェーンの作成時と ⟦ResizeBuffers⟧ 時にも ⟦DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING⟧ を指定**しておく必要があります。そのため作成時に ⟦CheckFeatureSupport(DXGI_FEATURE_PRESENT_ALLOW_TEARING)⟧ で対応を調べて ⟦tearingSupported_⟧ に覚えておき、対応していない環境では VSync 無効でも (0, 0) で Present します（以前はこの確認が無く、「コードレビュー」カテゴリで扱っている不具合になっていました）。`,
  refs: [
    ['KE/Core/DirectX/DX12SwapChain.cpp', 190, '⟦Present⟧'],
    ['KE/Core/DirectX/DX12SwapChain.cpp', 295, '作成時にティアリング対応を調べる'],
    ['KE/Core/DirectXCommon.cpp', 184, 'コンポジション用は常に VSync'],
    ['KE/EngineSettings.h', 29, '既定値 ⟦defaultEnableVSync = true⟧'],
  ],
},
{
  id: 'dx12-05', cat: 'dx12', lv: 2, type: 'single',
  q: `ウィンドウサイズが変わったとき、スワップチェーンは ⟦ResizeSignal⟧ で要求を記録するだけで、実際の ⟦ResizeBuffers⟧ は次のフレームの ⟦BeginDraw⟧ で行います。このように遅らせる主な理由はどれですか。`,
  choices: [
    `⟦ResizeBuffers⟧ はバックバッファへの参照（リソースや RTV）をすべて手放し、GPU も使っていない状態でしか成功しない。前フレームの完了が保証されたフレームの先頭なら、安全にまとめて作り直せる`,
    `WM_SIZE を受け取った時点では、まだウィンドウの新しいサイズを取得できないため`,
    `⟦ResizeBuffers⟧ はメインスレッド以外から呼ぶ必要があるため`,
    `DXGI はリサイズを次の Present まで自動で保留するので、エンジン側の処理と順番をそろえるため`,
  ],
  answer: [0],
  exp: `⟦IDXGISwapChain::ResizeBuffers⟧ は、バックバッファへの参照が1つでも残っていると失敗します。そのため ⟦Resize⟧ では、バックバッファと深度バッファの解放 → ⟦ResizeBuffers(bufferCount, w, h, DXGI_FORMAT_UNKNOWN, flags)⟧ → バックバッファ・深度・ビューポートの作り直し、という順番で処理します。

ウィンドウメッセージの処理中（フレームの途中）に行うと、記録途中のコマンドリストがバックバッファを参照している可能性があります。フレームの先頭（前フレームの GPU 処理は完了済み）にずらすことで安全になり、ドラッグ中に何度も届く WM_SIZE を**1回のリサイズにまとめられる**という副次的な効果もあります。`,
  refs: [
    ['KE/Core/DirectX/DX12SwapChain.cpp', 234, '⟦Resize⟧'],
    ['KE/Core/DirectX/DX12SwapChain.cpp', 251, '⟦ResizeBuffers⟧ の呼び出し'],
    ['KE/Core/DirectXCommon.cpp', 145, '⟦BeginDraw⟧ で ⟦Resize⟧ を呼ぶ'],
  ],
},
{
  id: 'dx12-06', cat: 'dx12', lv: 1, type: 'multi',
  q: `HWND 用スワップチェーンの作成設定として、コードと**合っているものをすべて**選んでください。`,
  code: { file: 'KE/Core/DirectX/DX12SwapChain.cpp', line: 279, src: R`
⊘    // Alt + Enter 無効化(ウィンドウ側との競合防止)
    if (sDXGIFactory) {
        sDXGIFactory->MakeWindowAssociation(hwnd_, DXGI_MWA_NO_ALT_ENTER);
    }

    DXGI_SWAP_CHAIN_DESC1 swapChainDesc{};
    swapChainDesc.Width = static_cast<UINT>(width_);
    swapChainDesc.Height = static_cast<UINT>(height_);
    swapChainDesc.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
    backBufferFormat_ = swapChainDesc.Format;
    swapChainDesc.SampleDesc.Count = 1;
    swapChainDesc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    swapChainDesc.BufferCount = static_cast<UINT>(bufferCount_);
    swapChainDesc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
    swapChainDesc.Flags = DXGI_SWAP_CHAIN_FLAG_ALLOW_MODE_SWITCH;` },
  choices: [
    `スワップ方式はフリップモデルの ⟦DXGI_SWAP_EFFECT_FLIP_DISCARD⟧`,
    `バックバッファの形式は ⟦DXGI_FORMAT_B8G8R8A8_UNORM⟧`,
    `DXGI 標準の Alt+Enter による全画面切り替えを無効にしている`,
    `バックバッファ自体に 4x MSAA を設定している`,
    `HDR 表示のため ⟦R10G10B10A2_UNORM⟧ を使っている`,
  ],
  answer: [0, 1, 2],
  exp: `- **FLIP_DISCARD**: D3D12 ではフリップモデルが必須です。DWM とバッファを受け渡しするのでコピーが発生せず、Present 後のバッファの中身は保証されません（DISCARD）
- **B8G8R8A8_UNORM**: Windows のデスクトップ合成と相性のよい標準的な形式です
- **⟦DXGI_MWA_NO_ALT_ENTER⟧**: DXGI が勝手に全画面へ切り替えると、エンジン側のウィンドウ管理と食い違うため無効にしています
- フリップモデルではバックバッファに MSAA を付けられません（⟦SampleDesc.Count = 1⟧）。MSAA が必要なら別のテクスチャに描いて resolve します
- HDR 用の形式は使っていません

深度バッファは ⟦D24_UNORM_S8_UINT⟧ で別途作成されています。`,
  refs: [
    ['KE/Core/DirectX/DX12SwapChain.cpp', 281, '⟦MakeWindowAssociation⟧'],
    ['KE/Core/DirectX/DX12SwapChain.cpp', 292, '⟦FLIP_DISCARD⟧'],
  ],
},
{
  id: 'dx12-07', cat: 'dx12', lv: 2, type: 'single',
  q: `⟦DirectXCommon⟧ はスワップチェーンを毎回新しく確保せず、起動時に「最大ウィンドウ数」ぶんのスロットとコマンドオブジェクトを用意しています。すでにスワップチェーンを持っている HWND に対してもう一度 ⟦CreateSwapChain⟧ を呼ぶと、どうなりますか。`,
  choices: [
    `HWND からスロット番号への対応表を引き、既存のスワップチェーンをそのまま返す`,
    `例外を投げる`,
    `新しいスロットにもう1つ作り、2つとも毎フレーム Present する`,
    `古いスワップチェーンをすぐに解放してから、同じスロットに作り直す`,
  ],
  answer: [0],
  exp: `起動時に ⟦maxWindows⟧ 個のスワップチェーン用スロット（とコマンドアロケータ・コマンドリスト）を確保し、空きスロットの番号をフリーリストで管理しています。

⟦CreateSwapChain⟧ はまず HWND → スロット番号の対応表を調べ、**登録済みなら既存のものを返します**。未登録なら空きスロットを1つ取り出して作成します。

- 実行中にコマンドオブジェクトを確保しないので、ウィンドウの追加が軽い
- 同じウィンドウに2つのスワップチェーンを作ってしまう事故（DXGI ではエラーになる）を防げる
- 破棄は即時ではなく「破棄待ちリスト」に入れ、フレーム末尾の ⟦DestroyPendingSwapChains⟧ でフェンスを待ってから解放する`,
  refs: [
    ['KE/Core/DirectXCommon.cpp', 88, 'スロットとコマンドオブジェクトの事前確保'],
    ['KE/Core/DirectXCommon.cpp', 159, '⟦CreateSwapChain⟧'],
    ['KE/Core/DirectXCommon.cpp', 246, '⟦DestroyPendingSwapChains⟧'],
  ],
},
{
  id: 'dx12-08', cat: 'dx12', lv: 2, type: 'single',
  q: `Debug ビルドでは D3D12 のデバッグレイヤーに加えて ⟦SetEnableGPUBasedValidation(true)⟧ を有効にしています。GPU ベース検証だからこそ見つけられる問題はどれですか。`,
  choices: [
    `シェーダーの実行中に行われるアクセスの誤り（未初期化のデスクリプタの参照、バインドレス配列の範囲外インデックス、リソース状態と実際の使い方の食い違いなど）`,
    `API 呼び出しの引数の誤り（不正なフラグの組み合わせなど）`,
    `プログラム終了時に解放されていない D3D オブジェクト`,
    `HLSL コンパイル時の警告`,
  ],
  answer: [0],
  exp: `通常のデバッグレイヤーは **CPU 側で API 呼び出しを検査**します。しかし ⟦gTextures[materialIndex]⟧ のように、シェーダーが実行時に決めたインデックスでデスクリプタを参照する場合、どのデスクリプタが使われるかは GPU で実行するまで分かりません。

GPU ベース検証は、シェーダーに検査コードを差し込んで GPU 上でこれを確かめます。バインドレステクスチャや動的なサンプラー配列（gpures-03、pipe-05）を使うこのエンジンでは特に役立ちます。代わりに処理はかなり遅くなるので、Debug 構成に限っています。

終了時のリーク報告は ⟦ReportLiveObjects⟧ の役割です（core-08）。`,
  refs: [
    ['KE/Core/DirectXCommon.cpp', 41, 'デバッグレイヤーと GPU ベース検証の有効化'],
  ],
},
]);
