// ログ・診断
QUIZ.add([
{
  id: 'debug-01', cat: 'debug', lv: 2, type: 'single',
  q: `ログの書き込みは専用のワーカースレッドで行われます。ワーカーが ⟦WriteToSinks(entry)⟧ を呼ぶ前に ⟦lock.unlock()⟧ している理由はどれですか。`,
  code: { file: 'KE/Debug/Logger.cpp', line: 130, src: R`
void LoggerWorker() {
    std::unique_lock<std::mutex> lock(sLogMutex);
    while (true) {
        sLogCv.wait(lock, [] { return !sLogQueue.empty() || sStopRequested.load(); });
        if (sStopRequested.load() && sLogQueue.empty()) {
            break;
        }
        auto entry = std::move(sLogQueue.front());
        sLogQueue.pop_front();
        lock.unlock();
        WriteToSinks(entry);
        lock.lock();
    }
}` },
  choices: [
    `ファイルやコンソールへの書き込み（遅い I/O）の間もロックを持っていると、ほかのスレッドの ⟦Log()⟧ がキューに積めずに待たされる。ロックはキューの操作の間だけにして、ログを出す側を止めないため`,
    `⟦WriteToSinks⟧ の中で同じミューテックスをもう一度ロックするので、解放しないとデッドロックするため`,
    `条件変数の ⟦wait⟧ は、ロックを解放しないと次の通知を受け取れないため`,
    `書き込みの順番をわざと入れ替えて、重要なログを先に出すため`,
  ],
  answer: [0],
  exp: `典型的な**生産者・消費者パターン**です。

- 生産者（⟦WriteLog⟧）: ロックしてキューに積み、ロックを外してから ⟦notify_one()⟧
- 消費者（⟦LoggerWorker⟧）: ⟦wait⟧ で「キューが空でない、または停止要求」まで眠り、1件取り出したらロックを外して書き込む

I/O の間ロックを持たないので、ゲームスレッドの ⟦Log()⟧ はキューへの追加という短い処理だけで戻れます。

終了条件が「停止要求 **かつ** キューが空」になっている点も大切です。停止を要求されても、たまっているログを**すべて書き出してから**終わります。⟦wait⟧ に条件（述語）を渡しているので、偽の目覚め（spurious wakeup）にも対応しています。`,
  refs: [
    ['KE/Debug/Logger.cpp', 130, '⟦LoggerWorker⟧'],
    ['KE/Debug/Logger.cpp', 499, '⟦WriteLog⟧（キューへ積む側）'],
  ],
},
{
  id: 'debug-02', cat: 'debug', lv: 2, type: 'single',
  q: `関数の先頭に ⟦LogScope scope;⟧ を置くと、スコープの出入りがログに記録されます。ただし「Entering scope.」の行はすぐには出力されません。いつ出力されますか。`,
  code: { file: 'KE/Debug/Logger.cpp', line: 509, src: R`
void FlushPendingScopeEnters() {
    if (sScopeFrames.empty()) return;
    size_t first = 0;
    while (first < sScopeFrames.size() && sScopeFrames[first].enteredFlushed) ++first;
    for (size_t i = first; i < sScopeFrames.size(); ++i) {
        auto &frame = sScopeFrames[i];
        WriteLog(BuildLogLine(&frame, LogSeverity::Info, "Entering scope."), LogSeverity::Info);
        frame.enteredFlushed = true;
    }
}` },
  choices: [
    `そのスコープの中（または内側のスコープ）で実際に何かがログ出力されるとき、その直前にまとめて出力される。何もログを出さなかったスコープの出入りは記録されない`,
    `スコープを抜けるとき、「Exiting scope.」と一緒に出力される`,
    `一定時間ごとに、まとめて出力される`,
    `ログレベルが Debug のときだけ、スコープに入った瞬間に出力される`,
  ],
  answer: [0],
  exp: `⟦LogScope⟧ はエンジンのほぼすべての関数に置かれているので、出入りを毎回出力するとログが埋め尽くされ、性能にも響きます。

そこで、スコープに入ったときは**スタックに記録するだけ**にし、ログを出すときにまだ出力していない祖先のスコープの「Entering」を外側から順に書き出します。結果として、ログには「実際に何かが起きた経路」だけが入れ子で残ります。

⟦enteredFlushed⟧ が立っているところまでは出力済みなので飛ばし、未出力のものだけを出します。`,
  refs: [
    ['KE/Debug/Logger.cpp', 509, '⟦FlushPendingScopeEnters⟧'],
  ],
},
{
  id: 'debug-03', cat: 'debug', lv: 3, type: 'single',
  q: `未処理の例外を受け取る ⟦CrashHandler⟧ は、例外が起きたのが**ログのワーカースレッド**かどうかで処理を分けています。ワーカースレッドの場合に診断ログやシーンのバックアップを行わない理由はどれですか。`,
  code: { file: 'KE/Debug/CrashHandler.cpp', line: 87, src: R`
LONG __stdcall CrashHandler(EXCEPTION_POINTERS *exceptionInfo) {
⊘    // ログワーカー自身の障害ではLog()が同じmutexを再取得し得るため、診断ログと
⊘    // シーン保存を通らず、強制終了通知とダンプ出力だけを行う。
    if (IsLoggerWorkerThread(PasskeyForCrashHandler{})) {
        ForceShutdownLogger(PasskeyForCrashHandler{});
        ExportDumpFile(exceptionInfo);
        return EXCEPTION_EXECUTE_HANDLER;
    }
    LogScope scope;
    Log(Translation("engine.crashhandler.crash.detected"), LogSeverity::Critical);
    LogCrashDiagnostics(exceptionInfo);
    ExportCrashSceneBackup(PasskeyForCrashHandler{});
    ForceShutdownLogger({});
    ExportDumpFile(exceptionInfo);
    return EXCEPTION_EXECUTE_HANDLER;
}` },
  choices: [
    `ワーカーがログのミューテックスを持ったまま落ちている可能性があり、⟦Log()⟧ を呼ぶと同じミューテックスを取ろうとしてデッドロックし、ダンプも書けなくなるため`,
    `ワーカースレッドではシーンのデータにアクセスする権限が無いため`,
    `ワーカースレッドの例外は自動で再試行されるので、記録が不要なため`,
    `ワーカースレッドのスタックは小さく、診断情報を作る余裕が無いため`,
  ],
  answer: [0],
  exp: `クラッシュ処理の中で「クラッシュの原因になったかもしれない仕組み」を使うと、二次障害が起きます。ログのワーカーが落ちた場合、ロギングはもう信用できないので、**最低限のダンプ出力だけ**を行います。

通常のスレッドで落ちた場合の手順は次の通りです。

1. Critical ログと診断情報（例外コード・スタックなど）を出す
2. 編集中のシーンを ⟦SceneBackups/⟧ に書き出す（作業を失わないための復元用）
3. ロガーを強制終了してバッファを書き出す
4. ミニダンプ（⟦Dumps/⟧）を出力する
5. ⟦EXCEPTION_EXECUTE_HANDLER⟧ を返してプロセスを終了させる

このハンドラーは ⟦SetUnhandledExceptionFilter⟧ で起動直後に登録されます。`,
  refs: [
    ['KE/Debug/CrashHandler.cpp', 87, '⟦CrashHandler⟧'],
    ['KE/KashipanEngine.cpp', 39, '⟦SetUnhandledExceptionFilter⟧'],
  ],
},
{
  id: 'debug-04', cat: 'debug', lv: 2, type: 'single',
  q: `クラッシュダンプは ⟦MiniDumpWriteDump⟧ に ⟦MiniDumpWithDataSegs⟧ を指定して出力しています。この指定で、最小構成のダンプ（⟦MiniDumpNormal⟧）に**加えて**含まれるものはどれですか。`,
  code: { file: 'KE/Debug/CrashHandler/ExportDump.cpp', line: 49, src: R`
    const BOOL written = MiniDumpWriteDump(
        GetCurrentProcess(),
        GetCurrentProcessId(),
        hFile,
        MiniDumpWithDataSegs,
        exceptionPointers ? &dumpExceptionInfo : nullptr,
        nullptr,
        nullptr` },
  choices: [
    `読み込まれているモジュールのデータセグメント（グローバル変数や static 変数の値）`,
    `プロセスのヒープ全体`,
    `GPU のビデオメモリの内容`,
    `ディスク上のすべてのアセットファイル`,
  ],
  answer: [0],
  exp: `⟦MiniDumpNormal⟧ には、各スレッドのスタックと例外情報、読み込まれたモジュールの一覧が入ります。⟦MiniDumpWithDataSegs⟧ はそれに加えて、各モジュールのデータセクション（グローバル変数・static 変数）を保存します。

- Visual Studio でダンプを開いたとき、エンジンの静的な状態（シングルトンや設定値など）も見られる
- ヒープ全体（⟦MiniDumpWithFullMemory⟧）ほどは大きくならない

ヒープ上のオブジェクトの中身は含まれないので、ポインタの先を調べたいときは情報が足りないこともあります。サイズと情報量の兼ね合いで選ぶオプションです。`,
  refs: [
    ['KE/Debug/CrashHandler/ExportDump.cpp', 49, '⟦MiniDumpWriteDump⟧'],
  ],
},
{
  id: 'debug-05', cat: 'debug', lv: 2, type: 'single',
  q: `プロファイラーの ⟦GetSnapshot()⟧ は、外部のビューアーから頻繁に呼ばれても計測を妨げないように作られています。どのような工夫ですか。`,
  code: { file: 'KE/Debug/Profiler.h', line: 74, src: R`
    Snapshot GetSnapshot() const {
⊘        // ロック中は各サンプルのマップ全体ではなく、不変なフレームハンドルのみをコピーする。
⊘        // 集計はロック外で行い、外部ビューアーによって記録が妨げられないようにする。
        Snapshot snapshot;
        std::deque<std::shared_ptr<const std::map<std::string, Sample>>> history;
        {
            std::lock_guard lock(mutex_);
            snapshot = Snapshot{frameMs_, fps_, history_.size(), capacity_, {}, completedFrames_};
            history = history_;
        }
        std::map<std::string, Result> totals;
        for (const auto &frame : history) {
            for (const auto &[name, sample] : *frame) {` },
  choices: [
    `各フレームの計測結果を変更できない（const）マップとして ⟦shared_ptr⟧ で持つ。ロック中は ⟦shared_ptr⟧ の一覧だけをコピーし、平均や最大の集計はロックの外で行う`,
    `ロックを使わず、計測中のマップを直接読む`,
    `スナップショットを毎フレーム自動で作り、ビューアーはそれを読むだけにする`,
    `計測を一時停止してから集計し、終わったら再開する`,
  ],
  answer: [0],
  exp: `1フレームぶんの記録は、確定した時点（⟦EndFrame⟧）で ⟦shared_ptr<const map>⟧ になり、以後は誰も書き換えません。変更されないデータは、ロック無しで複数のスレッドから読んでも安全です。

- ロック中にするのは、最大 600 フレームぶんの ⟦shared_ptr⟧ のコピー（参照カウントの増加）だけ
- 文字列キーのマップをたどる重い集計はロックの外
- 古いフレームが履歴から外されても、スナップショット側が ⟦shared_ptr⟧ を持っている間はメモリが残る

**イミュータブル（変更不可）なデータの共有**でロックの保持時間を短くする手法です。保持するフレーム数は 1〜600（既定 60）で設定できます。`,
  refs: [
    ['KE/Debug/Profiler.h', 74, '⟦GetSnapshot⟧'],
    ['KE/Debug/Profiler.h', 52, '⟦EndFrame⟧（フレームの確定）'],
    ['KE/Debug/Profiler.h', 26, '⟦kMaxSampleCount = 600⟧'],
  ],
},
]);
