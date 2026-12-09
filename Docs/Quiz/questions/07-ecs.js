// オブジェクトとコンポーネント
QUIZ.add([
{
  id: 'ecs-01', cat: 'ecs', lv: 1, type: 'single',
  q: `⟦ChunkedPool<T, 256>⟧ で、通し番号 700 のスロットはどこにありますか。`,
  code: { file: 'KE/Objects/ChunkedPool.h', line: 80, src: R`
    using Slot = std::optional<T>;
    using Chunk = std::array<Slot, kChunkSize>;

    void EnsureChunk(size_t index) {
        size_t chunkIndex = index / kChunkSize;
        if (chunkIndex >= chunks_.size()) {
            chunks_.push_back(std::make_unique<Chunk>());
        }
    }

    Slot &SlotAt(size_t index) {
        return (*chunks_[index / kChunkSize])[index % kChunkSize];
    }` },
  choices: [
    `⟦chunks_[2]⟧ の 188 番目`,
    `⟦chunks_[2]⟧ の 700 番目`,
    `⟦chunks_[1]⟧ の 444 番目`,
    `⟦chunks_[3]⟧ の 188 番目`,
  ],
  answer: [0],
  exp: `700 / 256 = **2**（余り 700 − 512 = **188**）なので、3つ目のチャンク（⟦chunks_[2]⟧）の 188 番目です。

各スロットは ⟦std::optional<T>⟧ です。チャンクを確保した時点では空のままで、⟦Emplace⟧ のときに ⟦slot.emplace(args...)⟧ でその場に構築されます（ムーブやコピーは起きません）。逆にポインタから番号を引くために ⟦indexByPointer_⟧（⟦unordered_map<const T*, size_t>⟧）も持っています。`,
  refs: [
    ['KE/Objects/ChunkedPool.h', 90, '⟦SlotAt⟧'],
    ['KE/Objects/ChunkedPool.h', 35, '⟦Emplace⟧'],
  ],
},
{
  id: 'ecs-02', cat: 'ecs', lv: 2, type: 'single',
  q: `コンポーネントの格納に ⟦std::vector<T>⟧ ではなく ⟦ChunkedPool⟧（⟦std::vector<std::unique_ptr<std::array<std::optional<T>, 256>>>⟧）を使う一番の理由はどれですか。`,
  choices: [
    `一度配置した要素のアドレスが、プールが破棄されるまで変わらない。⟦vector<T>⟧ は容量が足りなくなると再確保で要素が移動し、他から持っているポインタがすべて無効になる`,
    `⟦vector<T>⟧ より要素を連続して並べられるので、キャッシュ効率が上がる`,
    `スレッドセーフになり、複数スレッドから同時に ⟦Emplace⟧ できる`,
    `要素数の上限が 256 に制限され、メモリ使用量を予測しやすい`,
  ],
  answer: [0],
  exp: `外側の ⟦vector⟧ が伸びて再確保されても、移動するのは**チャンクへのポインタ（unique_ptr）だけ**で、チャンクの中身は動きません。そのためシーンやほかのコンポーネントが持っているコンポーネントへの生ポインタは、そのコンポーネントが削除されるまで有効です。

- チャンク内は 256 個ずつ連続しているので、⟦std::list⟧ のように1つずつ確保する方法より局所性がよい
- 削除したスロットはフリーリスト（LIFO）に積んで再利用する
- 要素数の上限はなく、足りなくなればチャンクを追加する
- スレッドセーフではない

ただし「削除された後に同じアドレスが別の要素に再利用される」問題は残ります。それを解決するのが次の問題の ⟦ComponentRef⟧ です。`,
  refs: [
    ['KE/Objects/ChunkedPool.h', 10, '設計コメント（再配置されない）'],
    ['KE/Objects/ChunkedPool.h', 55, '⟦Remove⟧（スロットを再利用リストへ）'],
  ],
},
{
  id: 'ecs-03', cat: 'ecs', lv: 2, type: 'single',
  q: `別のコンポーネントへの参照を保存するとき、生ポインタではなく ⟦ComponentRef⟧（所有オブジェクトの UUID ＋ addedID）を使い、使う直前に ⟦SceneContext::ResolveComponent()⟧ でポインタに直します。生ポインタを保存したままにすると起こる問題はどれですか。`,
  code: { file: 'KE/Objects/ComponentRef.h', line: 11, src: R`
struct ComponentRef {
    ...
    UUID128 ownerObjectID;
    size_t addedID = MAXSIZE_T;

    bool IsValid() const { return ownerObjectID.IsValid() && addedID != MAXSIZE_T; }
    ...
};` },
  choices: [
    `参照先が削除された後、同じスロット（同じアドレス）に別のコンポーネントが作られると、古いポインタが無関係なコンポーネントを指してしまい、ヌルチェックでは気付けない`,
    `プールの再確保でアドレスが変わり、ポインタが無効になる`,
    `生ポインタはシーンファイルに保存できるが、読み込みに時間がかかる`,
    `生ポインタだと、参照先のコンポーネントの Update が呼ばれなくなる`,
  ],
  answer: [0],
  exp: `ChunkedPool は削除したスロットを LIFO で再利用するので、「削除 → 新規作成」の直後には**同じアドレス**に別のコンポーネントが入ります。古いポインタは「無効な値」にはならず「別の有効なオブジェクト」を指すので、ヌルチェックや範囲チェックでは見つけられません（いわゆる ABA 問題）。

⟦ComponentRef⟧ は「どのオブジェクト（UUID）の、何番目に追加されたコンポーネント（addedID）か」で対象を表します。addedID はオブジェクトの中で追加順に振られ、**削除されても再利用されない**ので、削除済みのものを解決しようとすれば失敗として検出できます。

もう1つの利点として、UUID と番号はシーンファイルに保存でき、読み込み後も同じ対象を指せます（エディターから保存した addedID は ⟦RestoreEditorAddedID⟧ で復元します）。`,
  refs: [
    ['KE/Objects/ComponentRef.h', 11, '⟦ComponentRef⟧ とその説明コメント'],
    ['KE/Objects/EmptyObject.h', 386, '⟦RestoreEditorAddedID⟧'],
  ],
},
{
  id: 'ecs-04', cat: 'ecs', lv: 2, type: 'single',
  q: `⟦std::hash<ComponentRef>⟧ の ⟦0x9e3779b9⟧ という定数について正しいものはどれですか。`,
  code: { file: 'KE/Objects/ComponentRef.h', line: 34, src: R`
    std::size_t operator()(const KashipanEngine::ComponentRef &ref) const noexcept {
        std::size_t h1 = std::hash<KashipanEngine::UUID128>()(ref.ownerObjectID);
        std::size_t h2 = std::hash<size_t>()(ref.addedID);
        return h1 ^ (h2 + 0x9e3779b9 + (h1 << 6) + (h1 >> 2));
    }` },
  choices: [
    `2³² を黄金比で割った値（の整数部）で、ビットがほぼランダムに並んでいる。⟦boost::hash_combine⟧ と同じ形の式で、2つのハッシュを混ぜてビットを拡散させるために使う`,
    `大きな素数で、ハッシュテーブルのバケット数として使われる`,
    `UUID バージョン 4 を表すビットマスク`,
    `CRC32 の生成多項式`,
  ],
  answer: [0],
  exp: `0x9e3779b9 = ⌊2³² / φ⌋（φ は黄金比 ≈ 1.618）です。0 と 1 がほどよく混ざった定数を足すことで、⟦h2⟧ が 0 のような偏った値でも結果がばらつきます。

⟦(h1 << 6) + (h1 >> 2)⟧ は ⟦h1⟧ 自身のビットを上下にずらして混ぜる部分です。単純な ⟦h1 ^ h2⟧ では、⟦(a, b)⟧ と ⟦(b, a)⟧ が同じハッシュになり、同じ値どうしだと 0 になってしまいますが、この式なら順序が区別されます。

なお 64 ビット環境の ⟦size_t⟧ でも 32 ビットの定数をそのまま使っています。64 ビット版では 0x9e3779b97f4a7c15 を使う実装もあります。`,
  refs: [
    ['KE/Objects/ComponentRef.h', 37, 'ハッシュの合成'],
  ],
},
{
  id: 'ecs-05', cat: 'ecs', lv: 2, type: 'single',
  q: `コンポーネントの型 ID は次のように作られます。この ID の性質として正しいものはどれですか。`,
  code: { file: 'KE/Objects/IObjectComponent.h', line: 67, src: R`
    template<typename T>
    static size_t GetComponentTypeID() {
        static size_t typeID = sComponentTypeID++;
        return typeID;
    }` },
  choices: [
    `型ごとに、初めて呼ばれたときに連番が振られる。値は呼ばれた順番で決まり、ビルドや実行のたびに変わり得るので、セーブデータには型 ID ではなく型名を保存する必要がある`,
    `⟦typeid(T).hash_code()⟧ と同じ値なので、どのビルドでも同じになる`,
    `コンパイル時定数なので、テンプレート引数や ⟦switch⟧ の ⟦case⟧ に使える`,
    `DLL の境界をまたいでも、同じ型なら必ず同じ ID になる`,
  ],
  answer: [0],
  exp: `関数テンプレートは型ごとに別の関数として実体化されるので、その中の ⟦static⟧ 変数も**型ごとに1つ**です。初めて呼ばれたときに一度だけ ⟦sComponentTypeID++⟧ が評価され、以後は同じ値を返します。

- 連続した小さな整数なので、配列の添字やハッシュのキーとして速く扱える（コンポーネントプールのファクトリ表など）
- 呼ばれる順番は静的初期化の順番などで変わり得るため、**永続化には向かない**。シーンファイルは型名（⟦"BoxCollider"⟧ など）で保存し、⟦ComponentRegistry⟧ で型名から生成する
- 関数内 ⟦static⟧ の初期化自体はスレッドセーフだが、⟦sComponentTypeID⟧ は普通の ⟦size_t⟧ なので、**別々の型の初回呼び出しが複数スレッドで同時に起きると**同じ ID が振られる恐れがある。実際には起動時の静的初期化で登録されるので問題になりにくい`,
  refs: [
    ['KE/Objects/IObjectComponent.h', 47, '⟦sComponentTypeID⟧'],
    ['KE/Objects/IObjectComponent.h', 68, '⟦GetComponentTypeID⟧'],
  ],
},
{
  id: 'ecs-06', cat: 'ecs', lv: 3, type: 'single',
  q: `コンポーネントのコンストラクタを生成するマクロに、次の式があります。⟦hasFrameUpdate_⟧ は何を判定していますか。`,
  code: { file: 'KE/Objects/IObjectComponent.h', line: 208, src: R`
#define OBJECT_COMPONENT_CONSTRUCTOR(typeName, maxCount, initializeCode) \
    typeName() : IObjectComponent(#typeName, maxCount, GetComponentTypeID<typeName>()) { hasFrameUpdate_ = !std::is_same_v<decltype(&typeName::Update), void (IObjectComponent::*)()>; REGISTER_COMPONENT_OBJECT(typeName); initializeCode }` },
  choices: [
    `派生クラスが ⟦Update⟧ をオーバーライドしているか。していなければ ⟦&typeName::Update⟧ は基底の関数を指し、型が ⟦void (IObjectComponent::*)()⟧ になるので false になる`,
    `⟦Update⟧ が const メンバ関数かどうか`,
    `⟦Update⟧ が実行時に1回以上呼ばれたかどうか`,
    `⟦Update⟧ が仮想関数として宣言されているかどうか`,
  ],
  answer: [0],
  exp: `メンバ関数ポインタの**型**には「どのクラスのメンバか」が含まれます。

- 派生クラスで ⟦Update⟧ を定義している → ⟦&Derived::Update⟧ の型は ⟦void (Derived::*)()⟧
- 定義していない → 名前探索で基底の ⟦IObjectComponent::Update⟧ が見つかり、型は ⟦void (IObjectComponent::*)()⟧

この違いを ⟦std::is_same_v⟧ で比べることで、「Update を持たないコンポーネント」を**コンパイル時に**判別しています。持たないものは毎フレームの更新リストに入らないので、空の仮想関数呼び出しを省けます（ecs-07）。

同じマクロの中で ⟦REGISTER_COMPONENT_OBJECT⟧ も展開されています。ここではコンストラクタ内の ⟦static⟧ 変数になるので、最初に1つ作られたときに型の登録が行われます。`,
  refs: [
    ['KE/Objects/IObjectComponent.h', 208, '⟦OBJECT_COMPONENT_CONSTRUCTOR⟧'],
  ],
},
{
  id: 'ecs-07', cat: 'ecs', lv: 2, type: 'multi',
  q: `⟦EmptyObject::RegenerateUpdateComponentsList⟧ が作る「毎フレーム Update を呼ぶコンポーネントの一覧」について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Objects/EmptyObject.cpp', line: 448, src: R`
void EmptyObject::RegenerateUpdateComponentsList() {
    auto updated = std::make_shared<std::vector<UpdateComponentInfo>>();
    updated->reserve(components_.size());
    ...
    const bool hasBatchProcessedTypes = HasAnyBatchProcessedObjectComponentType();
    for (const auto &comp : components_) {
        if (!comp.first || !comp.first->IsLocallyActive(Passkey<EmptyObject>{}) || !comp.first->HasFrameUpdate(Passkey<EmptyObject>{})) continue;
⊘        // バッチ処理対象としてマークされた型は、個別Updateの対象から除外する
        if (hasBatchProcessedTypes && IsObjectComponentTypeIDBatchProcessed(comp.first->GetComponentTypeID())) continue;
        updated->push_back({ comp.second, comp.first->GetUpdatePriority(), comp.first });
    }
⊘    // 優先度->追加順の昇順でソート
    std::sort(updated->begin(), updated->end(),
        [](const UpdateComponentInfo &a, const UpdateComponentInfo &b) {
            if (a.priority != b.priority) return a.priority < b.priority;
            return a.addedID < b.addedID;
        });
    updateComponents_ = std::move(updated);
    updateListDirty_ = false;
}` },
  choices: [
    `非アクティブなコンポーネントは含まれない`,
    `⟦Update⟧ をオーバーライドしていない型は含まれない`,
    `バッチ処理対象として登録された型は、個別の Update の対象から外れる`,
    `優先度が同じなら、追加された順番（addedID の小さい順）に並ぶ`,
    `優先度の数値が大きいものから順に呼ばれる`,
    `一覧は毎フレーム必ず作り直される`,
  ],
  answer: [0, 1, 2, 3],
  exp: `- アクティブでないもの、⟦HasFrameUpdate⟧ が false のもの（ecs-06）、バッチ処理型は除外
- 並びは**優先度の小さい順**、同じなら addedID の小さい順。addedID は重複しないので、⟦std::sort⟧ でも順番は決定的になる
- 作り直すのは ⟦updateListDirty_⟧ が立ったとき（コンポーネントの追加・削除・有効化など）だけ。ただし、バッチ処理型が1つでも登録されていると毎フレーム作り直す実装になっている

一覧は ⟦shared_ptr⟧ で持っていて、⟦Update⟧ 側はそのコピー（スナップショット）を走査します（ecs-13）。`,
  refs: [
    ['KE/Objects/EmptyObject.cpp', 448, '⟦RegenerateUpdateComponentsList⟧'],
    ['KE/Objects/EmptyObject.cpp', 431, '作り直す条件'],
  ],
},
{
  id: 'ecs-08', cat: 'ecs', lv: 3, type: 'single',
  q: `⟦EmptyObject::IsActive()⟧ は、親をたどって「自分と祖先がすべてアクティブか」を判定し、結果をキャッシュしています。あるオブジェクトで ⟦SetActive⟧ や親の付け替えが起きたとき、**ほかのオブジェクトのキャッシュ**はどうなりますか。`,
  code: { file: 'KE/Objects/EmptyObject.cpp', line: 209, src: R`
bool EmptyObject::IsActive() const {
    const auto revision = activeStateRevision_.load(std::memory_order_relaxed);
    if (cachedActiveRevision_ == revision) return cachedEffectiveActive_;
    // 親の設定では循環参照や256を超える深さを拒否する。不正な旧データには上限付きで動的確保しない
    // 代替処理を使用し、このオブジェクトだけでなく経路全体をキャッシュする。
    std::array<const EmptyObject *, 258> path;
    size_t count = 0;
    const EmptyObject *current = this;
    bool active = true;
    while (current) {
        if (current->cachedActiveRevision_ == revision) { active = current->cachedEffectiveActive_; break; }
        if (count == path.size()) { active = false; break; }
        path[count++] = current;
        if (!current->isActive_) { active = false; break; }
        auto *transform = current->GetComponent<Transform>();
        // Transform::GetParentObject()はシーン内での生存確認済みポインタを返す。
        current = transform ? transform->GetParentObject() : nullptr;
    }
    while (count) {
        auto *object = path[--count];
        object->cachedEffectiveActive_ = active;
        object->cachedActiveRevision_ = revision;
    }
    return active;
}` },
  choices: [
    `全オブジェクト共通の世代番号（⟦static atomic⟧ の ⟦activeStateRevision_⟧）が1つ進むので、すべてのキャッシュがまとめて古くなる。次に ⟦IsActive()⟧ が呼ばれたとき、たどった経路上の祖先も含めて再計算・再キャッシュされる`,
    `変更されたオブジェクトの子孫を走査して、それぞれのキャッシュフラグを個別にクリアする`,
    `キャッシュは毎フレームの先頭で自動的に破棄されるので、そのフレームの間は古い値が返る`,
    `ほかのオブジェクトのキャッシュは影響を受けない`,
  ],
  answer: [0],
  exp: `各オブジェクトに「キャッシュを作った時点の世代番号」を持たせ、**全体の世代番号と一致するときだけキャッシュを使う**方式です。何かが変わったら全体の番号を ⟦fetch_add(1)⟧ するだけで、子孫を探して無効化する必要がありません（無効化は O(1)）。

再計算のときの工夫:

- 親をたどる途中で、**有効なキャッシュを持つ祖先に出会ったらそこで止まり**、その値を使う
- たどったオブジェクトを ⟦path⟧ に記録しておき、最後に全員へ同じ結果を書き込む。兄弟が後から問い合わせても、共通の祖先で止まれる
- ⟦path⟧ は固定長の ⟦std::array⟧（258）なので、ヒープ確保をしない。循環参照などで深すぎる場合は非アクティブ扱いにして無限ループを防ぐ

この世代番号は、名前の変更や保存対象の変更など、構造に関わる変化でも進められます（⟦GetStructureRevision()⟧ として他のキャッシュにも使われている）。`,
  refs: [
    ['KE/Objects/EmptyObject.cpp', 209, '⟦IsActive⟧'],
    ['KE/Objects/EmptyObject.h', 369, '⟦InvalidateActiveStateCache⟧（世代番号を進める）'],
    ['KE/Objects/EmptyObject.h', 415, '⟦activeStateRevision_⟧'],
  ],
},
{
  id: 'ecs-09', cat: 'ecs', lv: 2, type: 'single',
  q: `親オブジェクト P（子 A・B を持つ）に ⟦SetActive(false)⟧ を呼びました。子 A は以前から自分自身の ⟦isActive_⟧ が false、子 B は true です。子の扱いとして正しいものはどれですか。`,
  code: { file: 'KE/Objects/EmptyObject.cpp', line: 235, src: R`
void EmptyObject::SetActive(bool active) {
    if (isActive_ == active) return;

⊘    // 実効アクティブ状態（IsActive）の変化を検知するため、変更前の子孫の状態を記録しておく
    std::vector<std::pair<EmptyObject *, bool>> descendantsBefore;
    CollectDescendantsActiveState(descendantsBefore);
...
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
    }

⊘    // 実効アクティブ状態が変化した子孫だけInitialize/Finalizeを実行する
⊘    // （子孫自身の isActive フラグは変更しない）
    for (auto &[descendant, wasActive] : descendantsBefore) {
        if (!descendant) continue;
        const bool isActiveNow = descendant->IsActive();
        if (isActiveNow == wasActive) continue;
        if (isActiveNow) {
            descendant->Initialize();
        } else {
            descendant->Finalize();
        }
    }
}` },
  choices: [
    `B だけ ⟦Finalize⟧ が呼ばれる。A はもともと実効的に非アクティブなので何もしない。A・B どちらの ⟦isActive_⟧ フラグも書き換えない`,
    `A と B の両方の ⟦isActive_⟧ を false にして、両方の ⟦Finalize⟧ を呼ぶ`,
    `子には何もしない。子の ⟦IsActive()⟧ が false を返すようになるだけで、⟦Finalize⟧ は呼ばれない`,
    `B の ⟦isActive_⟧ を false にし、後で P を再びアクティブにしたときに B も自動で true に戻す`,
  ],
  answer: [0],
  exp: `子孫の「変更前の実効状態」を先に記録し、変更後と比べて**変わったものだけ**に ⟦Initialize⟧ / ⟦Finalize⟧ を呼びます。

- A: 変更前から実効的に非アクティブ（自分のフラグが false）→ 変化なし → 何もしない
- B: アクティブ → 非アクティブに変化 → ⟦Finalize⟧

子孫の ⟦isActive_⟧ は書き換えないので、P を再びアクティブにすれば、B は元通りアクティブ（⟦Initialize⟧ が呼ばれる）、A は非アクティブのままになります。Unity の ⟦activeSelf⟧ と ⟦activeInHierarchy⟧ の関係と同じです。

P 自身も同じく、変更前の実効状態（⟦selfWasActive⟧）と比べて変わったときだけ ⟦Initialize⟧ / ⟦Finalize⟧ を呼びます。以前は P 自身だけ変更後の状態しか見ておらず、親が非アクティブのときに ⟦Finalize⟧ を重ねて呼ぶ不具合がありました（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Objects/EmptyObject.cpp', 235, '⟦SetActive⟧'],
  ],
},
{
  id: 'ecs-10', cat: 'ecs', lv: 2, type: 'multi',
  q: `コンポーネント型の登録（⟦REGISTER_COMPONENT_OBJECT⟧ と ⟦ComponentRegistry⟧）について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/ComponentSerialize/ComponentRegistry.h', line: 77, src: R`
#define REGISTER_COMPONENT_OBJECT(ComponentClass) \
    static const bool is##ComponentClass##RegisteredInObject = RegisterComponentTypeObject( \
        #ComponentClass, \
        IObjectComponent::GetComponentTypeID<ComponentClass>(), \
        []() -> std::unique_ptr<IObjectComponent> { return std::make_unique<ComponentClass>(); }, \
        []() -> std::unique_ptr<IComponentPoolBase> { return std::make_unique<ComponentPool<ComponentClass>>(); }, \
        ComponentBatchTraits<ComponentClass>::kIsBatchProcessed, \
        ComponentCategoryOf<ComponentClass>::Get() \
    );` },
  choices: [
    `登録先のマップは関数内の ⟦static⟧ 変数として持っている。ほかの翻訳単位の静的初期化から呼ばれても、使う時点で必ず初期化済みになる（静的初期化順序の問題を避ける）`,
    `マクロはヘッダの名前空間スコープで使われているので、そのヘッダをインクルードした翻訳単位ごとに登録処理が走り得る。2回目以降は同じ名前があるので false で弾かれる`,
    `型名からインスタンスを作るファクトリと一緒に、型 ID から ⟦ComponentPool<T>⟧ を作るファクトリも登録する`,
    `登録はエンジン起動時に ⟦ComponentRegistry::Initialize()⟧ が全コンポーネントを列挙して明示的に行う`,
    `同じ名前で2回登録すると、後から登録したもので上書きされる`,
  ],
  answer: [0, 1, 2],
  exp: `**静的登録（self-registration）**のパターンです。各コンポーネントのヘッダに ⟦REGISTER_COMPONENT_OBJECT(BoxCollider)⟧ と書くだけで、⟦static const bool⟧ 変数の初期化として登録関数が呼ばれます。中央の一覧を書き換える必要がありません。

