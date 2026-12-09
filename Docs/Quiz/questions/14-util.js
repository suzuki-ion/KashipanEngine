// ユーティリティとアルゴリズム
QUIZ.add([
{
  id: 'util-01', cat: 'util', lv: 1, type: 'single',
  q: `⟦Plugin::ThreadPool⟧ が作るワーカースレッドの数は、論理コアが 8 の PC と、⟦std::thread::hardware_concurrency()⟧ が 0（取得できない）を返す環境で、それぞれいくつですか。`,
  code: { file: 'KE/Utilities/Plugin/Thread/ThreadPool.cpp', line: 4, src: R`
Plugin::ThreadPool::ThreadPool() {
	size_t threadCount = std::thread::hardware_concurrency();

	if (threadCount > 1) {
		threadCount -= 1; // メインスレッドを残す
	} else {
		threadCount = 1; // 最低1スレッドは確保
	}
	for (size_t i = 0; i < threadCount; ++i) {
		workers_.emplace_back(std::make_unique<ThreadWorker>());
	}
}` },
  choices: [`7 と 1`, `8 と 0`, `7 と 0`, `8 と 1`],
  answer: [0],
  exp: `メインスレッド（ゲームループ）のぶんとしてコアを1つ残し、残りをワーカーにします。⟦hardware_concurrency()⟧ は値を決められないとき 0 を返す仕様なので、その場合も最低 1 本は作ります。

各ワーカーは起動時に COM を MTA で初期化しており、テクスチャのデコード（WIC）や音声のデコード（Media Foundation）をワーカー上で実行できます。タスクは「空いている最初のワーカー」に1つずつ渡す方式で、ワーカーごとのキューは持ちません（⟦AddTask⟧ は空きが無ければ false を返す）。`,
  refs: [
    ['KE/Utilities/Plugin/Thread/ThreadPool.cpp', 4, 'コンストラクタ'],
    ['KE/Utilities/Plugin/Thread/ThreadPool.cpp', 17, '⟦AddTask⟧（空いているワーカーへ）'],
    ['KE/Utilities/Plugin/Thread/ThreadWorker.cpp', 13, 'ワーカーの COM 初期化'],
  ],
},
{
  id: 'util-02', cat: 'util', lv: 2, type: 'multi',
  q: `⟦PriorityTaskDispatcher⟧ について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', line: 12, src: R`
void Plugin::PriorityTaskDispatcher::AddTask(const std::function<void()>& task, int priority) {
	KashipanEngine::LogScope scope;

⊘	// 待ち行列は常に優先度順に並んでいるため、全体をソートし直さずに挿入位置だけを二分探索する。
⊘	// upper_boundは「同じ優先度の最後の要素の後ろ」を返すので、同じ優先度のタスクは追加順に並ぶ
⊘	// （std::sortは安定ではなく、同じ優先度の順番が入れ替わることがあった）
	const auto insertPos = std::upper_bound(tasks_.begin(), tasks_.end(), priority,
		[](int value, const Task& element) {
			return value < element.priority;
		});
	tasks_.insert(insertPos, Task{ task, priority });
}

void Plugin::PriorityTaskDispatcher::ExecuteTasks() {
	KashipanEngine::LogScope scope;

	while (!tasks_.empty() && hasIdleWorker_()) {
		// 最も優先度の高いタスクを取得
		Task task = std::move(tasks_.front());
		tasks_.pop_front();
⊘		// タスクを追加（渡せなかった場合は失わないよう先頭に戻して、次の呼び出しで再試行する）
		if (!addTaskFunc_(task.func)) {
			tasks_.push_front(std::move(task));
			break;
		}
	}
}` },
  choices: [
    `優先度の数値が小さいほど先にワーカーへ渡される`,
    `追加するときは挿入位置を二分探索して入れるだけで、全体をソートし直さない`,
    `空いているワーカーがある間だけ、先頭から順にワーカーへ渡す。空きが無くなったら残りは次の ⟦ExecuteTasks⟧ まで待つ`,
    `優先度が同じタスクは、追加した順番にワーカーへ渡される`,
    `二分ヒープ（⟦std::priority_queue⟧）で管理しているので、追加は O(log n)`,
    `待ち行列はミューテックスで守られているので、どのスレッドから ⟦AddTask⟧ してもよい`,
  ],
  answer: [0, 1, 2, 3],
  exp: `- 待ち行列（⟦std::deque<Task>⟧）は常に優先度の昇順に並んでいて、小さい値が先頭＝高優先です
- ⟦std::upper_bound⟧ は「同じ優先度の最後の要素の後ろ」を返すので、同じ優先度のタスクは追加順（先入れ先出し）に並びます。探索は O(log n)、途中への挿入は要素の移動で O(n) です
- 取り出しは先頭の ⟦pop_front⟧ で O(1)。ワーカーに渡せなかったタスクは ⟦push_front⟧ で先頭に戻します
- ヒープではなく、並んだ列への挿入です
- ロックは無いので、メインスレッドからだけ使う前提です

以前は追加のたびに ⟦vector⟧ 全体を ⟦std::sort⟧（安定ではない）し、先頭を ⟦erase⟧（O(n)）していました。このときの問題と改善案は「コードレビュー」カテゴリで扱っています。`,
  refs: [
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', 12, '⟦AddTask⟧'],
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.cpp', 25, '⟦ExecuteTasks⟧'],
    ['KE/Utilities/Plugin/Thread/PriorityTaskDispatcher.h', 41, '⟦std::deque<Task> tasks_⟧'],
  ],
},
{
  id: 'util-03', cat: 'util', lv: 2, type: 'single',
  q: `⟦RunParallelAndWait⟧ は、すべてのタスクを投入した後、完了するまで ⟦executeAsyncTasks()⟧ を呼びながら 200µs ずつ眠って待ちます。単に眠って待つだけでなく ⟦executeAsyncTasks()⟧ を呼び続ける理由はどれですか。`,
  code: { file: 'KE/Utilities/Plugin/Plugins.h', line: 26, src: R`
	inline void RunParallelAndWait(size_t count, const std::function<void(size_t)>& taskForIndex, int priority = 0) {
		if (count == 0) return;

		std::atomic<size_t> remaining{ count };
		// 最初に発生した例外。全タスクの完了後に呼び出し元へ再送出する
		std::mutex exceptionMutex;
		std::exception_ptr firstException;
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

⊘		// タスクディスパッチャは空いたワーカーへ随時流し込む方式のため、
⊘		// 全タスク完了までexecuteAsyncTasksを呼び続けてポーリングする
		while (remaining.load(std::memory_order_acquire) != 0) {
			executeAsyncTasks();
			std::this_thread::sleep_for(std::chrono::microseconds(200));
		}

		// 全タスクが完了しており（acquireで書き込みも見えている）、ここで例外を書き換えるスレッドは無い
		if (firstException) {
			std::rethrow_exception(firstException);
		}
	}` },
  choices: [
    `ディスパッチャはワーカーが空いているときしかタスクを渡さないので、ワーカー数より多いタスクは待ち行列に残る。誰かが ⟦ExecuteTasks⟧ を呼ばないと残りのタスクがワーカーに渡らず、永遠に終わらない`,
    `⟦executeAsyncTasks()⟧ を呼ぶと、メインスレッドでもタスクが1つ実行されるため`,
    `⟦executeAsyncTasks()⟧ を呼ばないと、⟦remaining⟧ のアトミック操作が反映されないため`,
    `眠っている間に OS がスレッドを止めないようにするため`,
  ],
  answer: [0],
  exp: `「投入」と「ワーカーへの受け渡し」が分かれているのがポイントです。⟦addAsyncTask⟧ はディスパッチャの待ち行列に積むだけで、ワーカーに渡すのは ⟦executeAsyncTasks⟧（⟦ExecuteTasks⟧）です。ワーカーは1度に1タスクしか持てないので、ワーカー数を超える分は、誰かが受け渡しを呼び続けない限り進みません。

ほかにも注意点があります。

- ラムダは ⟦taskForIndex⟧ や ⟦remaining⟧ などを**参照でキャプチャ**しているので、全タスクが終わるまでこの関数から戻ってはいけない（だから完了を待っている）
- 完了カウンタは acq_rel ／ acquire の順序付きで更新・読み取りしているので、タスク内の書き込みは、待ち終わった後のメインスレッドから見える
- ⟦taskForIndex⟧ が例外を投げても完了カウンタは必ず減らし、全タスクの完了後に最初の例外を呼び出し元のスレッドで投げ直す（以前はこの対応が無かった。「コードレビュー」カテゴリで扱っています）
- ディスパッチャにロックが無いので、メインスレッドから呼ぶ前提`,
  refs: [
    ['KE/Utilities/Plugin/Plugins.h', 26, '⟦RunParallelAndWait⟧'],
  ],
},
{
  id: 'util-04', cat: 'util', lv: 3, type: 'multi',
  q: `⟦WaveFunctionCollapse::Solve⟧（タイルの隣接ルールから配置を決める手続き生成）の実装について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Utilities/WaveFunctionCollapse.cpp', line: 199, src: R`
            std::vector<std::uint32_t> allowed;
            for (std::uint32_t candidate : possibilities[x][y][z]) {
                const auto &connections = connectionIndices[candidate][dir];
                allowed.insert(allowed.end(), connections.begin(), connections.end());
            }
            std::sort(allowed.begin(), allowed.end());
            allowed.erase(std::unique(allowed.begin(), allowed.end()), allowed.end());

            auto &neighborPossibilities = possibilities[static_cast<std::size_t>(nx)][static_cast<std::size_t>(ny)][static_cast<std::size_t>(nz)];
            std::vector<std::uint32_t> filtered;
            filtered.reserve(neighborPossibilities.size());
            std::set_intersection(neighborPossibilities.begin(), neighborPossibilities.end(),
                allowed.begin(), allowed.end(), std::back_inserter(filtered));

            if (filtered.size() == neighborPossibilities.size()) {
                continue;
            }
            if (filtered.empty()) {
                return false; ⊘// 矛盾（候補が0件になった）
            }
            neighborPossibilities = std::move(filtered);
            queue.push_back({ static_cast<std::uint32_t>(nx), static_cast<std::uint32_t>(ny), static_cast<std::uint32_t>(nz) });` },
  choices: [
    `次に確定させるセルは、候補が2つ以上残っているセルのうち候補数が最も少ないもの。同数のセルが複数あれば乱数で選ぶ`,
    `確定させるタイルは、残っている候補から重み無しの一様乱数で選ぶ`,
    `制約の伝播はキュー（幅優先）で行い、隣のセルの候補を「許される候補の集合」との積集合（⟦set_intersection⟧）で絞る`,
    `候補が 0 個のセルが出たら false を返して終わる（バックトラックはしない）`,
    `次のセルは、タイルの出現頻度で重み付けしたシャノンエントロピーが最小のものを選ぶ`,
    `矛盾が起きたら、直前の選択を取り消して別の候補を試す`,
  ],
  answer: [0, 1, 2, 3],
  exp: `Wave Function Collapse の基本的な流れは「最も候補の少ないセルを確定 → 制約を伝播」の繰り返しです。

- **セルの選択**: 候補数が最小のセル（実質「最小エントロピー」の単純版）。同点は乱数で選ぶ。開始位置が指定されていれば、最初だけそこを使う
- **タイルの選択**: ⟦uniform_int_distribution⟧ による一様乱数。タイルごとの出現しやすさ（重み）は無い
- **伝播**: 変化したセルから4〜6方向の隣を調べ、隣の候補を「このセルの候補のどれかと隣り合えるタイル」に絞る。変化があった隣をキューに積む。候補を常にソート済みに保っているので積集合が O(n) で取れる
- **矛盾**: false を返すだけ。再試行（シードを変えてやり直すなど）は呼び出し側の責任

重み付きエントロピーやバックトラックは、より高度な WFC の実装で使われる手法です。`,
  refs: [
    ['KE/Utilities/WaveFunctionCollapse.cpp', 115, '⟦Solve⟧'],
    ['KE/Utilities/WaveFunctionCollapse.cpp', 186, '伝播 ⟦propagateFrom⟧'],
    ['KE/Utilities/WaveFunctionCollapse.cpp', 245, '候補数が最小のセルを探す'],
    ['KE/Utilities/WaveFunctionCollapse.cpp', 274, 'タイルを一様乱数で選ぶ'],
  ],
},
{
  id: 'util-05', cat: 'util', lv: 2, type: 'multi',
  q: `⟦PerlinNoise⟧ の実装について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Utilities/MathUtils/PerlinNoise.cpp', line: 9, src: R`
PerlinNoise::PerlinNoise(uint32_t seed) {
    perm_.resize(512);
    std::vector<int> p(256);
    std::iota(p.begin(), p.end(), 0);
    std::mt19937 engine(seed);
    std::shuffle(p.begin(), p.end(), engine);
    for (int i = 0; i < 256; ++i) {
        perm_[i] = p[i];
        perm_[i + 256] = p[i];
    }
}

int PerlinNoise::FastFloor(float x) {
    int xi = static_cast<int>(x);
    return (x < xi) ? (xi - 1) : xi;
}

float PerlinNoise::Fade(float t) {
⊘    // 6t^5 - 15t^4 + 10t^3
    return t * t * t * (t * (t * 6 - 15) + 10);
}` },
  choices: [
    `0〜255 をシードで並べ替えた置換表を 2 回並べて 512 にしているので、⟦perm[perm[X] + Y]⟧ のように足し合わせた添字でも範囲外にならない`,
    `補間の重みに ⟦6t⁵ − 15t⁴ + 10t³⟧ を使い、格子の境目で 1 階微分も 2 階微分も 0 になる（なめらかにつながる）`,
    `⟦FastFloor⟧ は、負の数でも正しく切り捨てる（例: −1.5 → −2）`,
    `出力は常に 0〜1 の範囲になる`,
    `格子点（整数座標）で最大値 1 を取る`,
  ],
  answer: [0, 1, 2],
  exp: `- 置換表の値は 0〜255 なので、⟦perm[X] + Y⟧ は最大 510。2 倍の長さにしておけば剰余計算が不要です
- フェード関数 ⟦6t⁵ − 15t⁴ + 10t³⟧ は Ken Perlin の改良版（Improved Noise）で使われたもの。古い ⟦3t² − 2t³⟧ だと 2 階微分が不連続になり、法線などに模様が出ます
- ⟦static_cast<int>⟧ は 0 方向への切り捨てなので、−1.5 は −1 になってしまいます。⟦x < xi⟧ なら 1 引いて正しい切り捨てにしています。⟦std::floor⟧ より速いことが多い書き方です
- 勾配ノイズなので、**格子点では値が 0** になります（格子点からの距離ベクトルが 0 だから）。値の範囲はおおよそ −1〜1 で、0〜1 ではありません

⟦FractalNoise⟧ は、周波数を lacunarity 倍・振幅を persistence 倍しながらオクターブを重ね、振幅の合計で割って正規化します。`,
  refs: [
    ['KE/Utilities/MathUtils/PerlinNoise.cpp', 9, '置換表'],
    ['KE/Utilities/MathUtils/PerlinNoise.cpp', 26, '⟦Fade⟧'],
    ['KE/Utilities/MathUtils/PerlinNoise.cpp', 35, '⟦Grad⟧（勾配の選択）'],
    ['KE/Utilities/MathUtils/FractalNoise.cpp', 10, 'オクターブの重ね合わせ'],
  ],
},
{
  id: 'util-06', cat: 'util', lv: 1, type: 'single',
  q: `⟦FractalNoise::GetValue⟧ を octaves = 3、persistence = 0.5 で呼んだとき、合計した値を割る「振幅の合計（⟦maxAmp⟧）」はいくつですか。`,
  code: { file: 'KE/Utilities/MathUtils/FractalNoise.cpp', line: 10, src: R`
float FractalNoise::GetValue(float x, float y, float z, int octaves, float lacunarity, float persistence) const {
    float amplitude = 1.0f;
    float frequency = 1.0f;
    float sum = 0.0f;
    float maxAmp = 0.0f;

    for (int i = 0; i < octaves; ++i) {
        sum += amplitude * pn_.GetValue(x * frequency, y * frequency, z * frequency);
        maxAmp += amplitude;
        amplitude *= persistence;
        frequency *= lacunarity;
    }

    if (maxAmp == 0.0f) return 0.0f;
    return sum / maxAmp;
}` },
  choices: [`1.75`, `3`, `1.5`, `0.875`],
  answer: [0],
  exp: `振幅は 1 → 0.5 → 0.25 と persistence 倍ずつ小さくなるので、合計は 1 + 0.5 + 0.25 = **1.75** です。

合計で割ることで、オクターブ数を増やしても出力の範囲が元のノイズとほぼ同じに保たれます。lacunarity（周波数の倍率、ふつう 2）はオクターブごとに細かさを増やし、persistence（振幅の倍率、ふつう 0.5）は細かい成分ほど弱くします。`,
  refs: [
    ['KE/Utilities/MathUtils/FractalNoise.cpp', 10, '⟦FractalNoise::GetValue⟧'],
  ],
},
{
  id: 'util-07', cat: 'util', lv: 1, type: 'single',
  q: `表示言語が ja-JP のとき、ja-JP にも en-US にも無い翻訳キー ⟦"menu.unknown"⟧ を ⟦GetTranslationText⟧ で引くと、何が返りますか。`,
  choices: [
    `キーの文字列 ⟦"menu.unknown"⟧ そのもの`,
    `空文字列`,
    `例外 ⟦std::out_of_range⟧ が投げられる`,
    `⟦"???"⟧ のような固定の文字列`,
  ],
  answer: [0],
  exp: `探す順番は **指定した言語 → en-US（⟦kFallbackLanguageCode⟧）→ キーそのもの** です。

- 翻訳が追いついていない言語でも、英語があれば英語で表示される
- 英語にも無ければキーがそのまま画面に出るので、キーの打ち間違いや翻訳漏れに気付ける

また、翻訳はエンジン共通（⟦EngineData/Locales⟧ など）とプロジェクト固有（⟦Assets/Locales⟧）の2層になっていて、⟦RebuildMergedTranslations⟧ が共通の上にプロジェクト側を重ねます。同じキーは**プロジェクト側が優先**されるので、ゲームごとにエンジンの文言を差し替えられます。`,
  refs: [
    ['KE/Utilities/Translation.cpp', 253, '⟦GetTranslationText⟧'],
    ['KE/Utilities/Translation.h', 21, '⟦kFallbackLanguageCode = "en-US"⟧'],
    ['KE/Utilities/Translation.cpp', 32, '2層の翻訳の合成'],
  ],
},
{
  id: 'util-08', cat: 'util', lv: 2, type: 'single',
  q: `⟦UUID128⟧ が生成する文字列の形式として、正しいものはどれですか（x は 16 進数 1 桁）。`,
  code: { file: 'KE/Utilities/UUID128.h', line: 32, src: R`
    void InitUUID() {
        std::mt19937_64 &gen = GetGenerator();
        std::uniform_int_distribution<int> dis(0, 15);
        std::uniform_int_distribution<int> dis2(8, 11);

        std::stringstream ss;
        ss << std::hex << std::setfill('0');

        for (int i = 0; i < 8; i++) ss << dis(gen);
        ss << "-";
        for (int i = 0; i < 4; i++) ss << dis(gen);
        ss << "-4"; ⊘// バージョン4を指定
        for (int i = 0; i < 3; i++) ss << dis(gen);
        ss << "-";
        ss << dis2(gen); ⊘// バリアントを指定
        for (int i = 0; i < 3; i++) ss << dis(gen);
        ss << "-";
        for (int i = 0; i < 12; i++) ss << dis(gen);` },
  choices: [
    `⟦xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx⟧（y は 8・9・a・b のどれか）`,
    `⟦xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx⟧（すべてランダム）`,
    `⟦4xxxxxxx-xxxx-xxxx-8xxx-xxxxxxxxxxxx⟧`,
    `⟦xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx⟧（区切り無しの 32 桁）`,
  ],
  answer: [0],
  exp: `RFC 4122 の**バージョン 4（ランダム）UUID** の形式です。

- 3 つ目のブロックの先頭は、バージョンを表す ⟦4⟧ に固定
- 4 つ目のブロックの先頭は、バリアントを表す 2 進数 ⟦10xx⟧、つまり 8〜b（⟦dis2(8, 11)⟧）

ランダムなのは 122 ビットで、衝突の確率は実用上無視できます。シーンの各オブジェクトはこの UUID で識別され（ComponentRef、フォルダ形式の保存）、文字列は上位・下位 64 ビットの整数にも変換して持っています。

乱数生成器は ⟦GetGenerator()⟧ が返す ⟦thread_local⟧ の ⟦mt19937_64⟧ で、スレッドごとに1つあり、⟦std::seed_seq⟧ に ⟦random_device⟧ の値を8回分入れて初期化しています。以前は関数内の ⟦static⟧ で全スレッドが共有し、種も32ビット1回分だけでした（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Utilities/UUID128.h', 32, '⟦InitUUID⟧'],
    ['KE/Utilities/UUID128.h', 23, '⟦GetGenerator⟧（スレッドごとの生成器）'],
  ],
},
{
  id: 'util-09', cat: 'util', lv: 2, type: 'single',
  q: `プロジェクトルートが ⟦C:/Games/MyGame⟧ のとき、⟦ProjectPaths::ToLogical("C:/Games/Other/a.png")⟧ は何を返しますか。`,
  code: { file: 'KE/Core/ProjectPaths.cpp', line: 274, src: R`
std::string ProjectPaths::ToLogical(const std::string &physicalPath) {
    if (physicalPath.empty()) return physicalPath;

    const std::string normalized = NormalizeSeparators(physicalPath);
    if (sProjectRoot.empty()) return normalized;

    std::error_code ec;
    const auto relative = std::filesystem::relative(
        Utf8StringToPath(normalized), Utf8StringToPath(sProjectRoot), ec);
    if (ec) return normalized;

    const std::string relativeString = NormalizeSeparators(PathToUtf8String(relative));
⊘    // プロジェクトの外を指している場合は論理パスへ変換できないため、そのまま返す
    if (relativeString.rfind("..", 0) == 0) return normalized;

    return relativeString;
}` },
  choices: [
    `⟦"C:/Games/Other/a.png"⟧（プロジェクトの外なので、そのまま返す）`,
    `⟦"../Other/a.png"⟧`,
    `⟦"Other/a.png"⟧`,
    `空文字列`,
  ],
  answer: [0],
  exp: `⟦std::filesystem::relative⟧ の結果は ⟦"../Other/a.png"⟧ で ⟦..⟧ から始まるので、「プロジェクトの外」と判断して元のパスを返します。

論理パス（プロジェクトルートからの相対パス）と物理パス（絶対パス）を分けているのは、

- シーンやマテリアルに保存するパスを、プロジェクトのフォルダを移動・コピーしても壊れない形にする
- 各 Manager の中では同じ論理パスでアセットを識別でき、プロジェクトを切り替えても値が変わらない

ためです。逆の ⟦ToPhysical⟧ は、すでに絶対パスならそのまま返し、⟦"./Assets/..."⟧ の先頭の ⟦./⟧ も受け付けます。どちらも、すでに変換済みの値を渡されても壊れないように作られています。`,
  refs: [
    ['KE/Core/ProjectPaths.cpp', 274, '⟦ToLogical⟧'],
    ['KE/Core/ProjectPaths.cpp', 260, '⟦ToPhysical⟧'],
  ],
},
]);
