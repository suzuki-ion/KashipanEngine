// 入力
QUIZ.add([
{
  id: 'input-01', cat: 'input', lv: 1, type: 'single',
  q: `あるキーを押し始めてから 3 フレームの間押し続けました。各フレームの ⟦Keyboard::IsTrigger⟧ の値はどうなりますか。`,
  code: { file: 'KE/Input/Keyboard.cpp', line: 110, src: R`
bool Keyboard::IsDown(Key key) const {
    const auto idx = ToIndex_(key);
    return (idx < current.size()) ? ((current[idx] & 0x80) != 0) : false;
}

bool Keyboard::WasDown(Key key) const {
    const auto idx = ToIndex_(key);
    return (idx < previous.size()) ? ((previous[idx] & 0x80) != 0) : false;
}

bool Keyboard::IsTrigger(Key key) const {
    return IsDown(key) && !WasDown(key);
}` },
  choices: [
    `true → false → false`,
    `true → true → true`,
    `false → true → true`,
    `true → false → true`,
  ],
  answer: [0],
  exp: `⟦Keyboard::Update⟧ はフレームの先頭で ⟦previous = current⟧ として前フレームの状態を残し、そのあと現在の状態を読み直します。

- 1 フレーム目: 今押されている・前は押されていない → **true**
- 2・3 フレーム目: 前も押されていた → false

⟦IsRelease⟧ は逆に「今は離されていて、前は押されていた」で判定します。状態は 1 キーあたり 1 バイトで、押されているときは ⟦0x80⟧ のビットを立てています（DirectInput のキーボード状態と同じ表し方）。`,
  refs: [
    ['KE/Input/Keyboard.cpp', 85, '⟦Keyboard::Update⟧'],
    ['KE/Input/Keyboard.cpp', 120, '⟦IsTrigger⟧'],
  ],
},
{
  id: 'input-02', cat: 'input', lv: 2, type: 'multi',
  q: `⟦Keyboard::Update⟧ の実装について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Input/Keyboard.cpp', line: 96, src: R`
⊘    // GameInputの最新レポートは個別デバイスの状態。複合デバイスなどの別レポートで
⊘    // 保持中のキーが消えないよう、Windows全体の現在の押下状態を使う。
    for (int virtualKey = VK_BACK; virtualKey < 256; ++virtualKey) {
        if ((GetAsyncKeyState(virtualKey) & 0x8000) == 0) continue;
        ++rawDownCount_;
        const Key key = FromVirtualKey(static_cast<std::uint8_t>(virtualKey));
        if (key == Key::Unknown) continue;
        current[ToIndex_(key)] = 0x80;
    }
    current[ToIndex_(Key::Shift)] |= current[ToIndex_(Key::LeftShift)] | current[ToIndex_(Key::RightShift)];
    current[ToIndex_(Key::Control)] |= current[ToIndex_(Key::LeftControl)] | current[ToIndex_(Key::RightControl)];
    current[ToIndex_(Key::Alt)] |= current[ToIndex_(Key::LeftAlt)] | current[ToIndex_(Key::RightAlt)];` },
  choices: [
    `⟦GetAsyncKeyState⟧ の最上位ビット（⟦0x8000⟧）で「今押されているか」を判定している`,
    `⟦GetAsyncKeyState⟧ は Windows 全体のキー状態を返すので、ゲームのウィンドウにフォーカスが無くても押下を検出する`,
    `左右どちらかの Shift が押されていれば ⟦IsDown(Key::Shift)⟧ も true になる`,
    `GameInput の各デバイスのレポートを合成してキー状態を作っている`,
    `ウィンドウメッセージの ⟦WM_KEYDOWN⟧ を受け取ってキー状態を更新している`,
  ],
  answer: [0, 1, 2],
  exp: `- ⟦GetAsyncKeyState⟧ の戻り値は、最上位ビットが「今押されている」、最下位ビットが「前回の呼び出し以降に押された」です。ここでは前者だけを使っています
- これはシステム全体の状態なので、**フォーカスの無いウィンドウでも反応します**。複数ウィンドウを持つエディターでは便利な一方、別アプリでの入力を拾う可能性があります
- 左右を区別しない ⟦Shift⟧ ⟦Control⟧ ⟦Alt⟧ は、左右のビットを OR して作ります

コメントにある通り、GameInput のレポートは**デバイスごと**なので、複合デバイス（キーボード機能を持つマウスなど）の別のレポートが来ると、押しっぱなしのキーが消えてしまうことがありました。そのため OS 全体の状態を読む方法に切り替えています。`,
  refs: [
    ['KE/Input/Keyboard.cpp', 96, '⟦GetAsyncKeyState⟧ を使う理由'],
  ],
},
{
  id: 'input-03', cat: 'input', lv: 2, type: 'single',
  q: `コントローラーのデッドゾーン処理 ⟦ApplyDeadZone(v, dz)⟧ を、スティックの x・y にそれぞれ適用しています。dz = 8000 で、スティックの生の値が (x = 7000, y = 20000) のとき、処理後の値はどれですか。`,
  code: { file: 'KE/Input/Controller.cpp', line: 22, src: R`
std::int16_t ApplyDeadZone(std::int16_t v, std::int16_t dz) {
    if (v < +dz && v > -dz) return 0;
    return v;
}` },
  choices: [
    `(0, 20000)`,
    `(7000, 20000)`,
    `(0, 0)`,
    `(0, 12000)`,
  ],
  answer: [0],
  exp: `軸ごとに独立して「|v| < dz なら 0」にしているので、x = 7000 だけが 0 になります。

この方式は**四角いデッドゾーン**（軸ごとのデッドゾーン）です。

- 長所: 真上や真横に倒したとき、もう片方の軸の小さなぶれが消えるので、まっすぐ入力しやすい
- 短所: 斜め方向は、両方の軸が dz を超えるまで反応しないので、斜めの入り始めが遅れる。値も dz を引いて再スケールしないので、デッドゾーンの境目で 0 から急に 8000 へ跳ぶ

スティックの長さ √(x² + y²) で判定する**円形のデッドゾーン**や、境目から 0〜1 に再スケールする方法を使う実装もあります。`,
  refs: [
    ['KE/Input/Controller.cpp', 22, '⟦ApplyDeadZone⟧'],
  ],
},
{
  id: 'input-04', cat: 'input', lv: 3, type: 'single',
  q: `InputCommand のアクション ⟦"MoveX"⟧ に、次の3つのバインドが**この順番で**登録されていて、すべてトリガーされています。⟦Evaluate("MoveX")⟧ が返す値はいくつですか。

1. D キー（値 +1.0）
2. スティック（値 +0.6）
3. A キー（値 −1.0）`,
  code: { file: 'KE/Input/InputCommand.cpp', line: 180, src: R`
InputCommand::ReturnInfo InputCommand::Evaluate(const std::string& action) const {
    if (!input_) return MakeReturnInfo(false, 0.0f);

    auto it = bindings_.find(action);
    if (it == bindings_.end() || it->second.empty()) {
        return MakeReturnInfo(false, 0.0f);
    }

    bool anyTriggered = false;
    float value = 0.0f;

    for (const auto& b : it->second) {
        ReturnInfo ri = EvaluateBinding(b);
        anyTriggered = anyTriggered || ri.Triggered();
        if (ri.Triggered()) {
            value = std::clamp(value + ri.Value(), -1.0f, 1.0f);
        }
    }

    return MakeReturnInfo(anyTriggered, value);
}` },
  choices: [`0.0`, `0.6`, `1.0`, `−1.0`],
  answer: [0],
  exp: `⟦clamp⟧ が**足すたびに**かかっていることがポイントです。

1. 0 + 1.0 = 1.0
2. 1.0 + 0.6 = 1.6 → **1.0 に切り詰め**
3. 1.0 − 1.0 = **0.0**

全部足してから最後に clamp すれば 0.6 になるので、結果が**バインドの登録順に依存**しています。例えば順番が 3 → 1 → 2 なら −1.0 → 0.0 → 0.6 で 0.6 です。

「キーとスティックを同時に使う」ような場面はまれですが、合計してから1回だけ clamp する方が直感に合います。ゲームパッドとキーボードの入力を合算する設計では、このような順序依存に注意が必要です。`,
  refs: [
    ['KE/Input/InputCommand.cpp', 180, '⟦Evaluate⟧'],
  ],
},
{
  id: 'input-05', cat: 'input', lv: 2, type: 'single',
  q: `Controller はゲームパッドの入力を GameInput API で読んでいます。ボタンの状態はどのような形で保持していますか。`,
  code: { file: 'KE/Input/Controller.cpp', line: 170, src: R`
std::uint16_t Controller::ButtonsToXInputMask(std::uint32_t b) noexcept {
⊘    // XInput.h を include せず互換性を保つため、値を XInput.h から複製している
    constexpr std::uint16_t X_DPAD_UP = 0x0001;
    constexpr std::uint16_t X_DPAD_DOWN = 0x0002;
    ...
    constexpr std::uint16_t X_A = 0x1000;
    constexpr std::uint16_t X_B = 0x2000;
    constexpr std::uint16_t X_X = 0x4000;
    constexpr std::uint16_t X_Y = 0x8000;

    std::uint16_t mask = 0;

    if (b & GameInputGamepadDPadUp) mask |= X_DPAD_UP;
    if (b & GameInputGamepadDPadDown) mask |= X_DPAD_DOWN;` },
  choices: [
    `GameInput のボタンのビットを、XInput と同じ値のビットマスク（16 ビット）に変換して持つ。XInput.h はインクルードせず、定数を複製している`,
    `ボタンごとに bool の配列を持つ`,
    `GameInput のビットマスクをそのまま持ち、XInput との互換性は無い`,
    `XInput API で直接ボタンを読み、GameInput はスティックにだけ使う`,
  ],
  answer: [0],
  exp: `入力の読み取りは新しい GameInput API で行い、エンジン内部やゲーム側に見せる形は昔からある **XInput の形式**（⟦XINPUT_GAMEPAD⟧ と同じビット配置・スティックは int16）にそろえています。

- XInput に慣れたコードがそのまま使える
- XInput.h をインクルードしないので、XInput ライブラリへの依存が増えない
- スティックは GameInput の float（−1〜1）を ⟦int16⟧ の範囲（最大 32767）に変換して持つ。デッドゾーンもこの整数値で判定する（input-03）

GameInput 自体は ⟦GameInput.dll⟧ を実行時に読み込んで ⟦GameInputCreate⟧ で初期化します（Mouse.cpp）。`,
  refs: [
    ['KE/Input/Controller.cpp', 170, '⟦ButtonsToXInputMask⟧'],
    ['KE/Input/Controller.cpp', 18, 'スティックの最大値（int16）'],
    ['KE/Input/Mouse.cpp', 34, '⟦GameInputCreate⟧'],
  ],
},
]);