- 登録先を普通のグローバル変数にすると、別の翻訳単位から**初期化前に**使われる危険があります（static initialization order fiasco）。関数内 ⟦static⟧（Meyers シングルトン）なら、初めて呼ばれたときに初期化されます
- 名前空間スコープの ⟦static⟧ 変数は翻訳単位ごとに別物（内部リンケージ）なので、ヘッダをインクルードしたファイルの数だけ登録が試みられます。名前の重複チェックで2回目以降は何もしません
- 型名 → ファクトリ（シーン読み込みや Add Component メニュー用）、型 ID → プールのファクトリ、バッチ処理フラグ、カテゴリを登録します`,
  refs: [
    ['KE/ComponentSerialize/ComponentRegistry.h', 77, 'マクロの定義'],
    ['KE/ComponentSerialize/ComponentRegistry.cpp', 8, '関数内 static のマップ'],
    ['KE/ComponentSerialize/ComponentRegistry.cpp', 59, '⟦RegisterComponentTypeObject⟧（重複は false）'],
    ['KE/Objects/Components/Collider/BoxCollider.h', 67, '使用例'],
  ],
},
{
  id: 'ecs-11', cat: 'ecs', lv: 2, type: 'single',
  q: `クラスに ⟦GetComponentCategory()⟧ を**定義していない**コンポーネント型 ⟦T⟧ について、⟦ComponentCategoryOf<T>::Get()⟧ はどうなりますか。`,
  code: { file: 'KE/ComponentSerialize/ComponentRegistry.h', line: 18, src: R`
