// MyStd コンテナ
QUIZ.add([
{
  id: 'mystd-01', cat: 'mystd', lv: 2, type: 'single',
  q: `⟦MyStd::VectorMap⟧ にキー a, b, c, d をこの順で追加した後、⟦erase("b")⟧ を呼びました。内部の配列の並びはどうなりますか。`,
  code: { file: 'MS/VectorMap.h', line: 89, src: R`
    void erase(const Key &key) {
        auto it = map_.find(key);
        if (it == map_.end()) return;
        erase_index(it->second);
    }
    void erase(size_t index) requires kIndexOverloadsEnabled { erase_index(index); }
⊘    /// @brief 位置で削除する（末尾の要素と入れ替えてから末尾を捨てるため O(1)。要素の並び順は保たれない）
    void erase_index(size_t index) {
        if (index >= vec_.size()) return;
        Key key = vec_[index].key;
        map_.erase(key);
        if (index != vec_.size() - 1) {
            std::swap(vec_[index], vec_.back());
            vec_[index].index = index;
            map_[vec_[index].key] = index;
        }
        vec_.pop_back();
    }` },
  choices: [
    `⟦[a, d, c]⟧（末尾の d が b の位置へ移り、d の index が 1 に更新される）`,
    `⟦[a, c, d]⟧（後ろの要素が1つずつ前に詰められる）`,
    `⟦[a, (空き), c, d]⟧（b の位置は空きとして残る）`,
    `⟦[d, a, c]⟧`,
  ],
  answer: [0],
  exp: `**swap-and-pop** と呼ばれる削除方法です。消したい要素と末尾の要素を入れ替えてから末尾を捨てるので、削除が O(1) で済みます。その代わり**追加した順番は保たれません**。

- ⟦vector⟧ で連続した領域に値を持つので、全要素の走査はキャッシュ効率がよい
- ⟦unordered_map<Key, size_t>⟧ でキーから位置を引けるので、キー検索も平均 O(1)
- 要素が動いたら、その要素の ⟦index⟧ と、マップに記録した位置の両方を更新する必要がある

「順番を気にしないが、キー検索も全要素の走査も速くしたい」ときに向いた構造です（ゲームエンジンの「密な配列」によく使われる形）。`,
  refs: [
    ['MS/VectorMap.h', 89, '⟦erase(const Key&)⟧'],
    ['MS/VectorMap.h', 96, '⟦erase_index⟧'],
  ],
},
{
  id: 'mystd-02', cat: 'mystd', lv: 1, type: 'single',
  q: `⟦VectorMap⟧ で、まだ登録されていないキーを使って ⟦map["hp"]⟧ と書きました。どうなりますか。`,
  code: { file: 'MS/VectorMap.h', line: 53, src: R`
    Entry<Key, Value> &operator[](const Key &key) {
        auto it = map_.find(key);
        if (it != map_.end()) {
            return vec_[it->second];
        }
        vec_.emplace_back(key, vec_.size());
        map_[key] = vec_.size() - 1;
        return vec_.back();
    }` },
  choices: [
    `値を ⟦Value{}⟧ で初期化した要素が末尾に追加され、その要素への参照が返る（⟦std::map⟧ の ⟦operator[]⟧ と同じ動き）`,
    `例外 ⟦std::out_of_range⟧ が投げられる`,
    `何も追加されず、一時的な既定値への参照が返る`,
    `nullptr が返る`,
  ],
  answer: [0],
  exp: `標準の ⟦std::map⟧ ／ ⟦std::unordered_map⟧ と同じく、**読むつもりで使っても要素が追加されます**。存在確認だけをしたい場合は、キーが無いと例外を投げる ⟦at()⟧ を使うか、ラッパーの ⟦NameMap::TryGet⟧（無ければ nullptr）を使います。

戻り値は値そのものではなく ⟦Entry⟧（キー・位置・値の組）で、⟦operator Value&⟧ によって値として扱えるようになっています。この ⟦Entry⟧ の演算子については、次の問題で扱います。`,
  refs: [
    ['MS/VectorMap.h', 53, '⟦operator[](const Key&)⟧'],
    ['MS/NameMap.h', 17, '⟦TryGet⟧'],
  ],
},
{
  id: 'mystd-03', cat: 'mystd', lv: 2, type: 'single',
  q: `⟦VectorMap<std::string, int>⟧ について、次のコードを実行した後の ⟦x⟧ と ⟦map["hp"]⟧ の値はどれですか。

⟦map["hp"] = 10;⟧
⟦int x = map["hp"] + 5;⟧`,
  code: { file: 'MS/VectorMap.h', line: 19, src: R`
    Entry &operator=(const Value &newValue) { value = newValue; return *this; }
    Entry &operator+=(const Value &newValue) { value += newValue; return *this; }
    Entry &operator-=(const Value &newValue) { value -= newValue; return *this; }
    Entry &operator*=(const Value &newValue) { value *= newValue; return *this; }
    Entry &operator/=(const Value &newValue) { if constexpr(std::is_arithmetic_v<Value>) { if (newValue == 0) { value = 0; } else { value /= newValue; } } return *this; }
⊘    // 二項演算子は要素の値を書き換えず、計算結果を返す（C++の慣習どおり a + b は a を変更しない）。
⊘    // 以前は += と同じく値を書き換えていたため、比較のための計算（map["hp"] - damage < 0 など）で値が変わっていた
    Value operator+(const Value &rhs) const { return value + rhs; }
    Value operator-(const Value &rhs) const { return value - rhs; }
    Value operator*(const Value &rhs) const { return value * rhs; }
    Value operator/(const Value &rhs) const {
        if constexpr (std::is_arithmetic_v<Value>) { if (rhs == 0) return Value{}; }
        return value / rhs;
    }` },
  choices: [
    `⟦x = 15⟧、⟦map["hp"] = 10⟧（⟦+⟧ は計算結果を返すだけで、要素の値は変えない）`,
    `⟦x = 15⟧、⟦map["hp"] = 15⟧（⟦+⟧ が要素の値そのものを書き換える）`,
    `⟦x = 10⟧、⟦map["hp"] = 15⟧`,
    `コンパイルエラー（⟦Entry⟧ と ⟦int⟧ の足し算は定義されていない）`,
  ],
  answer: [0],
  exp: `⟦map["hp"]⟧ は ⟦Entry&⟧ を返し、⟦Entry::operator+⟧ は const メンバ関数として ⟦value + rhs⟧ を**新しい値で返します**。要素の ⟦value⟧ は変わりません。C++ の慣習どおり、⟦a + b⟧ はオペランドを変更しません。

⟦Entry⟧ には ⟦int&⟧ への変換演算子もありますが、組み込みの ⟦int + int⟧ を使うにはこのユーザー定義変換が要ります。メンバの ⟦operator+(const int&)⟧ は変換なしで呼べるので、こちらが選ばれます。

以前の ⟦operator+⟧ は ⟦Entry&⟧ を返し、**自分の ⟦value⟧ に足して自分を返す**（⟦+=⟧ と同じ）作りになっていました。その場合は ⟦x = 15⟧、⟦map["hp"] = 15⟧ になり、⟦if (map["hp"] - damage < 0)⟧ のような「比較のための計算」で値が減ってしまう、気付きにくいバグの原因になっていました。

⟦operator/⟧ ⟦operator/=⟧ の、0 で割ると黙って 0 にする（⟦/⟧ は ⟦Value{}⟧ を返す）仕様は、エラーを隠してしまうので好みが分かれるところです。`,
  refs: [
    ['MS/VectorMap.h', 26, '⟦operator+⟧（const、値を返す）'],
    ['MS/VectorMap.h', 16, '⟦operator Value&⟧'],
  ],
},
{
  id: 'mystd-04', cat: 'mystd', lv: 3, type: 'single',
  q: `⟦VectorMap⟧ には ⟦operator[](const Key&)⟧（キーで引く）と ⟦operator[](size_t)⟧（位置で引く）の両方があります。⟦VectorMap<size_t, float> m;⟧ で ⟦m[3]⟧ と書くと、どうなりますか。`,
  code: { file: 'MS/VectorMap.h', line: 43, src: R`
⊘    /// @brief 位置（size_t）で引く関数を使えるか
⊘    /// @details キーが数値型だと「キーで引く」関数と「位置で引く」関数のどちらにも同じ順位の変換が必要になり、
⊘    ///          m[3] のような呼び出しが曖昧（コンパイルエラー）になる。そのためキーが数値型のときは位置で引く
⊘    ///          公開関数を無効にし、m[3] は常にキーで引く（位置で引く場合は at_index() 等を使う）
    static constexpr bool kIndexOverloadsEnabled = !std::is_arithmetic_v<Key>;
...
    Entry<Key, Value> &operator[](size_t index) requires kIndexOverloadsEnabled { return at_index(index); }` },
  choices: [
    `キーとして 3 を引く方が呼ばれる。キーが数値型なので、位置で引く方は ⟦requires⟧ 節で候補から外れている`,
    `どちらの関数も同じくらい良い候補になり、呼び出しが曖昧（ambiguous）としてコンパイルエラーになる`,
    `3 番目の要素を引く方が呼ばれる`,
    `実行時に、キー 3 があればキーとして、無ければ位置として引く`,
  ],
  answer: [0],
  exp: `C++20 では、クラステンプレートの普通の（テンプレートでない）メンバ関数にも、後ろに ⟦requires⟧ 節を付けられます。条件が false のメンバ関数は、オーバーロードの候補から外れます。

⟦Key = size_t⟧ だと ⟦kIndexOverloadsEnabled⟧ は false なので、位置で引く ⟦operator[](size_t)⟧ は無いのと同じになり、⟦m[3]⟧ はキーで引きます。位置で引きたいときは ⟦at_index()⟧ ⟦erase_index()⟧ ⟦find_index()⟧ を使います。⟦erase⟧ ⟦at⟧ ⟦find⟧ も同じ作りです。

以前はこの条件が無く、⟦m[3]⟧ は曖昧エラーになっていました。⟦3⟧ は ⟦int⟧ なので、どちらの関数でも ⟦int → size_t⟧ の整数変換が1回必要です（⟦const size_t&⟧ への参照束縛も ⟦size_t⟧ への値渡しも同じ順位）。⟦m[3u]⟧ と書いても、今度は両方が完全一致になるのでやはり曖昧でした。

キーが ⟦std::string⟧ のときは、今も位置で引く方が使えます（⟦"abc"⟧ は size_t に変換できず、⟦0⟧ は size_t への標準変換が文字列への変換より優先される）。`,
  refs: [
    ['MS/VectorMap.h', 47, '⟦kIndexOverloadsEnabled⟧'],
    ['MS/VectorMap.h', 53, 'キーで引く ⟦operator[]⟧'],
    ['MS/VectorMap.h', 62, '位置で引く ⟦operator[]⟧（⟦requires⟧ 付き）'],
    ['MS/VectorMap.h', 120, '⟦at_index⟧'],
  ],
},
{
  id: 'mystd-05', cat: 'mystd', lv: 2, type: 'single',
  q: `⟦MyStd::AnyVector⟧ で次のコードを実行しました。何が起こりますか。

⟦AnyVector v;⟧
⟦v[2] = std::any(3);⟧
⟦float f = v[2];⟧`,
  code: { file: 'MS/AnyVector.h', line: 13, src: R`
    template<typename T>
    operator T() const {
        return GetTo<T>();
    }

    AnyVector &operator[](size_t index) {
        if (index >= variables_.size()) {
⊘            // 指定されたインデックスが現在のサイズを超えている場合はサイズを拡張
            variables_.resize(index + 1);
        }
        return variables_[index];
    }` },
  choices: [
    `⟦v[2]⟧ の時点で子要素が 3 つに増える。最後の行は ⟦std::any_cast<float>⟧ が ⟦int⟧ を持つ ⟦any⟧ に対して行われるので、⟦std::bad_any_cast⟧ が投げられる`,
    `⟦int⟧ から ⟦float⟧ へ自動で変換され、⟦f = 3.0f⟧ になる`,
    `範囲外アクセスなので未定義動作になる`,
    `⟦f⟧ には 0 が入る`,
  ],
  answer: [0],
  exp: `- ⟦operator[]⟧ は範囲外の添字を指定されると ⟦resize⟧ して要素を増やします（JSON のような入れ子のツリーを作るための動き）
- 変換演算子 ⟦operator T()⟧ は ⟦std::any_cast<T>⟧ を使うので、**格納した型と完全に同じ型**でしか取り出せません。⟦int⟧ と ⟦float⟧ の間の暗黙の変換もしません

⟦any⟧ は型を消して何でも入れられる代わりに、取り出すときに正しい型を知っている必要があります。型名を文字列で比べてから取り出す ⟦GetTo<T>(typeName)⟧ もありますが、⟦type_info::name()⟧ の文字列はコンパイラによって違うので、移植性には注意が必要です。`,
  refs: [
    ['MS/AnyVector.h', 18, '⟦operator[]⟧（自動で拡張）'],
    ['MS/AnyVector.h', 79, '⟦GetTo⟧（⟦any_cast⟧）'],
  ],
},
{
  id: 'mystd-06', cat: 'mystd', lv: 3, type: 'multi',
  q: `⟦MyStd::NameMap⟧ の const メンバ関数について、正しい説明を**すべて**選んでください。`,
  code: { file: 'MS/NameMap.h', line: 17, src: R`
    mapped_type *TryGet(std::string_view name) { auto it = storage_.find(key_type(name)); return it == storage_.end() ? nullptr : &it->value; }
⊘    // const版は VectorMap の const 版APIを使う（以前は const_cast で const を外しており、
⊘    // begin()/end() const が書き換え可能なイテレータを返して const の約束を破っていた）
    const mapped_type *TryGet(std::string_view name) const {
        auto it = storage_.find(key_type(name));
        return it == storage_.end() ? nullptr : &it->value;
    }
    mapped_type &Get(std::string_view name) { return storage_.at(key_type(name)).value; }
    const mapped_type &Get(std::string_view name) const { return storage_.at(key_type(name)).value; }
...
    auto begin() const { return storage_.begin(); }
    auto end() const { return storage_.end(); }` },
  choices: [
    `const 版の ⟦TryGet⟧ ⟦Get⟧ は、⟦VectorMap⟧ の const 版の ⟦find⟧ ⟦at⟧ が呼ばれるので、⟦const_cast⟧ は要らない`,
    `⟦begin() const⟧ は ⟦VectorMap::begin() const⟧（中身は ⟦vector::cbegin()⟧）を返すので、const な ⟦NameMap⟧ をループするときは要素を書き換えられない`,
    `⟦const NameMap<int>& m⟧ を受け取った関数でも、⟦for (auto& e : m) e.value = 0;⟧ がコンパイルできる`,
    `const 版の ⟦TryGet⟧ は、見つからなかった名前を自動で追加する`,
    `⟦const_cast⟧ を使った時点で、どんな場合でも未定義動作になる`,
  ],
  answer: [0, 1],
  exp: `const メンバ関数の中では ⟦storage_⟧ も const として扱われるので、⟦storage_.find(...)⟧ ⟦storage_.at(...)⟧ ⟦storage_.begin()⟧ は ⟦VectorMap⟧ の **const 版**が選ばれます。const 版は const の参照や ⟦const_iterator⟧ を返すので、そこから要素を書き換えることはできず、⟦for (auto& e : m) e.value = 0;⟧ はコンパイルエラーになります。

以前の ⟦VectorMap⟧ には ⟦find⟧ ⟦at⟧ ⟦begin⟧ ⟦end⟧ の const 版が無く、⟦NameMap⟧ は ⟦const_cast⟧ で const を外して呼んでいました。

- ⟦const_cast⟧ で const を外すこと自体は未定義動作ではない。未定義になるのは「**最初から const として作られたオブジェクトを書き換えた**とき」で、検索して位置を返すだけの ⟦TryGet⟧ ⟦Get⟧ は問題なかった
- ただし ⟦begin() const⟧ は書き換え可能なイテレータをそのまま返していたので、const な ⟦NameMap⟧ の要素をループの中で書き換えられた（const の約束を破る穴）。⟦static const NameMap<int> table = ...;⟧ のように元から const なオブジェクトでやると、本当に未定義動作になる

そこで ⟦VectorMap⟧ 側に const 版を用意して、⟦NameMap⟧ から ⟦const_cast⟧ を無くしました。あわせて、このファイルに無かった ⟦#pragma once⟧ も足しています（2か所以上から読み込むと、クラスの再定義エラーになるため）。`,
  refs: [
    ['MS/NameMap.h', 20, '⟦TryGet⟧（const 版）'],
    ['MS/NameMap.h', 37, '⟦begin() const⟧'],
    ['MS/VectorMap.h', 124, '⟦VectorMap::find⟧ の const 版'],
    ['MS/VectorMap.h', 132, '⟦VectorMap::begin() const⟧'],
    ['MS/NameMap.h', 1, '⟦#pragma once⟧'],
  ],
},
{
  id: 'mystd-07', cat: 'mystd', lv: 1, type: 'single',
  q: `⟦MyStd::OnlyPointer<T>⟧ に対して次のコードを実行しました。最後に ⟦p.Get()⟧ が指しているのはどれですか。

⟦OnlyPointer<Foo> p;⟧
⟦p = &a;⟧
⟦p = &b;⟧`,
  code: { file: 'MS/OnlyPointer.h', line: 11, src: R`
    void operator=(T *ptr) {
        if (ptr == nullptr) {
            Reset();
            return;
        }
        if (ptr_ != nullptr) {
            return;
        }
        ptr_ = ptr;
    }` },
  choices: [
    `⟦&a⟧（すでにポインタを持っているときは、nullptr 以外の代入を無視する）`,
    `⟦&b⟧（普通のポインタと同じく上書きされる）`,
    `nullptr（2回目の代入でリセットされる）`,
    `例外が投げられる`,
  ],
  answer: [0],
  exp: `名前のとおり「**一度だけ設定できるポインタ**」です。nullptr を代入したときだけ ⟦Reset()⟧ され、その後なら別のポインタを設定できます。持ち主ではない（⟦delete⟧ はしない）ただの参照用ポインタで、「初期化で一度だけ設定して、うっかり別のものに差し替えないようにする」ための部品です。

気を付けたい点:
- ⟦operator=⟧ が ⟦void⟧ を返すので ⟦a = b = ptr⟧ とは書けない
- 2回目の代入が**黙って無視される**ので、間違って差し替えようとしても気付けない（デバッグビルドだけでも ⟦assert⟧ を入れると安全）
- ⟦OnlyPointer(T*)⟧ のコンストラクタが ⟦explicit⟧ でないので、⟦T*⟧ から暗黙に変換される`,
  refs: [
    ['MS/OnlyPointer.h', 11, '⟦operator=⟧'],
  ],
},
{
  id: 'mystd-08', cat: 'mystd', lv: 3, type: 'single',
  q: `⟦MyStd::UniversalIndex::GetIndex⟧ に、文字列リテラルを直接 ⟦GetIndex("Player")⟧ と渡しました。どうなりますか。`,
  code: { file: 'MS/UniversalIndex.h', line: 40, src: R`
⊘    /// @brief 文字列インデックス取得（文字列リテラル・char* 用）
⊘    /// @details この多重定義が無いと、GetIndex("abc") は変換の要らない可変長テンプレート版が選ばれ、
⊘    ///          文字列の中身ではなくポインタのアドレスで比較されてしまう
    static size_t GetIndex(const char *str) {
        return GetIndex(std::string(str ? str : ""));
    }
...
    template <typename... Args>
    static size_t GetIndex(const Args&... args) {
        using Key = std::tuple<KeyElement<Args>...>;
        // 丸括弧だと Key key(KeyElement<Args>(args)...) が関数宣言と解釈される（most vexing parse）ため波括弧で初期化する
        return GetIndexForKey<Key>(Key{ KeyElement<Args>(args)... });
    }` },
  choices: [
    `⟦GetIndex(const char*)⟧ が選ばれ、中で ⟦std::string⟧ にして文字列版を呼ぶ。⟦GetIndex(std::string("Player"))⟧ と同じインデックスになる`,
    `可変長テンプレート版が選ばれ、キーが ⟦std::tuple<char*>⟧ になる。文字列の中身ではなくポインタのアドレスで比較される`,
    `⟦const char*⟧ 版とテンプレート版がどちらも完全一致なので、呼び出しが曖昧になりコンパイルエラーになる`,
    `⟦std::string⟧ に暗黙変換されて、⟦const std::string&⟧ 版が直接呼ばれる`,
  ],
  answer: [0],
  exp: `⟦"Player"⟧ の型は ⟦const char[7]⟧ です。候補ごとの変換は次のとおりです。

- ⟦GetIndex(const std::string&)⟧: ⟦std::string⟧ へのユーザー定義変換が必要（順位が低い）
- ⟦GetIndex(const char*)⟧: 配列からポインタへの変換だけ（完全一致と同じ順位）
- ⟦GetIndex(const Args&...)⟧: ⟦Args = char[7]⟧ と推論され、配列への参照として完全一致

後ろの2つは同じ順位ですが、「同じ順位ならテンプレートでない関数を優先する」という規則で ⟦const char*⟧ 版が選ばれます。中で ⟦std::string⟧ にして文字列版を呼ぶので、中身で比較されます。

可変長版でも、⟦KeyElement⟧ で ⟦char*⟧ ⟦const char*⟧（配列は decay 後）を ⟦std::string⟧ に置き換えてキーを作るので、⟦GetIndex(1, "abc")⟧ と ⟦GetIndex(1, std::string("abc"))⟧ は同じインデックスになります。表は ⟦GetIndexForKey<Key>⟧ の中に置き、引数の型（⟦char[4]⟧ か ⟦std::string⟧ か）ではなく**変換後のキーの型ごと**に1つにしています。

以前はこの多重定義も変換も無く、テンプレート版が選ばれてキーが ⟦std::tuple<char*>⟧ になり、**ポインタのアドレス**で比較・ハッシュされていました。同じ文字列リテラルが1か所にまとめられるかはコンパイラ次第（MSVC の ⟦/GF⟧ など）なので、別の翻訳単位から呼ぶと別のインデックスが返ることがありました。

ちなみに、⟦GetIndex<T>()⟧（型ごと）、文字列版、タプル版はすべて同じカウンター ⟦currentIndex_⟧ から番号をもらうので、種類が違っても番号がぶつかることはありません。`,
  refs: [
    ['MS/UniversalIndex.h', 43, '⟦const char*⟧ 版'],
    ['MS/UniversalIndex.h', 28, '文字列版'],
    ['MS/UniversalIndex.h', 52, '可変長テンプレート版'],
    ['MS/UniversalIndex.h', 63, '⟦GetIndexForKey⟧（キーの型ごとの表）'],
    ['MS/UniversalIndex.h', 79, '⟦KeyElement⟧（文字列ポインタを std::string に）'],
    ['MS/UniversalIndex.h', 100, '共有カウンター ⟦currentIndex_⟧'],
  ],
},
]);
