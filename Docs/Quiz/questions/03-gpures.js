// GPUリソースとデスクリプタ
QUIZ.add([
{
  id: 'gpures-01', cat: 'gpures', lv: 2, type: 'single',
  q: `予約レンジ無し・デスクリプタ数 8 のヒープで、次の順に操作しました。最後の確保で得られるインデックスはいくつですか。

1. 3回続けて確保する
2. 2番目に確保したハンドルを解放する
3. もう1回確保する`,
  code: { file: 'KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', line: 18, src: R`
std::unique_ptr<DescriptorHandleInfo> DescriptorHeapBase::AllocateFrom(std::vector<uint32_t> &pool) {
    ...
    // 空いているデスクリプタインデックスを取得
    UINT index = pool.back();
    pool.pop_back();
    ...
}
...
void DescriptorHeapBase::FreeDescriptorHandle(Passkey<DescriptorHandleInfo>, UINT index) {
    ...
    if (index < reservedCount_) {
        freeReservedIndices_.push_back(index);
    } else {
        freeIndices_.push_back(index);
    }
}

DescriptorHeapBase::DescriptorHeapBase(ID3D12Device *device, D3D12_DESCRIPTOR_HEAP_TYPE type, UINT numDescriptors, D3D12_DESCRIPTOR_HEAP_FLAGS flags, UINT reservedCount) {
    ...
    const UINT generalCount = numDescriptors_ - reservedCount_;
    freeIndices_.reserve(generalCount);
    for (UINT i = 0; i < generalCount; ++i) {
        freeIndices_.push_back(numDescriptors_ - 1 - i);
    }` },
  choices: [`1`, `3`, `7`, `0`],
  answer: [0],
  exp: `フリーリストは ⟦std::vector⟧ を**スタック（LIFO）**として使っています。

- 初期状態: ⟦[7, 6, 5, 4, 3, 2, 1, 0]⟧（降順に積むので、末尾が 0）
- 3回確保: 末尾から取り出して 0 → 1 → 2。残りは ⟦[7, 6, 5, 4, 3]⟧
- インデックス 1 を解放: 末尾に積まれて ⟦[7, 6, 5, 4, 3, 1]⟧
- もう1回確保: 末尾の **1** が返る

降順に積んでおくことで、最初は 0, 1, 2… と**昇順に払い出され**、デバッグ時にインデックスが読みやすくなります。直前に解放したスロットをすぐ再利用するので、使用範囲がヒープの先頭付近にまとまるという利点もあります。確保も解放も O(1) です。`,
  refs: [
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 18, '⟦AllocateFrom⟧'],
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 60, '⟦FreeDescriptorHandle⟧'],
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 106, 'フリーリストを降順で初期化'],
  ],
},
{
  id: 'gpures-02', cat: 'gpures', lv: 2, type: 'single',
  q: `デスクリプタを確保すると ⟦std::unique_ptr<DescriptorHandleInfo>⟧ が返ります。この設計の説明として正しいものはどれですか。`,
  code: { file: 'KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', line: 7, src: R`
DescriptorHandleInfo::~DescriptorHandleInfo() {
    owner_->FreeDescriptorHandle({}, index);
}` },
  choices: [
    `ハンドルが破棄されると、デストラクタが確保元ヒープのフリーリストへインデックスを自動で戻す（RAII で解放漏れを防ぐ）。GPU の使用完了は待たないので、毎フレーム GPU 完了を待つエンジンの同期方式が前提になっている`,
    `参照カウント方式で、最後の参照が消えたときに GPU の使用完了を待ってから返却する`,
    `ハンドルを破棄しても返却されないので、ヒープを作り直すまでインデックスは再利用されない`,
    `⟦DescriptorHandleInfo⟧ はコピーして共有する前提で、どのコピーが破棄されても返却される`,
  ],
  answer: [0],
  exp: `⟦DescriptorHandleInfo⟧ は CPU/GPU ハンドルとインデックスを持ち、デストラクタで ⟦owner_->FreeDescriptorHandle⟧ を呼びます。⟦FreeDescriptorHandle⟧ は ⟦Passkey<DescriptorHandleInfo>⟧ を要求するので、**ハンドル自身のデストラクタからしか呼べません**（core-01 の Passkey）。

- ⟦unique_ptr⟧ なので所有者は1人に決まり、二重解放が起きない
- インデックスが予約レンジ内ならそちらのリストへ、それ以外は汎用リストへ戻る

注意点として、返却は**即座**に行われます。GPU が前のフレームでまだそのデスクリプタを読んでいる間に再利用されると、内容が書き換わってしまいます。このエンジンは毎フレーム GPU の完了を待つ（dx12-01）ので成り立っていますが、複数フレームを並行させる設計に変える場合は「数フレーム後に返却する」遅延解放が必要になります。

また、所有元のヒープが**ハンドルより長生きする**ことも前提です。`,
  refs: [
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 7, 'デストラクタでの自動返却'],
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.cpp', 60, '返却先のプールを選ぶ'],
  ],
},
{
  id: 'gpures-03', cat: 'gpures', lv: 2, type: 'single',
  q: `SRV ヒープは「⟦srvDescriptorHeapSize + maxTextures⟧」個で作られ、先頭 ⟦[0, maxTextures)⟧ がテクスチャ専用の予約レンジになっています。テクスチャ用の領域をヒープの先頭に分けている一番の理由はどれですか。`,
  code: { file: 'KE/Assets/TextureManager.cpp', line: 173, src: R`
    const auto baseHandle = sSrvHeap->GetReservedRangeBaseGpuHandle();
    if (baseHandle.ptr == 0 || h.ptr < baseHandle.ptr) return 0;

    const SIZE_T incrementSize = sDevice->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);
    if (incrementSize == 0) return 0;

    const UINT64 diff = h.ptr - baseHandle.ptr;
    const UINT64 index = diff / incrementSize;
    if (index >= sSrvHeap->GetReservedCount()) return 0;
    return static_cast<std::uint32_t>(index);` },
  choices: [
    `シェーダーが ⟦gTextures[index]⟧ のように「テクスチャの配列」として参照する（バインドレス）には、テクスチャの SRV が連続した領域に並んでいる必要がある。一時的な SRV（ScreenBuffer など）と混ざらないよう専用の領域にし、その先頭を1回バインドするだけで済ませている`,
    `GPU はヒープの先頭にあるデスクリプタを優先的にキャッシュするため`,
    `D3D12 の仕様で、テクスチャ用 SRV はヒープのインデックス 0 から置かなければならないため`,
    `テクスチャを読み込む順番と描画する順番をそろえ、ソートを不要にするため`,
  ],
  answer: [0],
  exp: `**バインドレステクスチャ**の仕組みです。シェーダー側は境界無しの配列（⟦Texture2D gTextures[]⟧ など）としてテクスチャを宣言し、マテリアルが持つ**インデックス**で参照します。ルートシグネチャ側では、予約レンジの先頭ハンドル（＝ヒープの先頭）を1回バインドするだけです。

インデックスは「GPU ハンドルと予約レンジ先頭との差 ÷ デスクリプタ1個のサイズ」で求めています（上のコード）。予約レンジ外を指していれば 0 を返します。

- テクスチャを切り替えるたびにデスクリプタテーブルを差し替える必要がない
- そのため描画リストのソートキーにテクスチャを含めなくてよい（render-08）
- ⟦maxTextures⟧ を超えるとテクスチャを登録できないので、上限は設定値で調整する`,
  refs: [
    ['KE/Assets/TextureManager.cpp', 156, '⟦GetTextureBindlessIndex⟧'],
    ['KE/Core/DirectXCommon.cpp', 65, 'SRV ヒープのサイズと予約数'],
    ['KE/Core/DirectX/DescriptorHeaps/DescriptorHeapBase.h', 46, '予約レンジ用の API'],
  ],
},
{
  id: 'gpures-04', cat: 'gpures', lv: 1, type: 'single',
  q: `⟦TextureManager::GetTextureBindlessIndex⟧ は、無効なハンドルや見つからないテクスチャに対して 0 を返します。0 を返しても描画が破綻しない理由はどれですか。`,
  choices: [
    `⟦LoadAllFromAssetsFolder⟧ が他のどのテクスチャよりも先に ⟦white1x1.png⟧ を読み込むので、インデックス 0 は必ず白の 1×1 テクスチャになる。色に掛けても値が変わらない安全な代わりになる`,
    `インデックス 0 のデスクリプタは D3D12 が自動で「黒」を返す null デスクリプタになるため`,
    `0 が返るとシェーダー側でサンプリング自体を省略する分岐があるため`,
    `インデックス 0 には直前に使ったテクスチャが残っているので、見た目の変化が少ないため`,
  ],
  answer: [0],
  exp: `予約レンジは先頭から順に払い出される（gpures-01 の LIFO と同じ仕組み）ので、最初に読み込んだテクスチャがインデックス 0 になります。⟦LoadAllFromAssetsFolder⟧ は意図して ⟦white1x1.png⟧ を最初に読み込んでいます。

白 (1, 1, 1, 1) は乗算で値を変えないので、「テクスチャ無しのマテリアル」も「読み込みに失敗したテクスチャ」も、マテリアル色だけで描画されます。シェーダーに「テクスチャがあるか」の分岐を入れずに済むのが利点です。`,
  refs: [
    ['KE/Assets/TextureManager.cpp', 156, '戻り値 0 に関するコメント'],
    ['KE/Assets/TextureManager.cpp', 251, '⟦LoadAllFromAssetsFolder⟧'],
  ],
},
{
  id: 'gpures-05', cat: 'gpures', lv: 1, type: 'single',
  q: `⟦AlignConstantBufferSize(300)⟧ の戻り値はいくつですか。`,
  code: { file: 'KE/Graphics/Resources/ConstantBufferResource.cpp', line: 8, src: R`
constexpr size_t AlignConstantBufferSize(size_t size) {
    constexpr size_t kAlignmentMask = D3D12_CONSTANT_BUFFER_DATA_PLACEMENT_ALIGNMENT - 1;
    return (size + kAlignmentMask) & ~kAlignmentMask;
}` },
  choices: [`512`, `300`, `304`, `1024`],
  answer: [0],
  exp: `⟦D3D12_CONSTANT_BUFFER_DATA_PLACEMENT_ALIGNMENT⟧ は **256** です。定数バッファビューのサイズと配置は 256 バイト単位でなければなりません。

(300 + 255) & ~255 = 555 & ~255 = **512**

「⟦(x + (A − 1)) & ~(A − 1)⟧」は、A の倍数に切り上げる定番のビット演算です。下位ビットを切り捨てる前に A−1 を足しておくことで、切り捨てではなく切り上げになります。A が 2 の累乗のときだけ使える方法です。`,
  refs: [
    ['KE/Graphics/Resources/ConstantBufferResource.cpp', 8, '⟦AlignConstantBufferSize⟧'],
  ],
},
{
  id: 'gpures-06', cat: 'gpures', lv: 2, type: 'multi',
  q: `⟦IGraphicsResource::TransitionTo⟧ の動作として**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Graphics/Resources/IGraphicsResource.cpp', line: 138, src: R`
    const D3D12_RESOURCE_STATES before = GetCurrentState();
    if (before == desiredState) {
        return true;
    }

    D3D12_RESOURCE_BARRIER barrierDesc{};
    barrierDesc.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;
    barrierDesc.Flags = D3D12_RESOURCE_BARRIER_FLAG_NONE;
    barrierDesc.Transition.pResource = resource_;
    barrierDesc.Transition.StateBefore = before;
    barrierDesc.Transition.StateAfter = desiredState;
    barrierDesc.Transition.Subresource = D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;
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
  choices: [
    `追跡している現在の状態と同じ状態を要求された場合は、バリアを発行しない`,
    `すべてのサブリソース（ミップ・配列スライス）をまとめて遷移させる`,
    `1回の ⟦ResourceBarrier⟧ で TRANSITION バリアを1つ発行する`,
    `UAV の読み書きの順番を保証する UAV バリアも自動で発行する`,
    `バリアを記録した直後にコマンドリストを実行する`,
  ],
  answer: [0, 1, 2],
  exp: `リソースは「取り得る状態のリスト（⟦transitionStates_⟧）」とその中の位置（⟦currentStateIndex_⟧）に加えて、実際に遷移させた状態そのもの（⟦currentState_⟧）を持ち、⟦GetCurrentState()⟧ は ⟦currentState_⟧ を返します。

- 同じ状態ならバリア不要なので何もしない
- ⟦D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES⟧ で全体を一度に遷移
- TRANSITION バリアを1つ記録するだけ。UAV バリアは別の処理（例: ブルーノイズ生成の ⟦UavBarrier⟧）で明示的に発行する
- ⟦ResourceBarrier⟧ はコマンドを**記録するだけ**で、実行されるのはフレーム末尾の ⟦ExecuteCommandLists⟧

リストに無い状態（例: 読み戻し用の COPY_SOURCE）へ遷移した場合も ⟦currentState_⟧ は更新されるので、次のバリアの「遷移前の状態」が実際と食い違いません。リストの位置は、リストにある状態のときだけ合わせます（⟦TransitionToNext⟧ が「次」を決めるのに使う）。以前は位置だけで状態を覚えていたため、リスト外の状態へ遷移すると追跡が古いままになる不具合がありました（「コードレビュー」カテゴリで扱っています）。`,
  refs: [
    ['KE/Graphics/Resources/IGraphicsResource.cpp', 127, '⟦TransitionTo⟧'],
    ['KE/Graphics/Resources/IGraphicsResource.h', 94, '⟦GetCurrentState⟧'],
    ['KE/Graphics/Resources/IGraphicsResource.h', 147, '⟦currentState_⟧'],
  ],
},
]);