template <typename T, typename = void>
struct ComponentCategoryOf {
    static std::vector<std::string> Get() { return {}; }
};
template <typename T>
struct ComponentCategoryOf<T, std::void_t<decltype(T::GetComponentCategory())>> {
    static std::vector<std::string> Get() { return T::GetComponentCategory(); }
};` },
  choices: [
    `部分特殊化の ⟦decltype(T::GetComponentCategory())⟧ が置き換えに失敗し（SFINAE）、プライマリテンプレートが選ばれて空のリストを返す。Add Component メニューではカテゴリ無し（ルート直下）に表示される`,
    `コンパイルエラーになるので、すべてのコンポーネントに ⟦COMPONENT_CATEGORY⟧ が必須`,
    `実行時に例外 ⟦std::bad_function_call⟧ が投げられる`,
    `基底クラス ⟦IObjectComponent⟧ のカテゴリ ⟦{"Object"}⟧ が返る`,
  ],
  answer: [0],
  exp: `C++17 の ⟦std::void_t⟧ を使った「メンバがあるかどうか」の判定です。

- ⟦GetComponentCategory()⟧ がある → ⟦void_t<...>⟧ は ⟦void⟧ になり、部分特殊化がプライマリの ⟦<T, void>⟧ に一致するので、より特殊な方が選ばれる
- ない → 式が不正になり、部分特殊化が候補から外れるだけでエラーにはならない（**SFINAE**: Substitution Failure Is Not An Error）

