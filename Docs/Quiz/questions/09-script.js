// AngelScript 連携
QUIZ.add([
{
  id: 'script-01', cat: 'script', lv: 2, type: 'single',
  q: `⟦ScriptComponent⟧ は、スクリプトをどの AngelScript モジュールにビルドしますか。`,
  code: { file: 'KE/Objects/Components/ScriptComponent.cpp', line: 309, src: R`
    const std::string moduleName = "ScriptComponent_" + std::to_string(reinterpret_cast<uintptr_t>(this));

    auto builderStorage = std::make_unique<CScriptBuilder>();
    auto &builder = *builderStorage;
    if (builder.StartNewModule(engine, moduleName.c_str()) < 0) {
        lastError_ = "モジュールの作成に失敗しました";
        return false;
    }
    moduleName_ = moduleName;` },
  choices: [
    `コンポーネントごとに専用のモジュールを作る。名前は ⟦"ScriptComponent_"⟧ ＋ そのコンポーネントのアドレス`,
    `すべてのスクリプトを1つの共有モジュールにまとめてビルドする`,
    `スクリプトファイルのパスごとに1つのモジュールを作り、同じファイルを使うコンポーネントで共有する`,
    `シーンごとに1つのモジュールを作る`,
  ],
  answer: [0],
  exp: `コンポーネントごとにモジュールを分けているので、

- スクリプトのグローバル変数がコンポーネント間で共有されない
- 1つのコンポーネントだけを作り直したり、ビルドに失敗したものだけを破棄（⟦DiscardModule⟧）したりできる

一方で、同じスクリプトを使うコンポーネントが 100 個あれば 100 回ビルドされ、メモリも 100 個ぶん使います。アドレスを名前に使っているので、古いモジュールを破棄せずに同じアドレスへ別のコンポーネントが作られると名前が衝突する点にも注意が必要です（ChunkedPool はスロットを再利用する、ecs-03）。`,
  refs: [
    ['KE/Objects/Components/ScriptComponent.cpp', 309, 'モジュール名の決定'],
  ],
},
{
  id: 'script-02', cat: 'script', lv: 2, type: 'single',
  q: `コンポーネントのクラス名（⟦componentClass_⟧）が**指定されていない** ScriptComponent で、モジュールの中に ⟦ScriptComponentBehavior⟧ を実装したクラスが2つあった場合、どちらがインスタンス化されますか。`,
  code: { file: 'KE/Objects/Components/ScriptComponent.cpp', line: 420, src: R`
⊘    // 自作コンポーネントは指定クラスを使用。従来のScriptComponentは最初のBehaviorを使用する。
    behaviorType_ = nullptr;
    if (!componentClass_.empty()) {
        behaviorType_ = module->GetTypeInfoByDecl(componentClass_.c_str());
        if (!behaviorType_ || !behaviorType_->Implements(interfaceType)) {
            behaviorType_ = nullptr;
            lastError_ = "Component class must implement ScriptComponentBehavior: " + componentClass_;
            return false;
        }
    }
    const asUINT typeCount = module->GetObjectTypeCount();
    for (asUINT i = 0; !behaviorType_ && i < typeCount; ++i) {
        asITypeInfo *type = module->GetObjectTypeByIndex(i);
        if (type && type->Implements(interfaceType)) {
            behaviorType_ = type;
            break;
        }
    }` },
  choices: [
    `モジュールの型一覧（⟦GetObjectTypeByIndex⟧ の順）で最初に見つかった方`,
    `両方をインスタンス化し、両方の ⟦Update⟧ を呼ぶ`,
    `曖昧なのでビルドエラーになる`,
    `ファイル名と同じ名前のクラス`,
  ],
  answer: [0],
  exp: `クラス名が指定されていれば、そのクラスがインターフェイスを実装しているかを確かめて使い、実装していなければエラーにします。指定が無い従来の使い方では、型一覧を先頭から調べて**最初に見つかったもの**を使います。2つ目以降は無視されるので、1ファイルに1クラスにしておくのが安全です。

インスタンスの作成では、ファクトリの宣言文字列（⟦"Foo @Foo()"⟧ など）に頼らず、**引数が 0 個のファクトリ**を探して使います。名前空間の中で宣言したクラスでも動くようにするためです。作成後は ⟦AddRef⟧ して参照を保持します。`,
  refs: [
    ['KE/Objects/Components/ScriptComponent.cpp', 412, '⟦CreateBehaviorInstance⟧'],
  ],
},
{
  id: 'script-03', cat: 'script', lv: 1, type: 'multi',
  q: `ScriptComponent が、スクリプトのクラスから探して呼び出すメソッドの宣言として**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Objects/Components/ScriptComponent.cpp', line: 477, src: R`
    awakeMethod_ = behaviorType_->GetMethodByDecl("void Awake()");
    startMethod_ = behaviorType_->GetMethodByDecl("void Start()");
    updateMethod_ = behaviorType_->GetMethodByDecl("void Update()");
    drawGizmosMethod_ = behaviorType_->GetMethodByDecl("void OnDrawGizmos()");
    endMethod_ = behaviorType_->GetMethodByDecl("void End()");
    onCollisionEnterMethod_ = behaviorType_->GetMethodByDecl("void OnCollisionEnter(const HitInfo &in)");
    onCollisionStayMethod_ = behaviorType_->GetMethodByDecl("void OnCollisionStay(const HitInfo &in)");
    onCollisionExitMethod_ = behaviorType_->GetMethodByDecl("void OnCollisionExit(const HitInfo &in)");
    onWindowMessageMethod_ = behaviorType_->GetMethodByDecl("void OnWindowMessage(const WindowMessageInfo &in)");` },
  choices: [
    `⟦void Awake()⟧`,
    `⟦void OnCollisionStay(const HitInfo &in)⟧`,
    `⟦void End()⟧`,
    `⟦void FixedUpdate()⟧`,
    `⟦void OnDestroy()⟧`,
    `⟦void OnCollisionEnter(HitInfo info)⟧（値渡し）`,
  ],
  answer: [0, 1, 2],
  exp: `⟦GetMethodByDecl⟧ は**宣言の文字列が完全に一致する**メソッドだけを返します。引数を値渡しで書いた ⟦OnCollisionEnter(HitInfo info)⟧ は別の宣言とみなされて見つからず、エラーにもならないまま呼ばれません。

認識されるのは Awake／Start／Update／OnDrawGizmos／End／OnCollisionEnter・Stay・Exit（⟦const HitInfo &in⟧）／OnWindowMessage です。終了処理は Unity の OnDestroy ではなく **End** という名前です。FixedUpdate や LateUpdate はありません。

見つからなかったメソッドは nullptr のままになり、呼び出し側で飛ばされます。`,
  refs: [
    ['KE/Objects/Components/ScriptComponent.cpp', 477, 'ライフサイクルメソッドの取得'],
  ],
},
{
  id: 'script-04', cat: 'script', lv: 2, type: 'single',
  q: `スクリプトの ⟦Start()⟧ はいつ呼ばれますか。`,
  choices: [
    `インスタンスを作った時点ではなく、そのインスタンスにとって最初の ⟦Update()⟧ の直前に1回だけ呼ばれる。エディターでシーンを開いただけ（ゲームを再生していない）のときは呼ばれない`,
    `インスタンスを作った直後に、⟦Awake()⟧ と続けて呼ばれる`,
    `シーンの読み込みが完了したときに、すべてのスクリプトで一斉に呼ばれる`,
    `毎フレーム ⟦Update()⟧ の前に呼ばれる`,
  ],
  answer: [0],
  exp: `インスタンスを作るときに ⟦startCalled_ = false⟧ にしておき、ゲームとしての ⟦Update⟧ に入ったときに未呼び出しなら ⟦Start()⟧ を先に1回だけ呼びます。

- 同じフレームに作られたほかのオブジェクトの初期化（Awake）が済んでから Start が走るので、Start の中で他のオブジェクトを参照できる
- スクリプトを作り直した（ホットリロードした）ときも、新しいインスタンスとして Start がもう一度呼ばれる
- エディターでの更新経路では Start を遅延呼び出ししない。シーンを開いただけで Start の副作用（オブジェクトの生成など）が起きないようにするため`,
  refs: [
    ['KE/Objects/Components/ScriptComponent.cpp', 486, '新しいインスタンスでは Start を未呼び出しに'],
    ['KE/Objects/Components/ScriptComponent.cpp', 716, '最初の Update の前に Start'],
    ['KE/Objects/Components/ScriptComponent.cpp', 739, 'エディター更新では呼ばない'],
  ],
},
{
  id: 'script-05', cat: 'script', lv: 2, type: 'single',
  q: `スクリプトのフィールドに付けたメタデータ ⟦[SerializeField, Range(0, 10), Tooltip("速さ, 単位はm/s")]⟧ を ⟦ParseMetadataString⟧ で分解すると、属性はいくつになりますか。`,
  code: { file: 'KE/Scene/Components/Script/ScriptAttributeParser.h', line: 37, src: R`
inline void ParseMetadataString(const std::string &metadata, std::vector<AttributeToken> &out) {
    std::vector<std::string> parts;
    std::string current;
    int parenDepth = 0;
    bool inQuote = false;
    char quoteChar = '"';
    for (const char c : metadata) {
        if (inQuote) {
            if (c == quoteChar) inQuote = false;
            current += c;
            continue;
        }
        if (c == '"' || c == '\'') { inQuote = true; quoteChar = c; current += c; continue; }
        if (c == '(') { ++parenDepth; current += c; continue; }
        if (c == ')') { if (parenDepth > 0) --parenDepth; current += c; continue; }
        if (c == ',' && parenDepth == 0) { parts.push_back(current); current.clear(); continue; }
        current += c;
    }
    parts.push_back(current);` },
  choices: [
    `3つ（⟦SerializeField⟧、引数2つの ⟦Range⟧、引数1つの ⟦Tooltip⟧）`,
    `5つ（すべてのカンマで区切られる）`,
    `4つ（括弧内のカンマでは区切らないが、引用符内のカンマで区切られる）`,
    `1つ（ブロック全体が1つの属性になる）`,
  ],
  answer: [0],
  exp: `1文字ずつ見ていく小さな字句解析器です。

- 引用符の中では、閉じ引用符が来るまで何もせずに文字を足す → ⟦"速さ, 単位はm/s"⟧ のカンマで区切らない
- ⟦(⟧ と ⟦)⟧ で深さを数え、**深さ 0 のカンマでだけ**区切る → ⟦Range(0, 10)⟧ は1つの属性のまま

区切った後、各部分の ⟦(⟧ より前を属性名、括弧の中を引数として、引数も引用符の外のカンマで分けます。

この解析器は ⟦ScriptAttributeParser.h⟧ にまとめてあり、スクリプトの属性（⟦ScriptComponent⟧）と、エディターツールの ⟦[EditorWindow("...")]⟧ ⟦[MenuItem("...", "...")]⟧（⟦EditorToolManager⟧）の両方が同じものを使います。以前は2つのファイルに同じ処理が別々に書かれていました（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Scene/Components/Script/ScriptAttributeParser.h', 37, '⟦ParseMetadataString⟧'],
    ['KE/Scene/Components/Script/ScriptAttributeParser.h', 96, '⟦ParseAttributeTokens⟧（複数ブロックをまとめて分解）'],
    ['KE/Objects/Components/ScriptComponent.cpp', 76, 'スクリプト側で使う'],
    ['KE/Scene/Components/Script/EditorToolManager.cpp', 104, 'エディターツール側で使う'],
  ],
},
{
  id: 'script-06', cat: 'script', lv: 1, type: 'single',
  q: `⟦EngineData/EditorTools/*.as⟧ に置いたスクリプトが、C++ を再コンパイルせずにエディターのウィンドウやメニューになる仕組みとして正しいものはどれですか。`,
  code: { file: 'KE/Scene/Components/Script/EditorToolManager.cpp', line: 319, src: R`
⊘            // クラス属性（[EditorWindow]/[MenuItem]）を解析する
            const auto metadataList = builder.GetMetadataForType(type->GetTypeId());
            for (const auto &attribute : ParseToolAttributeTokens(metadataList)) {
                if (attribute.name == "EditorWindow") {` },
  choices: [
    `実行中のエディターがスクリプトをビルドし、クラスに付いたメタデータ（⟦[EditorWindow("...")]⟧ ⟦[MenuItem("...")]⟧）を ⟦CScriptBuilder::GetMetadataForType⟧ で読み取って、ツールウィンドウやメニュー項目として登録する`,
    `ビルド時にスクリプトを C++ へ変換し、エンジンの exe に組み込む`,
    `KashipanHub がスクリプトを読み込み、エディターの起動引数としてメニューを渡す`,
    `スクリプトのファイル名がそのままメニュー名になる`,
  ],
  answer: [0],
  exp: `AngelScript の標準アドオン ⟦CScriptBuilder⟧ は、⟦[ ... ]⟧ で書いたメタデータをクラスや変数ごとに保存しておけます。エディターはツール用スクリプトをビルドしたあと、クラスごとにメタデータを取り出して解析し、⟦EditorWindow⟧ ならツールウィンドウ、⟦MenuItem⟧ ならメニュー項目として登録します。ウィンドウの中身は、クラスの ⟦Update()⟧ などのメソッドで描きます。

C++ 側は「メタデータを読んで登録する仕組み」を一度作るだけで、ツールの追加はスクリプトを置くだけで済みます。CLAUDE.md の「Launcher / EditorTools / Tools の違い」にもこの位置付けが書かれています。`,
  refs: [
    ['KE/Scene/Components/Script/EditorToolManager.cpp', 320, 'メタデータの取得'],
  ],
},
]);
