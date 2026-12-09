// 起動とメインループ
QUIZ.add([
{
  id: 'core-01', cat: 'core', lv: 1, type: 'single',
  q: `エンジン全体で多用されている ⟦Passkey<T>⟧ は、関数の引数として受け取るだけで何も使われません。この仕組みが実現していることとして正しいものはどれですか。`,
  code: { file: 'KE/Utilities/Passkeys.h', line: 20, src: R`
template <typename T>
class Passkey final {
    friend T;
    Passkey() = default;
};

/// @brief WinMain用パスキー
class PasskeyForWinMain final {
    friend int ::WinMain(HINSTANCE, HINSTANCE, LPSTR, int);
    PasskeyForWinMain() = default;
};` },
  choices: [
    `コンストラクタが private で ⟦T⟧ だけが friend なので、⟦Passkey<T>⟧ を作れるのは ⟦T⟧ だけになり、関数を public のまま「呼び出せるクラスを ⟦T⟧ に限定」できる`,
    `複数スレッドから同じ関数が同時に呼ばれないようにする排他制御用のトークンになっている`,
    `関数をコンパイル時評価（constexpr）させるためのタグ型として使われている`,
    `呼び出し元クラスの型情報を実行時に取り出し、ログに出力するために使われている`,
  ],
  answer: [0],
  exp: `**Passkey イディオム**です。⟦Passkey<T>⟧ のデフォルトコンストラクタは private で、⟦friend T;⟧ によって ⟦T⟧ のメンバ関数の中でだけ ⟦Passkey<T>{}⟧ と書けます。そのため ⟦void Foo(Passkey<GameEngine>)⟧ のような関数は public に置いたまま、実際に呼べるのは ⟦GameEngine⟧ だけになります。

- ⟦friend class⟧ で private 全体を公開する方法と違い、**関数単位で呼び出し元を絞れる**
- 中身の無い空クラスなので、最適化されれば実行時コストはほぼゼロ
- ⟦PasskeyForWinMain⟧ のように、クラスではなく**特定の関数**（WinMain や Execute）を friend にした派生版もある

例えば GameEngine のコンストラクタは ⟦std::make_unique<WindowsAPI>(Passkey<GameEngine>{})⟧ のように鍵を渡して下位システムを生成しています。`,
  refs: [
    ['KE/Utilities/Passkeys.h', 19, '⟦Passkey<T>⟧ 本体'],
    ['KE/Utilities/Passkeys.h', 26, 'WinMain 専用キー'],
    ['KE/Core/GameEngine.cpp', 120, '⟦Passkey<GameEngine>{}⟧ を渡して WindowsAPI を生成'],
  ],
},
{
  id: 'core-02', cat: 'core', lv: 2, type: 'single',
  q: `GameEngine のコンストラクタでは、Assets フォルダのファイル一覧作成（AssetFileIndex）を次のように扱っています。この処理の説明として正しいものはどれですか。`,
  code: { file: 'KE/Core/GameEngine.cpp', line: 106, src: R`
⊘    // ファイル一覧だけを先に作成し、Windows・描画初期化と重ねる。
⊘    // ワーカーはルートのコピーとローカルデータだけを扱い、ログやManagerには触れない。
    const std::string assetsRoot = ProjectPaths::AssetsRoot();
    auto assetScan = std::async(std::launch::async, [assetsRoot, &cookedAssets] {
        const auto started = std::chrono::steady_clock::now();
        AssetFileIndex files(assetsRoot, &cookedAssets);
        ...
        return std::make_pair(std::move(files), elapsedMs);
    });
    ...
    windowsAPI_ = std::make_unique<WindowsAPI>(Passkey<GameEngine>{});
    finishStartupSection("WindowsAPI");
    directXCommon_ = std::make_unique<DirectXCommon>(Passkey<GameEngine>{});
    ...
    auto [assetFiles, assetScanMs] = assetScan.get();` },
  choices: [
    `別スレッドでファイル走査を始め、その間にメインスレッドで WindowsAPI・DirectX・GraphicsEngine を初期化する。⟦get()⟧ で完了を待ち、結果の受け取りと走査中の例外の再送出もそこで行われる`,
    `⟦std::async⟧ の既定動作により、走査は ⟦get()⟧ を呼んだ時点で初めてメインスレッド上で実行される`,
    `ThreadPool にタスクとして投入され、⟦RunParallelAndWait⟧ で全ワーカーの完了を待つ`,
    `走査結果は Manager へ直接登録されるため、⟦get()⟧ の戻り値は経過時間の計測にだけ使われる`,
  ],
  answer: [0],
  exp: `⟦std::launch::async⟧ を明示しているので、ラムダは**すぐに別スレッドで**実行されます（⟦launch::deferred⟧ なら ⟦get()⟧ まで実行が遅れ、並行化の意味がありません）。

ファイルシステムの走査は I/O 待ちが中心なので、ウィンドウ生成・D3D12 デバイス生成・パイプライン構築といった重い初期化と**時間を重ねる**ことで起動時間を短縮しています。

- ワーカー側は ⟦assetsRoot⟧ のコピーとローカルの結果だけを扱い、ログや Manager に触れない（スレッド安全性を保つため）
- ⟦future::get()⟧ は完了を待ってから結果をムーブで返し、ワーカー内で投げられた例外もここで再送出される
- 構造化束縛で ⟦assetFiles⟧ と経過時間を受け取り、起動時間ログに使う`,
  refs: [
    ['KE/Core/GameEngine.cpp', 109, '⟦std::async(std::launch::async, ...)⟧'],
    ['KE/Core/GameEngine.cpp', 136, '⟦assetScan.get()⟧ で合流'],
  ],
},
{
  id: 'core-03', cat: 'core', lv: 2, type: 'single',
  q: `GameEngine のデストラクタでは、各 Manager を破棄する順番が決められています。⟦videoManager_⟧ を AudioManager や TextureManager より**先に**破棄している理由はどれですか。`,
  code: { file: 'KE/Core/GameEngine.cpp', line: 290, src: R`
⊘    // VideoManagerはAudioManager/TextureManager双方へ登録したハンドルを破棄側で解放するため、
⊘    // その2つより先に破棄する
    videoManager_.reset();` },
  choices: [
    `VideoManager は破棄時に AudioManager と TextureManager に登録したハンドルを解放するため、その2つが生きているうちに破棄する必要がある`,
    `動画のデコードスレッドが終了するまで時間がかかるため、早めに止めておけば終了全体が速くなる`,
    `unique_ptr は宣言の逆順で破棄されるため、明示的に reset しないとコンパイルエラーになる`,
    `動画再生は GPU を使わないので、どの順番で破棄しても結果は変わらない`,
  ],
  answer: [0],
  exp: `動画は「音声トラック」と「フレームを書き込むテクスチャ」を持つため、VideoManager は AudioManager と TextureManager にそれぞれハンドルを登録しています。後片付けでそれらを解除するので、**解除先の Manager が先に消えていると、破棄済みオブジェクトへアクセス**してしまいます。

このように「AがBに登録している」依存関係があるときは、**A（依存する側）を先に破棄**するのが原則です。デストラクタで ⟦reset()⟧ を並べて順番を明示しているのはこのためで、メンバの宣言順に頼った暗黙の破棄順よりも意図が読み取りやすくなっています。`,
  refs: [
    ['KE/Core/GameEngine.cpp', 290, '破棄順序のコメントと ⟦videoManager_.reset()⟧'],
  ],
},
{
  id: 'core-04', cat: 'core', lv: 1, type: 'single',
  q: `メインループ（⟦GameEngine::Execute⟧）の1フレームの処理順として正しいものはどれですか。`,
  code: { file: 'KE/Core/GameEngine.cpp', line: 320, src: R`
void GameEngine::GameLoopUpdate() {
    Profiler::Scope updateScope("Update.Total");
    { Profiler::Scope scope("Update.WindowMessages"); Window::Update({}); }
    UpdateDeltaTime({});
    if (input_) {
        Profiler::Scope scope("Update.Input");
        input_->Update();
        ...
    }
    if (audioManager_) { Profiler::Scope scope("Update.Audio"); audioManager_->Update(); }
    if (videoManager_) { Profiler::Scope scope("Update.Video"); videoManager_->Update(); }
    ...
    if (sceneManager_) {
        { Profiler::Scope scope("Update.Scene"); sceneManager_->Update(Passkey<GameEngine>{}); }
        ...
    }
}` },
  choices: [
    `ウィンドウメッセージ処理 → デルタタイム更新 → 入力 → 音声・動画 → シーン更新 → 描画・Present → シーン切り替えの確定 → 破棄待ちリソースの解放`,
    `入力 → ウィンドウメッセージ処理 → シーン更新 → シーン切り替えの確定 → 描画・Present`,
    `シーン切り替えの確定 → ウィンドウメッセージ処理 → 入力 → シーン更新 → 描画・Present`,
    `デルタタイム更新 → シーン更新 → 入力 → 描画・Present → 破棄待ちリソースの解放 → シーン切り替えの確定`,
  ],
  answer: [0],
  exp: `⟦Execute⟧ のループは大きく **⟦GameLoopUpdate()⟧ → ⟦GameLoopDraw()⟧ → 後処理** の3段階です。

- Update: ⟦Window::Update⟧（メッセージ処理）→ ⟦UpdateDeltaTime⟧ → 入力 → 音声 → 動画 → ImGui フレーム開始 → シーン更新 → エディターUI
- Draw: ⟦BeginDraw⟧ → ⟦RenderFrame⟧ → ImGui 描画 → ⟦EndDraw⟧（コマンドリスト実行・Present・GPU待ち）
- 後処理: ⟦CommitPendingSceneChange⟧ → スワップチェーン破棄 → ⟦Window::CommitDestroy⟧ → ScreenBuffer などの破棄

入力をシーン更新の前に取るのは、そのフレームの入力をゲームロジックが使えるようにするためです。シーン切り替えや破棄は描画が終わった**フレームの最後**にまとめて行い、更新・描画の途中でオブジェクトが消えないようにしています。`,
  refs: [
    ['KE/Core/GameEngine.cpp', 320, '⟦GameLoopUpdate⟧'],
    ['KE/Core/GameEngine.cpp', 353, '⟦GameLoopDraw⟧'],
    ['KE/Core/GameEngine.cpp', 453, 'フレーム末尾のシーン切り替え確定'],
  ],
},
{
  id: 'core-05', cat: 'core', lv: 2, type: 'single',
  q: `フレーム末尾の後処理では、⟦AllDestroyPendingSwapChains⟧ を ⟦Window::CommitDestroy⟧ より**先に**呼んでいます。逆の順番にした場合に起こり得る問題はどれですか。`,
  code: { file: 'KE/Core/GameEngine.cpp', line: 463, src: R`
⊘            // スワップチェーンの破棄は、それが紐付くウィンドウ(HWND)を破棄するより必ず先に行うこと。
⊘            // Window::CommitDestroy()はDestroyWindow()を同期的に呼ぶため、先にHWNDを破棄してしまうと
⊘            // まだ生きているIDXGISwapChainが破棄済みウィンドウを参照した状態になる。この状態でPresent/
⊘            // 破棄が走ると、DWM側の合成状態が壊れてGPUハング（TDR）→次フレームのPresent失敗を
⊘            // 引き起こしうる（Play/StopでNormalWindowObject等がウィンドウごと即座に作り直される際に
⊘            // 顕在化しやすい）
            directXCommon_->AllDestroyPendingSwapChains({});
            Window::CommitDestroy({});
            ScreenBuffer::CommitDestroy({});
            ShadowMapBuffer::CommitDestroy({});` },
  choices: [
    `破棄済みの HWND を参照したスワップチェーンが残り、Present や解放の際に DWM の合成状態が壊れて GPU ハング（TDR）や次フレームの Present 失敗につながる`,
    `ウィンドウのタイトルバーが一瞬だけ黒く表示される（見た目の問題だけ）`,
    `スワップチェーンが自動的にフルスクリーンへ切り替わる`,
    `どちらの順番でも、DXGI が HWND の破棄を検知して安全に処理するため問題はない`,
  ],
  answer: [0],
  exp: `スワップチェーンは HWND に紐付けて作られます（⟦CreateSwapChainForHwnd⟧）。⟦DestroyWindow⟧ は同期的にウィンドウを消すため、先に実行すると**生きたスワップチェーンが存在しないウィンドウを指す**状態になります。

コメントにある通り、Play/Stop でウィンドウごと作り直される場面で症状が出やすく、**依存している側（スワップチェーン）を先に破棄する**という core-03 と同じ原則がここでも使われています。

なお ⟦DestroyPendingSwapChains⟧ の中では、解放前に ⟦WaitForFence()⟧ を呼んで GPU がバックバッファを使い終わるのを待っています。`,
  refs: [
    ['KE/Core/GameEngine.cpp', 469, '⟦AllDestroyPendingSwapChains⟧'],
    ['KE/Core/DirectXCommon.cpp', 246, '⟦DestroyPendingSwapChains⟧（フェンス待ち後に解放）'],
  ],
},
{
  id: 'core-06', cat: 'core', lv: 1, type: 'single',
  q: `シーン切り替えの読み込みに実時間で 1.2 秒かかった直後のフレームと、その後に処理落ちして 0.25 秒かかったフレームで、⟦GetDeltaTime()⟧ はそれぞれ何を返しますか。`,
  code: { file: 'KE/Utilities/TimeUtils.cpp', line: 38, src: R`
float sDeltaTimeClamp = 0.1f;
...
void UpdateDeltaTime(Passkey<GameEngine>) {
    auto currentTime = std::chrono::high_resolution_clock::now();
    if (sForceNextDeltaTimeZero) {
        sDeltaTime = 0.0f;
        sForceNextDeltaTimeZero = false;
    } else {
        sDeltaTime = std::chrono::duration<float>(currentTime - sPreviousTime).count();
    }
    sPreviousTime = currentTime;
}

void ResetDeltaTime(Passkey<GameEngine>) {
    sForceNextDeltaTimeZero = true;
}
...
float GetDeltaTime() {
    return std::min(sDeltaTime, sDeltaTimeClamp);
}` },
  choices: [
    `0 と 0.1`,
    `1.2 と 0.25`,
    `0.1 と 0.1`,
    `0 と 0.25`,
  ],
  answer: [0],
  exp: `シーン切り替えを確定したフレームでは ⟦ResetDeltaTime()⟧ が呼ばれ、**次の ⟦UpdateDeltaTime⟧ でデルタタイムが 0 に強制**されます。読み込みにかかった時間がゲーム内の移動量に混ざり、キャラクターがワープするのを防ぐためです。

通常のフレームでは実測値が入りますが、⟦GetDeltaTime()⟧ は ⟦min(sDeltaTime, 0.1)⟧ を返すので、0.25 秒のフレームでも **0.1** に抑えられます。処理落ちやデバッガでの停止のあとに、物理やアニメーションが大きく飛ぶのを防ぐ安全策です。

なお ⟦GetDeltaTime()⟧ にはゲーム速度（⟦GetGameSpeed()⟧）が掛かっていないので、Animator などは ⟦GetDeltaTime() * GetGameSpeed()⟧ のように自分で掛け合わせています。`,
  refs: [
    ['KE/Utilities/TimeUtils.cpp', 49, '⟦UpdateDeltaTime⟧'],
    ['KE/Utilities/TimeUtils.cpp', 234, '⟦GetDeltaTime⟧（0.1 秒でクランプ）'],
    ['KE/Core/GameEngine.cpp', 459, 'シーン切り替え後の ⟦ResetDeltaTime⟧'],
    ['KE/Objects/Components/Animator.cpp', 126, 'ゲーム速度を掛ける例'],
  ],
},
{
  id: 'core-07', cat: 'core', lv: 2, type: 'multi',
  q: `GameEngine のコンストラクタと起動処理の説明として**正しいものをすべて**選んでください。`,
  choices: [
    `静的フラグ ⟦sIsEngineInitialized⟧ を見て、2つ目の GameEngine が作られようとすると例外を投げる`,
    `COM をマルチスレッドアパートメント（⟦COINIT_MULTITHREADED⟧）で初期化する`,
    `アセットのファイル一覧作成を非同期で開始してから、WindowsAPI と DirectX の初期化に進む`,
    `GraphicsEngine を先に生成し、そのあとで DirectXCommon を生成する`,
    `起動シーンが見つからない場合は例外を投げて起動を中止する`,
  ],
  answer: [0, 1, 2],
  exp: `- ⟦sIsEngineInitialized⟧ によるシングルインスタンスの保証（2つ目は ⟦runtime_error⟧）→ 正しい
- ⟦CoInitializeEx(0, COINIT_MULTITHREADED)⟧ → 正しい。WIC（画像デコード）や Media Foundation が COM を使うため。ワーカースレッド側も MTA で初期化している
- 非同期のアセット走査を先に始めてから重い初期化を行う → 正しい（core-02）
- GraphicsEngine は ⟦directXCommon_.get()⟧ を受け取って生成されるので、**DirectXCommon の方が先**です
- 起動シーンが無い場合は ⟦"New Scene"⟧ という空のシーンを作って続行します（エディターとして起動できなくなるのを防ぐため）`,
  refs: [
    ['KE/Core/GameEngine.cpp', 94, 'シングルインスタンスのチェック'],
    ['KE/Core/GameEngine.cpp', 99, '⟦CoInitializeEx⟧'],
    ['KE/Core/GameEngine.cpp', 129, 'GraphicsEngine の生成（DirectXCommon が必要）'],
    ['KE/Core/GameEngine.cpp', 246, '代わりの ⟦"New Scene"⟧'],
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 13, 'ワーカー側の COM 初期化'],
  ],
},
{
  id: 'core-08', cat: 'core', lv: 2, type: 'single',
  q: `⟦KashipanEngine::Execute⟧ では、D3D のリソースリークを報告する ⟦D3DResourceLeakChecker⟧ を**ローカル変数として早い段階で**生成しています。この配置の狙いとして正しいものはどれですか。`,
  choices: [
    `ローカル変数は生成と逆の順に破棄されるので、最初に作っておけば GameEngine などすべての破棄が終わった後にデストラクタが走り、その時点で残っている D3D オブジェクトをリークとして報告できる`,
    `リークチェッカーを先に作らないと、D3D12 デバイスの生成に失敗するため`,
    `早く作るほど、リークしたオブジェクトを自動で解放できるため`,
    `Release ビルドでは生成コストが大きいので、起動直後のスプラッシュ表示中に済ませておくため`,
  ],
  answer: [0],
  exp: `C++ では、同じスコープのローカル変数は**生成と逆の順番で破棄**されます。リークチェッカーを GameEngine より先に作れば、デストラクタはエンジン本体が破棄された**後**に呼ばれます。

デストラクタでは DXGI デバッグインターフェイスの ⟦ReportLiveObjects⟧ を呼び、その時点でまだ生きている D3D/DXGI オブジェクト（＝解放漏れ）を出力ウィンドウに一覧表示します。RAII を「後片付けのタイミングを保証する道具」として使う典型例です。

同じファイルにある ⟦ScopedSplashScreen⟧ も、スコープを抜けたときにスプラッシュ画面を確実に閉じる RAII ラッパーです。`,
  refs: [
    ['KE/KashipanEngine.cpp', 42, '⟦D3DResourceLeakChecker⟧ の生成'],
    ['KE/Core/DirectX/ResourceLeakChecker.cpp', 12, 'デストラクタで ⟦ReportLiveObjects⟧'],
    ['KE/KashipanEngine.cpp', 25, '⟦ScopedSplashScreen⟧（RAII）'],
  ],
},
]);
