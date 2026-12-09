// 数学ライブラリ
QUIZ.add([
{
  id: 'math-01', cat: 'math', lv: 3, type: 'single',
  q: `⟦Quaternion::Slerp⟧ では、q1 側の係数を ⟦s0 = cos θ − dot · sin θ / sin θ₀⟧（θ = θ₀ · t、dot = cos θ₀）で求めています。この ⟦s0⟧ と等しい式はどれですか。`,
  code: { file: 'KE/Math/Quaternion.h', line: 17, src: R`
    static Quaternion Slerp(const Quaternion &q1, const Quaternion &q2, float t) noexcept {
        float dot = q1.x * q2.x + q1.y * q2.y + q1.z * q2.z + q1.w * q2.w;
        Quaternion q2Copy = q2;
        if (dot < 0.0f) {
            dot = -dot;
            q2Copy.x = -q2Copy.x;
            q2Copy.y = -q2Copy.y;
            q2Copy.z = -q2Copy.z;
            q2Copy.w = -q2Copy.w;
        }
        const float dotThreshold = 0.9995f;
        if (dot > dotThreshold) {
            Quaternion result = q1 + (q2Copy - q1) * t;
            return result.Normalize();
        }
        float theta0 = std::acos(dot);
        float theta = theta0 * t;
        float sinTheta = std::sin(theta);
        float sinTheta0 = std::sin(theta0);
        float s0 = std::cos(theta) - dot * sinTheta / sinTheta0;
        float s1 = sinTheta / sinTheta0;
        return (q1 * s0) + (q2Copy * s1);
    }` },
  choices: [
    `⟦sin((1 − t)θ₀) / sin θ₀⟧`,
    `⟦cos((1 − t)θ₀)⟧`,
    `⟦(1 − t)⟧`,
    `⟦sin(tθ₀) / sin θ₀⟧`,
  ],
  answer: [0],
  exp: `Slerp の一般形は ⟦q1 · sin((1−t)θ₀)/sin θ₀ + q2 · sin(tθ₀)/sin θ₀⟧ です。加法定理で分子を展開すると

sin(θ₀ − θ) = sin θ₀ cos θ − cos θ₀ sin θ

なので、sin θ₀ で割ると ⟦cos θ − cos θ₀ · sin θ / sin θ₀⟧ になり、cos θ₀ = dot ですからコードの式と一致します。sin を1回ぶん減らせる書き方です。

⟦s1 = sin(tθ₀) / sin θ₀⟧（選択肢 4）は q2 側の係数です。`,
  refs: [
    ['KE/Math/Quaternion.h', 17, '⟦Slerp⟧'],
  ],
},
{
  id: 'math-02', cat: 'math', lv: 1, type: 'single',
  q: `同じ ⟦Slerp⟧ で、内積が負のとき q2 の符号をすべて反転させているのはなぜですか。`,
  choices: [
    `q と −q は同じ回転を表す。内積が負だと 4 次元空間で 90° より離れていて、遠回り（180° を超える回転）の補間になるので、近い方の q2 を選ぶ`,
    `内積が負だと ⟦acos⟧ の引数が範囲外になり、NaN になるため`,
    `回転の向きを反転させ、逆再生するため`,
    `負の内積はクォータニオンが正規化されていない印なので、補正するため`,
  ],
  answer: [0],
  exp: `単位クォータニオンは回転を2重に覆っていて、⟦q⟧ と ⟦−q⟧ は同じ回転です。どちらを使っても終点の回転は同じですが、補間の途中経過が「短い方の弧」と「長い方の弧」に分かれます。内積が負の場合に反転すると、常に短い方（180° 以下）で補間できます。

ほかの分岐も見ておきましょう。

- ⟦dot > 0.9995⟧（ほぼ同じ向き）: θ₀ ≈ 0 で ⟦sin θ₀⟧ がほぼ 0 になり、割り算が不安定になるので、線形補間して正規化する（nlerp）。角度が小さければ誤差は無視できる
- ⟦acos⟧ の引数は反転後なので 0〜0.9995 に収まる`,
  refs: [
    ['KE/Math/Quaternion.h', 17, '⟦Slerp⟧'],
  ],
},
{
  id: 'math-03', cat: 'math', lv: 2, type: 'single',
  q: `⟦Matrix4x4MakeAffine(scale, rotate, translate)⟧ は ⟦S * (X * Y * Z) * T⟧ を返します。この行列を頂点 v に ⟦v * M⟧ の形で掛けたとき、変換が適用される順番はどれですか。`,
  code: { file: 'KE/Utilities/MathUtils/Matrix4x4.cpp', line: 191, src: R`
Matrix4x4 Matrix4x4MakeAffine(const Vector3 &scale, const Vector3 &rotate, const Vector3 &translate) noexcept {
    Matrix4x4 mX = Matrix4x4MakeRotateX(rotate.x);
    Matrix4x4 mY = Matrix4x4MakeRotateY(rotate.y);
    Matrix4x4 mZ = Matrix4x4MakeRotateZ(rotate.z);
    Matrix4x4 mT = Matrix4x4MakeTranslate(translate);
    Matrix4x4 mS = Matrix4x4MakeScale(scale);
    return mS * (mX * mY * mZ) * mT;
}` },
  choices: [
    `拡大縮小 → X 軸回転 → Y 軸回転 → Z 軸回転 → 平行移動`,
    `平行移動 → Z 軸回転 → Y 軸回転 → X 軸回転 → 拡大縮小`,
    `拡大縮小 → Z 軸回転 → Y 軸回転 → X 軸回転 → 平行移動`,
    `平行移動 → 拡大縮小 → X・Y・Z 軸回転`,
  ],
  answer: [0],
  exp: `このエンジンは**行ベクトル規約**（ベクトルを左から掛ける）です。⟦v * S * X * Y * Z * T⟧ は左から順に適用されるので、拡大縮小 → X → Y → Z → 平行移動 の順になります。

- 平行移動は4行目（⟦m[3][0..2]⟧）に入る（⟦MakeTranslate⟧）
- HLSL 側も ⟦mul(v, M)⟧ で同じ順番になり、⟦-Zpr⟧ で行優先にパックするので（pipe-04）、C++ の行列を転置せずにそのまま送れる

列ベクトル規約（⟦M * v⟧、OpenGL の流儀）なら掛ける順番が逆になり、同じ変換は ⟦T * Z * Y * X * S⟧ と書きます。`,
  refs: [
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 191, '⟦Matrix4x4MakeAffine⟧'],
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 132, '⟦Matrix4x4MakeTranslate⟧'],
  ],
},
{
  id: 'math-04', cat: 'math', lv: 2, type: 'multi',
  q: `⟦Matrix4x4MakePerspectiveFovMatrix⟧ が作る透視投影行列について、**正しいものをすべて**選んでください。`,
  code: { file: 'KE/Utilities/MathUtils/Matrix4x4.cpp', line: 212, src: R`
Matrix4x4 Matrix4x4MakePerspectiveFovMatrix(const float fovY, const float aspectRatio, const float nearClip, const float farClip) noexcept {
    const float cot = 1.0f / std::tan(fovY / 2.0f);
    return Matrix4x4(
        cot / aspectRatio,  0.0f,   0.0f,                                           0.0f,
        0.0f,               cot,    0.0f,                                           0.0f,
        0.0f,               0.0f,   farClip / (farClip - nearClip),                 1.0f,
        0.0f,               0.0f,   -(nearClip * farClip) / (farClip - nearClip),   0.0f
    );
}` },
  choices: [
    `左手座標系で、変換後の w にはビュー空間の z がそのまま入る（⟦m[2][3] = 1⟧）`,
    `深度は near で 0、far で 1 になる（D3D の 0〜1 の範囲）`,
    `x 方向の倍率は ⟦cot(fovY/2) / aspectRatio⟧ で、引数の画角は縦方向`,
    `精度を上げるため、near を 1・far を 0 にする reverse-Z を使っている`,
    `OpenGL と同じく、深度は −1〜1 の範囲になる`,
  ],
  answer: [0, 1, 2],
  exp: `深度を確かめてみます。z' = (z · f/(f−n) − nf/(f−n)) / z です。

- z = n: (nf − nf)/(f−n)/n = **0**
- z = f: (f² − nf)/(f−n)/f = **1**

と、D3D の深度範囲 0〜1 にそのまま収まります。⟦m[2][3] = 1⟧ なので w = z（カメラの前方が +z の左手座標系）です。縦の画角から ⟦cot⟧ を求め、横はアスペクト比で割って画角を合わせます。

reverse-Z（near → 1、far → 0 にして浮動小数の精度を遠方に回す手法）は使っていません。`,
  refs: [
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 212, '透視投影'],
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 222, '正射影'],
  ],
},
{
  id: 'math-05', cat: 'math', lv: 2, type: 'single',
  q: `カメラ位置 (0, 0, −10)、注視点 (0, 0, 0)、上方向 (0, 1, 0) で ⟦Matrix4x4MakeViewMatrix⟧ を作ったとき、4行目（平行移動成分）の xyz はどれですか。`,
  code: { file: 'KE/Utilities/MathUtils/Matrix4x4.cpp', line: 200, src: R`
Matrix4x4 Matrix4x4MakeViewMatrix(const Vector3 &eyePos, const Vector3 &targetPos, const Vector3 &upVector) noexcept {
    Vector3 zAxis = (targetPos - eyePos).Normalize();
    Vector3 xAxis = upVector.Cross(zAxis).Normalize();
    Vector3 yAxis = zAxis.Cross(xAxis).Normalize();
    return Matrix4x4(
        xAxis.x,            yAxis.x,            zAxis.x,            0.0f,
        xAxis.y,            yAxis.y,            zAxis.y,            0.0f,
        xAxis.z,            yAxis.z,            zAxis.z,            0.0f,
        -xAxis.Dot(eyePos), -yAxis.Dot(eyePos), -zAxis.Dot(eyePos), 1.0f
    );
}` },
  choices: [`(0, 0, 10)`, `(0, 0, −10)`, `(0, 10, 0)`, `(10, 0, 0)`],
  answer: [0],
  exp: `- z 軸 = 注視点 − カメラ = (0, 0, 10) を正規化して **(0, 0, 1)**（前方が +z の左手座標系）
- x 軸 = 上 × z = (0,1,0) × (0,0,1) = **(1, 0, 0)**
- y 軸 = z × x = (0,0,1) × (1,0,0) = **(0, 1, 0)**

平行移動は「カメラ位置を各軸に射影した値の符号反転」です。

- −x · eye = 0、−y · eye = 0、−z · eye = −(−10) = **10**

カメラから見ると、ワールド原点は前方 10 の位置にあるので、原点を変換すると (0, 0, 10) になる、という意味です。ビュー行列は「カメラのワールド行列の逆行列」で、回転部分は直交行列なので転置で、平行移動は内積で求められます。`,
  refs: [
    ['KE/Utilities/MathUtils/Matrix4x4.cpp', 200, '⟦Matrix4x4MakeViewMatrix⟧'],
  ],
},
{
  id: 'math-06', cat: 'math', lv: 2, type: 'single',
  q: `Animator の float タイムラインに、キー (時刻 0, 値 0)、(時刻 1, 値 10)、(時刻 2, 値 4) があります。duration は未設定（0）で、ループ再生します。時刻 3.5 での値はいくつですか。`,
  code: { file: 'KE/Objects/Components/Animator.cpp', line: 21, src: R`
float SampleFloatTimeline(const KeyframeTimeline &timeline, float time, bool loop) {
    if (timeline.keys.empty()) return 0.0f;
    if (timeline.keys.size() == 1) return std::get<float>(timeline.keys.front().value);

    const float lastKeyTime = timeline.keys.back().time;
    const float endTime = timeline.duration > 0.0f ? timeline.duration : lastKeyTime;
    if (endTime <= 0.0f) return std::get<float>(timeline.keys.back().value);

    float sampledTime = time;
    if (loop) {
        sampledTime = std::fmod(sampledTime, endTime);
        if (sampledTime < 0.0f) sampledTime += endTime;
    } else {
        sampledTime = std::clamp(sampledTime, 0.0f, endTime);
    }

    auto upper = std::upper_bound(timeline.keys.begin(), timeline.keys.end(), sampledTime,
        [](float t, const KeyframeNode &key) { return t < key.time; });
    if (upper == timeline.keys.begin()) return std::get<float>(timeline.keys.front().value);
    if (upper == timeline.keys.end()) return std::get<float>(timeline.keys.back().value);

    const auto &to = *upper;
    const auto &from = *(upper - 1);
    const float span = to.time - from.time;
    const float n = span > 0.0f ? (sampledTime - from.time) / span : 0.0f;
    return std::get<float>(from.value) + (std::get<float>(to.value) - std::get<float>(from.value)) * n;
}` },
  choices: [`7`, `4`, `10`, `5`],
  answer: [0],
  exp: `1. duration が 0 なので、終端は最後のキーの時刻 **2**
2. ループなので ⟦fmod(3.5, 2) = 1.5⟧
3. ⟦upper_bound⟧ で「1.5 より後の最初のキー」= 時刻 2 のキー（to）、その1つ前が時刻 1 のキー（from）
4. 割合 n = (1.5 − 1) / (2 − 1) = 0.5 → 10 + (4 − 10) × 0.5 = **7**

キーは時刻順に並んでいる前提で、二分探索（O(log キー数)）で区間を探しています。⟦upper_bound⟧ なので、時刻がキーとちょうど同じときは「そのキーから次のキーへ」の区間が選ばれます。

回転のタイムラインは同じ手順で区間を探し、線形補間の代わりに ⟦Quaternion::Slerp⟧ を使います。再生時刻は ⟦GetDeltaTime() * GetGameSpeed()⟧ で進めます。`,
  refs: [
    ['KE/Objects/Components/Animator.cpp', 21, 'float のサンプリング'],
    ['KE/Objects/Components/Animator.cpp', 49, '回転は Slerp で補間'],
  ],
},
]);