⟦COMPONENT_CATEGORY("Collision", "Collider")⟧ マクロは、この ⟦static⟧ 関数を定義するだけのものです。C++20 なら ⟦requires⟧ 式で同じことをより簡単に書けます。`,
  refs: [
    ['KE/ComponentSerialize/ComponentRegistry.h', 18, '⟦ComponentCategoryOf⟧'],
    ['KE/ComponentSerialize/ComponentRegistry.h', 68, '⟦COMPONENT_CATEGORY⟧ マクロ'],
  ],
},
{
  id: 'ecs-12', cat: 'ecs', lv: 2, type: 'single',
  q: `⟦EmptyObject::AddComponent<T>(args...)⟧ は、引数があるときと無いときで処理を分けています。引数が**無い**場合の処理として正しいものはどれですか。`,
  code: { file: 'KE/Objects/EmptyObject.h', line: 176, src: R`
    template<typename T, typename... Args>
    T *AddComponent(Args&&... args) {
        static_assert(std::is_base_of_v<IObjectComponent, T>, "T must derive from IObjectComponent");
        if constexpr (sizeof...(Args) == 0) {
⊘            // 引数無し（実質全ての呼び出し箇所がこちら）の場合は、プールへ直接デフォルト構築する
⊘            // 非テンプレートの高速パスを使う（一時インスタンスの構築やJSON経由の状態転送を避ける）。
⊘            // SceneContextはこのヘッダ内では前方宣言のみのため、テンプレートから直接
⊘            // GetOrCreateComponentPool<T>() を呼ぶことはできない（.cpp側でのみ可能）
            return static_cast<T *>(AddComponentByTypeID(IObjectComponent::GetComponentTypeID<T>()));
        } else {
            try {
                auto comp = std::make_unique<T>(std::forward<Args>(args)...);
                return static_cast<T *>(AddComponent(std::unique_ptr<IObjectComponent>(std::move(comp))));
            } catch (...) { return nullptr; }
        }
    }` },
  choices: [
    `型 ID を渡して、非テンプレートの ⟦AddComponentByTypeID⟧ が型に対応するプールへ直接デフォルト構築する。一時インスタンスを作ってから状態を移す手間がかからない`,
    `⟦std::make_unique<T>()⟧ で一時的に作り、JSON に保存してからプールへ読み込む`,
    `⟦if constexpr⟧ なので実行時に分岐し、引数の数を数えてから処理を選ぶ`,
    `引数が無い場合は必ず nullptr を返す`,
  ],
  answer: [0],
  exp: `⟦if constexpr⟧ は**コンパイル時**の分岐で、選ばれなかった側はそのテンプレート実体ではコンパイルされません。

