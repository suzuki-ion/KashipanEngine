// シーン管理・保存・Undo
QUIZ.add([
{
  id: 'scene-01', cat: 'scene', lv: 1, type: 'single',
  q: `スクリプトの ⟦Update⟧ の中から ⟦SceneManager::ChangeScene("Stage2")⟧ を呼びました。シーンが実際に切り替わるのはいつですか。`,
  code: { file: 'KE/Scene/SceneManager.cpp', line: 28, src: R`
bool SceneManager::ChangeScene(const std::string &sceneName) {
    if (shuttingDown_) return false;
    if (!FindEntry(sceneName)) return false;
    CancelSceneLoad();
    pendingSceneName_ = sceneName;
    hasPendingSceneChange_ = true;
    return true;
}` },
  choices: [
    `その場では「切り替え予約」を記録するだけで、そのフレームの描画が終わった後、メインループの後処理（⟦CommitPendingSceneChange⟧）で切り替わる`,
    `呼んだ瞬間に古いシーンが破棄され、新しいシーンが読み込まれる`,
    `次のフレームの ⟦Update⟧ の先頭で切り替わる`,
    `別スレッドで新しいシーンを読み込み、読み込みが終わったフレームの途中で入れ替わる`,
  ],
  answer: [0],
  exp: `⟦ChangeScene⟧ は登録済みのシーン名かを確かめて、予約を記録するだけです。

その場で切り替えると、⟦ChangeScene⟧ を呼んだスクリプト自身（古いシーンのオブジェクト）が、**自分の ⟦Update⟧ の実行中に破棄される**ことになります。戻った先で破棄済みのメンバにアクセスしてクラッシュするのを防ぐため、更新と描画がすべて終わったフレームの最後に確定させます（core-04）。

確定のときは、古いシーンの終了・破棄 → シーンファイルの読み込み → 初期化と進み、その後 ⟦ReleaseRendererResources⟧ と ⟦ResetDeltaTime⟧（core-06）が呼ばれます。同じフレームに複数回呼ばれた場合は、最後の予約が有効です。`,
  refs: [
    ['KE/Scene/SceneManager.cpp', 28, '⟦ChangeScene⟧（予約のみ）'],
    ['KE/Scene/SceneManager.cpp', 194, '⟦CommitPendingSceneChange⟧'],
    ['KE/Core/GameEngine.cpp', 453, 'フレーム末尾での確定'],
  ],
},
{
  id: 'scene-02', cat: 'scene', lv: 2, type: 'single',
  q: `⟦RenderTargetCarryOverRegistry⟧ の役割として正しいものはどれですか。`,
  code: { file: 'KE/Scene/RenderTargetCarryOverRegistry.h', line: 13, src: R`
⊘/// @brief シーン切り替え時、描画先リソース（ScreenBuffer/Window等）を
⊘///        次のシーンの同名コンポーネントへ引き継ぐための一時預かり所
⊘/// @details 旧シーンのコンポーネントはFinalizeで実際には破棄せずDepositし、
⊘///          新シーンの同名コンポーネントはLoadFromJsonでClaimする。
⊘///          種別（Kind）ごとに独立したプールを持つため、異なる種類の
⊘///          リソース同士が誤って引き継がれることはない。
⊘///          SceneManagerが管理するシーン切り替え、および Scene::PlayStop() による
⊘///          Play/Stopの全オブジェクト再構築の間だけ引き継ぎが成立するようにしており
⊘///          （BeginSceneSwitch〜EndSceneSwitchの間だけDepositが有効）、
⊘///          それ以外の経路（手動でのシーンクリア等）でFinalizeが呼ばれた場合は
⊘///          従来通り即座に破棄される（引き継ぎプールへの預けっぱなしによる
⊘///          リソースリークを防ぐため）。` },
  choices: [
    `シーン切り替えや Play/Stop の作り直しのときに、古いシーンのウィンドウや ScreenBuffer を破棄せずに預け（Deposit）、新しいシーンの同名コンポーネントが受け取る（Claim）ことで、ウィンドウの消滅・再生成によるちらつきや作り直しのコストを避ける`,
    `シーンをまたいで残したいゲームオブジェクト（DontDestroyOnLoad 相当）を保管する`,
    `描画先ごとの描画順（RenderOrderPriority）を記録し、次のシーンでも同じ順番で描画する`,
    `シーン切り替え中に表示するロード画面用の描画先を管理する`,
  ],
  answer: [0],
  exp: `ウィンドウやスワップチェーンを毎回作り直すと、ウィンドウが一瞬消えたり、GPU リソースの確保に時間がかかったりします。そこで、

1. ⟦BeginSceneSwitch⟧ で「預かり受付中」にする
2. 古いシーンのコンポーネントは ⟦Finalize⟧ で破棄する代わりに預ける
3. 新しいシーンの**同名**コンポーネントが読み込み時に受け取る
4. ⟦EndSceneSwitch⟧ で受付を終え、誰にも受け取られなかったものを破棄する

という流れで引き継ぎます。種類（ScreenBuffer ／ 通常ウィンドウ ／ オーバーレイウィンドウ）ごとにプールを分けているので、種類の違うもの同士が取り違えられることはありません。受付期間外の ⟦Finalize⟧ では従来通りすぐ破棄し、預けっぱなしのリークを防いでいます。`,
  refs: [
    ['KE/Scene/RenderTargetCarryOverRegistry.h', 13, '設計コメント'],
    ['KE/Scene/SceneManager.cpp', 220, '⟦BeginSceneSwitch⟧'],
    ['KE/Scene/SceneManager.cpp', 274, '⟦EndSceneSwitch⟧'],
  ],
},
{
  id: 'scene-03', cat: 'scene', lv: 3, type: 'single',
  q: `同じ親を持つ兄弟オブジェクトを保存するとき、各オブジェクトの ⟦siblingIndex⟧ を ⟦AssignSiblingIndices⟧ で決めます。現在の並び順で、前回保存時の値が ⟦[1000, 3000, 2000, (新規), 4000]⟧ だった場合、新しく割り当てられる値はどれですか。`,
  code: { file: 'KE/Scene/SceneFileIO.cpp', line: 73, src: R`
        for (size_t i = 0; i < n; ++i) {
            for (size_t j = 0; j < i; ++j) {
                if (values[j] < values[i] && lisLength[j] + 1 > lisLength[i]) {
                    lisLength[i] = lisLength[j] + 1;
                    lisPrev[i] = static_cast<int>(j);
                }
            }
            if (lisLength[i] > bestLen) {
                bestLen = lisLength[i];
                bestEnd = static_cast<int>(i);
            }
        }
        ...
        if (prevValue && nextValue) {
            const long long span = *nextValue - *prevValue;
            if (span <= static_cast<long long>(runLen)) {
                rebalanceAll = true;
                break;
            }
            for (size_t k = 0; k < runLen; ++k) {
                finalValues[runStart + k] = *prevValue + span * static_cast<long long>(k + 1) / static_cast<long long>(runLen + 1);
            }
        } else if (prevValue && !nextValue) {
            ...` },
  choices: [
    `⟦[1000, 3000, 3333, 3666, 4000]⟧`,
    `⟦[0, 1000, 2000, 3000, 4000]⟧`,
    `⟦[1000, 3000, 2000, 2500, 4000]⟧`,
    `⟦[1000, 1500, 2000, 3000, 4000]⟧`,
  ],
  answer: [0],
  exp: `手順は「旧値を**そのまま使える最大の部分**を探し、残りだけ値を振り直す」です。

1. 旧値のある要素 ⟦[1000, 3000, 2000, 4000]⟧ の**最長増加部分列（LIS）**を求める。長さ 3 のものは ⟦1000 → 3000 → 4000⟧（2000 を使う ⟦1000 → 2000 → 4000⟧ も長さ 3 だが、比較が ⟦>⟧ なので先に見つかった方が残る）
2. LIS に入った 1000・3000・4000 は値を変えない
3. 残りの連続部分（2000 だった要素と新規）は、前後の確定値 3000 と 4000 の間に等間隔で入れる。間の幅 1000 を 3 等分して **3333、3666**

前後の差が足りない（⟦span <= runLen⟧）ときだけ、そのグループ全体を 0, 1000, 2000… と等間隔に振り直します。

LIS は O(n²) の動的計画法で求めていますが、兄弟の数はそれほど多くないので実用上問題ありません（O(n log n) の方法もあります）。`,
  refs: [
    ['KE/Scene/SceneFileIO.cpp', 52, '⟦AssignSiblingIndices⟧'],
    ['KE/Scene/SceneFileIO.cpp', 23, '⟦kSiblingIndexGap = 1000⟧'],
  ],
},
{
  id: 'scene-04', cat: 'scene', lv: 2, type: 'single',
  q: `前の問題のように、⟦siblingIndex⟧ を 1000 刻みにしたり、LIS で「変えなくてよい値」を残したりしている目的はどれですか。`,
  choices: [
    `オブジェクトを1つ移動・追加しただけなら、そのオブジェクトの値だけが変わり、ほかの兄弟のファイルは書き換わらない。Git の差分やコンフリクトを、実際に変更したオブジェクトに限定できる`,
    `並べ替えにかかる計算時間を O(n) に抑えるため`,
    `1000 個までの兄弟オブジェクトしか持てないように制限するため`,
    `読み込み時に siblingIndex を二分探索するため`,
  ],
  answer: [0],
  exp: `フォルダ形式のシーンでは1オブジェクト＝1ファイルなので（scene-05）、並び順を 0, 1, 2… の連番で持つと、先頭に1つ挿入しただけで**後ろの全オブジェクトのファイル**が変わってしまいます。複数人で同じシーンを編集すると、無関係なファイルでコンフリクトが起きます。

間隔を空けておけば、間に値を割り込ませるだけで済みます。さらに LIS で「旧値のまま並び順を表せる最大の集合」を残すので、変わるのは本当に移動したオブジェクトだけになります。ファイル保存の形式をバージョン管理しやすいように設計している例です。`,
  refs: [
    ['KE/Scene/SceneFileIO.cpp', 20, '間隔を空ける理由のコメント'],
  ],
},
{
  id: 'scene-05', cat: 'scene', lv: 2, type: 'multi',
  q: `シーンファイルの保存形式について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Scene/SceneFileIO.cpp', line: 187, src: R`
⊘    // 保存の都度Objects/を丸ごと作り直す。nlohmann::jsonはキーをアルファベット順にdumpするため
⊘    // 内容が同じオブジェクトは毎回バイト単位で同一のファイルになり、Git上は実際に変更された
⊘    // オブジェクトのみが差分として現れる（削除済みオブジェクトのフォルダも確実に消える）
    std::error_code ec;
    std::filesystem::remove_all(Utf8StringToPath(objectsDir), ec);` },
  choices: [
    `パスが ⟦.scene⟧ で終わるとフォルダ形式になり、⟦Objects/<UUID>/object.json⟧ のように1オブジェクトずつ別のファイルになる`,
    `JSON のキーが必ずアルファベット順に出力されるので、内容が変わっていないオブジェクトは毎回バイト単位で同じファイルになる`,
    `パスが ⟦.json⟧ なら、従来どおりの1ファイル形式で保存する`,
    `保存のときは変更のあったオブジェクトのファイルだけを書き換え、⟦Objects/⟧ フォルダ自体は消さない`,
    `オブジェクトの並び順は、フォルダ名に付けた連番で表す`,
  ],
  answer: [0, 1, 2],
  exp: `- 形式はパスの末尾で自動判別します。どちらも ⟦Scene::SaveToJSON()⟧ の出力をそのまま渡せます
- nlohmann::json の既定のオブジェクト型は ⟦std::map⟧ で、キーがソートされた順に出力されます。そのため、⟦Objects/⟧ を**毎回丸ごと消して作り直しても**、変更の無いファイルは中身が同じになり、Git から見れば変更無しです
- 丸ごと作り直すので、削除したオブジェクトのフォルダが残る心配もありません
- 並び順はフォルダ名ではなく、JSON の中の ⟦siblingIndex⟧ で表します（scene-03）`,
  refs: [
    ['KE/Scene/SceneFileIO.h', 8, '形式の自動判別'],
    ['KE/Scene/SceneFileIO.cpp', 191, '⟦Objects/⟧ の作り直し'],
  ],
},
{
  id: 'scene-06', cat: 'scene', lv: 2, type: 'single',
  q: `3つのコマンドからなる ⟦CompositeCommand⟧ を実行したところ、2つ目のコマンドが**途中まで変更を加えてから**失敗しました。その後どうなりますか。`,
  code: { file: 'KE/Scene/Editor/SceneEditorCommands.cpp', line: 262, src: R`
bool CompositeCommand::Execute(SceneEditorContext *context) {
    if (!context) return false;
    std::fill(applied_.begin(), applied_.end(), false);
    for (size_t i = 0; i < commands_.size(); ++i) {
        if (!commands_[i]->Execute(context)) {
            applied_[i] = commands_[i]->HasAppliedChanges();
⊘            // 成功済みの操作を逆順で取り消す。取り消し失敗分は履歴から再試行できる。
            Undo(context);
            return false;
        }
        applied_[i] = true;
    }
    return true;
}
bool CompositeCommand::Undo(SceneEditorContext *context) {
    if (!context) return false;
    for (size_t i = commands_.size(); i > 0; --i) {
        if (!applied_[i - 1]) continue;
⊘        // 依存する先行操作を壊さないよう、失敗した時点で停止する。
        if (!commands_[i - 1]->Undo(context)) return false;
        applied_[i - 1] = false;
    }
    return true;
}` },
  choices: [
    `2つ目（途中まで適用された分）→ 1つ目の順に Undo して元に戻し、⟦false⟧ を返す。3つ目は実行されない。途中で Undo に失敗したら、そこで止める`,
    `1つ目 → 2つ目の順に Undo する`,
    `失敗した2つ目は飛ばして、3つ目を実行する`,
    `1つ目の変更はそのまま残し、⟦false⟧ だけ返す`,
  ],
  answer: [0],
  exp: `複数の操作を「全部成功するか、全部取り消すか」のどちらかにする（トランザクションのような）仕組みです。

- 失敗したコマンドでも、⟦HasAppliedChanges()⟧ が true なら「一部が適用済み」として Undo の対象にする
- 取り消しは**実行と逆の順番**。後の操作は前の操作の結果に依存していることが多いため（例: オブジェクトを作る → そのオブジェクトにコンポーネントを付ける）
- 取り消しに失敗したら、それより前の操作を取り消すと依存関係が壊れる恐れがあるので、そこで止める。⟦applied_⟧ が残っているので、後で履歴から再試行できる

コマンドパターン（各操作が ⟦Execute⟧ と ⟦Undo⟧ を持つ）を組み合わせて、複合操作を1つの Undo 単位にしています。`,
  refs: [
    ['KE/Scene/Editor/SceneEditorCommands.cpp', 262, '⟦CompositeCommand::Execute⟧'],
    ['KE/Scene/Editor/SceneEditorCommands.cpp', 276, '⟦CompositeCommand::Undo⟧'],
    ['KE/Scene/Editor/SceneEditorCommands.h', 20, '⟦IEditorCommand⟧'],
  ],
},
{
  id: 'scene-07', cat: 'scene', lv: 1, type: 'single',
  q: `Undo の履歴が 128 件（上限）たまった状態で、さらに新しい操作を行いました。Undo 履歴と Redo 履歴はどうなりますか。`,
  code: { file: 'KE/Scene/Editor/SceneEditorCommands.cpp', line: 346, src: R`
void SceneEditorCommands::PushToUndoStack(std::unique_ptr<IEditorCommand> command) {
    auto &undoStack = GetActiveUndoStack();
    undoStack.push_back(std::move(command));
    if (undoStack.size() > kMaxHistory) {
        undoStack.erase(undoStack.begin());
    }
    GetActiveRedoStack().clear();
}` },
  choices: [
    `新しい操作が追加され、最も古い操作が捨てられて 128 件のまま。Redo 履歴は空になる`,
    `新しい操作は履歴に入らず、128 件のまま。Redo 履歴は残る`,
    `履歴は 129 件になり、上限は警告を出すだけ`,
    `履歴がすべて消えて、新しい操作の 1 件だけになる`,
  ],
  answer: [0],
  exp: `- 上限を超えたら先頭（最も古い操作）を ⟦erase⟧ します
- 新しい操作をしたら **Redo 履歴は消えます**。Undo した後に別の操作をすると「やり直し」の前提（Undo する前の状態）が無くなるため、一般的なエディターと同じ動きです

履歴は ⟦vector⟧ なので先頭の ⟦erase⟧ は O(n) ですが、n は最大 128 なので問題になりません。数が多いなら ⟦std::deque⟧ やリングバッファを使う方法もあります。`,
  refs: [
    ['KE/Scene/Editor/SceneEditorCommands.cpp', 346, '⟦PushToUndoStack⟧'],
    ['KE/Scene/Editor/SceneEditorCommands.h', 403, '⟦kMaxHistory = 128⟧'],
  ],
},
{
  id: 'scene-08', cat: 'scene', lv: 2, type: 'single',
  q: `エディターでゲームを再生（Play）している間に行った編集操作の Undo 履歴は、どのように扱われますか。`,
  code: { file: 'KE/Scene/Editor/SceneEditorCommands.h', line: 381, src: R`
⊘    /// @brief 再生セッションを開始する（以後のコマンドは再生用の一時履歴へ積まれる）
    void BeginPlaySession() {
        if (isPlaySession_) return;
        isPlaySession_ = true;
        playUndoStack_.clear();
        playRedoStack_.clear();
    }
⊘    /// @brief 再生セッションを終了し、再生中に積まれたコマンドを破棄する（編集時の履歴へ戻る）
    void EndPlaySession() {
        if (!isPlaySession_) return;
        isPlaySession_ = false;
        playUndoStack_.clear();
        playRedoStack_.clear();
    }` },
  choices: [
    `再生中は専用の一時履歴に積まれ、再生を止めると破棄される。編集時の履歴はそのまま残るので、停止後は再生前の続きから Undo できる。再生中に編集時の操作を Undo してシーンを壊すこともない`,
    `再生中の操作も編集時の履歴に積まれ、停止後に Undo できる`,
    `再生中は Undo・Redo が使えない`,
    `再生を止めると、再生中の操作がすべて自動で Undo される`,
  ],
  answer: [0],
  exp: `再生中のシーンは停止時に再生前の状態へ作り直されるので、再生中の編集は停止とともに無意味になります。それを編集時の履歴に混ぜると、停止後に「存在しない操作」を Undo しようとしてしまいます。

そこで ⟦GetActiveUndoStack()⟧ ／ ⟦GetActiveRedoStack()⟧ が、再生中は一時履歴、それ以外は編集時の履歴を返すように切り替えています（scene-07 のコードもこの関数を通している）。`,
  refs: [
    ['KE/Scene/Editor/SceneEditorCommands.h', 381, '再生セッションの開始と終了'],
  ],
},
]);