引数無しの経路では、型 ID（ecs-05）だけを .cpp 側の ⟦AddComponentByTypeID⟧ に渡し、登録済みのプールファクトリ（ecs-10）からプールを取り出して、そこへ直接構築します。ヘッダの中では ⟦SceneContext⟧ が前方宣言しかされていないので、テンプレートからプールを直接操作できない、という事情もコメントに書かれています。

引数ありの経路は、⟦make_unique⟧ で作った独立したインスタンスを ⟦unique_ptr⟧ 版の ⟦AddComponent⟧ に渡します（そちらでは状態をプール上のインスタンスへ移します）。例外が出たら nullptr を返します。`,
  refs: [
    ['KE/Objects/EmptyObject.h', 177, '⟦AddComponent⟧'],
    ['KE/Objects/EmptyObject.h', 161, '⟦AddComponentByTypeID⟧ の宣言'],
  ],
},
{
  id: 'ecs-13', cat: 'ecs', lv: 3, type: 'single',
  q: `⟦EmptyObject::Update⟧ は、更新リストのコピー（スナップショット）を走査し、呼び出す直前に「まだこのオブジェクトが所有しているか」「addedID が一致するか」を確認しています。この確認が必要になる状況はどれですか。`,
  code: { file: 'KE/Objects/EmptyObject.cpp', line: 430, src: R`
void EmptyObject::Update() {
    if (updateListDirty_ || HasAnyBatchProcessedObjectComponentType()) RegenerateUpdateComponentsList();
    const auto snapshot = updateComponents_;
    for (const auto &info : *snapshot) {
⊘        // 先に更新されたコンポーネントが後続コンポーネントを削除する場合があるため、
⊘        // 呼び出し直前に所有状態・追加時ID・アクティブ状態を再確認する。
        const auto it = componentsIndexByPointer_.find(info.component);
        if (it == componentsIndexByPointer_.end() || it->second >= components_.size()) continue;
        auto &[ownedComponent, addedID] = components_[it->second];
        if (!ownedComponent || addedID != info.addedID) continue;
        IObjectComponent *component = ownedComponent;
        if (component) {
            Profiler::Scope componentScope("ObjectComponent." + component->GetComponentType());
            component->UpdateInterface(Passkey<EmptyObject>());
        }
    }
}` },
  choices: [
    `先に更新されたコンポーネントが、同じフレームのうちに後ろのコンポーネントを削除したり、削除して別のコンポーネントを追加したりした場合。削除済みのものや、同じアドレスに作られた別のコンポーネントの Update を呼んでしまうのを防ぐ`,
    `別スレッドがコンポーネントを追加している最中に Update が走った場合`,
    `前のフレームでスナップショットが解放されずに残っていた場合`,
    `コンポーネントの優先度が同じフレーム中に変更された場合`,
  ],
  answer: [0],
  exp: `走査中のコンテナを変更するのは、イテレータが無効になる典型的なバグです。この関数は2段構えで対処しています。

1. **スナップショット**: ⟦shared_ptr⟧ のコピーを持って走査する。途中でリストが作り直されても、手元のリストは解放されない
2. **呼び出し直前の再確認**: スナップショットの情報は古くなっている可能性があるので、ポインタがまだ所有されているか、そのスロットの addedID が記録と同じかを確かめる

2つ目で addedID まで比べているのは、ChunkedPool が削除したスロットをすぐ再利用するからです（ecs-03）。ポインタが一致していても、中身は別のコンポーネントかもしれません。`,
  refs: [
    ['KE/Objects/EmptyObject.cpp', 430, '⟦EmptyObject::Update⟧'],
  ],
},
]);
