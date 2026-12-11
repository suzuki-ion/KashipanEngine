#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include <cmath>

#include "Math/Matrix3x3.h"
#include "Math/Matrix4x4.h"
#include "Utilities/MathUtils.h"
#include "Utilities/RandomValue.h"

namespace KashipanEngine::ScriptBindingsInternal {

namespace {

/// @brief array<Vector2>@（制御点列）からVector2::CatmullRomPosition用のstd::vectorへ変換して呼び出す
Vector2 Vector2CatmullRomPosition(CScriptArray *points, float t, bool isLoop) {
    if (!points || points->GetSize() == 0) return Vector2::Zero();
    std::vector<Vector2> buffer(points->GetSize());
    for (asUINT i = 0; i < points->GetSize(); ++i) {
        buffer[i] = *static_cast<const Vector2 *>(points->At(i));
    }
    return Vector2::CatmullRomPosition(buffer, t, isLoop);
}

/// @brief array<Vector3>@（制御点列）からVector3::CatmullRomPosition用のstd::vectorへ変換して呼び出す
Vector3 Vector3CatmullRomPosition(CScriptArray *points, float t, bool isLoop) {
    if (!points || points->GetSize() == 0) return Vector3::Zero();
    std::vector<Vector3> buffer(points->GetSize());
    for (asUINT i = 0; i < points->GetSize(); ++i) {
        buffer[i] = *static_cast<const Vector3 *>(points->At(i));
    }
    return Vector3::CatmullRomPosition(buffer, t, isLoop);
}

} // namespace

void RegisterMathTypes(asIScriptEngine *engine) {
    // 全メンバがfloatのPOD型はネイティブ呼び出し規約のためにALLFLOATSの指定が必要
    constexpr asQWORD kMathClassFlags = asOBJ_APP_CLASS_ALLFLOATS | asOBJ_APP_CLASS_MORE_CONSTRUCTORS;

    asbind20::value_class<Vector2>(engine, "Vector2", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<float, float>("float x, float y")
        .property("float x", &Vector2::x)
        .property("float y", &Vector2::y)
        .opNeg()
        .opAdd()
        .opSub()
        .opDiv()
        .opEquals()
        .opAddAssign()
        .opSubAssign()
        .method("Vector2 opMul(float) const", [](const Vector2 &v, float s) -> Vector2 { return v * s; })
        .method("Vector2 opMul_r(float) const", [](const Vector2 &v, float s) -> Vector2 { return s * v; })
        .method("Vector2 opDiv(float) const", [](const Vector2 &v, float s) -> Vector2 { return v / s; })
        .method("float Dot(const Vector2 &in) const", &Vector2::Dot)
        .method("float Cross(const Vector2 &in) const", &Vector2::Cross)
        .method("float Length() const", &Vector2::Length)
        .method("float LengthSquared() const", &Vector2::LengthSquared)
        .method("Vector2 Normalize() const", &Vector2::Normalize)
        .method("float Distance(const Vector2 &in) const", &Vector2::Distance);

    asbind20::value_class<Vector3>(engine, "Vector3", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<float, float, float>("float x, float y, float z")
        .property("float x", &Vector3::x)
        .property("float y", &Vector3::y)
        .property("float z", &Vector3::z)
        .opNeg()
        .opAdd()
        .opSub()
        .opDiv()
        .opEquals()
        .opAddAssign()
        .opSubAssign()
        .method("Vector3 opMul(float) const", [](const Vector3 &v, float s) -> Vector3 { return v * s; })
        .method("Vector3 opMul_r(float) const", [](const Vector3 &v, float s) -> Vector3 { return s * v; })
        .method("Vector3 opDiv(float) const", [](const Vector3 &v, float s) -> Vector3 { return v / s; })
        .method("float Dot(const Vector3 &in) const", &Vector3::Dot)
        .method("Vector3 Cross(const Vector3 &in) const", &Vector3::Cross)
        .method("float Length() const", &Vector3::Length)
        .method("float LengthSquared() const", &Vector3::LengthSquared)
        .method("Vector3 Normalize() const", &Vector3::Normalize)
        .method("float Distance(const Vector3 &in) const", &Vector3::Distance);

    asbind20::value_class<Vector4>(engine, "Vector4", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<float, float, float, float>("float x, float y, float z, float w")
        .property("float x", &Vector4::x)
        .property("float y", &Vector4::y)
        .property("float z", &Vector4::z)
        .property("float w", &Vector4::w)
        .opNeg()
        .opAdd()
        .opSub()
        .opDiv()
        .opEquals()
        .opAddAssign()
        .opSubAssign()
        .method("Vector4 opMul(float) const", [](const Vector4 &v, float s) -> Vector4 { return v * s; })
        .method("Vector4 opMul_r(float) const", [](const Vector4 &v, float s) -> Vector4 { return s * v; })
        .method("Vector4 opDiv(float) const", [](const Vector4 &v, float s) -> Vector4 { return v / s; });

    asbind20::value_class<Quaternion>(engine, "Quaternion", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<float, float, float, float>("float x, float y, float z, float w")
        .property("float x", &Quaternion::x)
        .property("float y", &Quaternion::y)
        .property("float z", &Quaternion::z)
        .property("float w", &Quaternion::w)
        .opAdd()
        .opSub()
        .opMul()
        .method("Quaternion opMul(float) const", [](const Quaternion &q, float s) -> Quaternion { return q * s; })
        .method("Quaternion opDiv(float) const", [](const Quaternion &q, float s) -> Quaternion { return q / s; })
        .method("Quaternion Conjugate() const", &Quaternion::Conjugate)
        .method("float Norm() const", &Quaternion::Norm)
        .method("float NormSquared() const", &Quaternion::NormSquared)
        .method("Quaternion Normalize() const", &Quaternion::Normalize)
        .method("Quaternion Inverse() const", &Quaternion::Inverse)
        .method("Vector3 RotateVector(const Vector3 &in) const", &Quaternion::RotateVector);

    asbind20::value_class<Matrix3x3>(engine, "Matrix3x3", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<float, float, float, float, float, float, float, float, float>(
            "float m00, float m01, float m02, float m10, float m11, float m12, float m20, float m21, float m22")
        .opAdd()
        .opSub()
        .opMul()
        .method("Matrix3x3 opMul(float) const", [](const Matrix3x3 &m, float s) -> Matrix3x3 { return m * s; })
        .method("float GetElement(uint row, uint col) const", [](const Matrix3x3 &m, uint32_t row, uint32_t col) -> float {
            return (row < 3 && col < 3) ? m.m[row][col] : 0.0f;
        })
        .method("void SetElement(uint row, uint col, float value)", [](Matrix3x3 &m, uint32_t row, uint32_t col, float value) {
            if (row < 3 && col < 3) m.m[row][col] = value;
        })
        .method("Matrix3x3 Transpose() const", &Matrix3x3::Transpose)
        .method("float Determinant() const", &Matrix3x3::Determinant)
        .method("Matrix3x3 Inverse() const", &Matrix3x3::Inverse)
        .method("void MakeIdentity()", &Matrix3x3::MakeIdentity)
        .method("void MakeTranspose()", &Matrix3x3::MakeTranspose)
        .method("void MakeInverse()", &Matrix3x3::MakeInverse)
        .method("void MakeTranslate(const Vector2 &in)", &Matrix3x3::MakeTranslate)
        .method("void MakeScale(const Vector2 &in)", &Matrix3x3::MakeScale)
        .method("void MakeRotate(float)", &Matrix3x3::MakeRotate)
        .method("void MakeAffine(const Vector2 &in, float, const Vector2 &in)", &Matrix3x3::MakeAffine);

    asbind20::value_class<Matrix4x4>(engine, "Matrix4x4", kMathClassFlags)
        .behaviours_by_traits()
        .constructor<
            float, float, float, float, float, float, float, float,
            float, float, float, float, float, float, float, float>(
            "float m00, float m01, float m02, float m03, float m10, float m11, float m12, float m13, "
            "float m20, float m21, float m22, float m23, float m30, float m31, float m32, float m33")
        .opAdd()
        .opSub()
        .opMul()
        .method("Matrix4x4 opMul(float) const", [](const Matrix4x4 &m, float s) -> Matrix4x4 { return m * s; })
        .method("float GetElement(uint row, uint col) const", [](const Matrix4x4 &m, uint32_t row, uint32_t col) -> float {
            return (row < 4 && col < 4) ? m.m[row][col] : 0.0f;
        })
        .method("void SetElement(uint row, uint col, float value)", [](Matrix4x4 &m, uint32_t row, uint32_t col, float value) {
            if (row < 4 && col < 4) m.m[row][col] = value;
        })
        .method("Matrix4x4 Transpose()", &Matrix4x4::Transpose)
        .method("float Determinant() const", &Matrix4x4::Determinant)
        .method("Matrix4x4 Inverse() const", &Matrix4x4::Inverse)
        .method("void MakeIdentity()", &Matrix4x4::MakeIdentity)
        .method("void MakeTranspose()", &Matrix4x4::MakeTranspose)
        .method("void MakeInverse()", &Matrix4x4::MakeInverse)
        .method("void MakeTranslate(const Vector3 &in)", &Matrix4x4::MakeTranslate)
        .method("void MakeScale(const Vector3 &in)", &Matrix4x4::MakeScale)
        .method("void MakeRotate(const Vector3 &in)", static_cast<void (Matrix4x4::*)(const Vector3 &) noexcept>(&Matrix4x4::MakeRotate))
        .method("void MakeRotate(float, float, float)", static_cast<void (Matrix4x4::*)(float, float, float) noexcept>(&Matrix4x4::MakeRotate))
        .method("void MakeRotateX(float)", &Matrix4x4::MakeRotateX)
        .method("void MakeRotateY(float)", &Matrix4x4::MakeRotateY)
        .method("void MakeRotateZ(float)", &Matrix4x4::MakeRotateZ)
        .method("void MakeAffine(const Vector3 &in, const Vector3 &in, const Vector3 &in)", &Matrix4x4::MakeAffine)
        .method("void MakeViewMatrix(const Vector3 &in, const Vector3 &in, const Vector3 &in)", &Matrix4x4::MakeViewMatrix)
        .method("void MakePerspectiveFovMatrix(float, float, float, float)", &Matrix4x4::MakePerspectiveFovMatrix)
        .method("void MakeOrthographicMatrix(float, float, float, float, float, float)", &Matrix4x4::MakeOrthographicMatrix)
        .method("void MakeViewportMatrix(float, float, float, float, float, float)", &Matrix4x4::MakeViewportMatrix);

    // 行列を使用する相互参照メソッドは行列登録後に追加する
    asbind20::value_class<Vector2>(asbind20::appending, engine, "Vector2")
        .method("Vector2 opMul(const Matrix3x3 &in) const", [](const Vector2 &v, const Matrix3x3 &m) -> Vector2 { return v * m; })
        .method("Vector2 opMul_r(const Matrix3x3 &in) const", [](const Vector2 &v, const Matrix3x3 &m) -> Vector2 { return m * v; });

    asbind20::value_class<Vector3>(asbind20::appending, engine, "Vector3")
        .method("Vector3 Transform(const Matrix4x4 &in) const", &Vector3::Transform)
        .method("Vector3 opMul(const Matrix4x4 &in) const", [](const Vector3 &v, const Matrix4x4 &m) -> Vector3 { return v * m; })
        .method("Vector3 opMul_r(const Matrix4x4 &in) const", [](const Vector3 &v, const Matrix4x4 &m) -> Vector3 { return m * v; });

    asbind20::value_class<Quaternion>(asbind20::appending, engine, "Quaternion")
        .method("Matrix4x4 MakeRotateMatrix() const", &Quaternion::MakeRotateMatrix);

    // 静的関数はMath名前空間へまとめて登録する（スクリプト側からは Math::Lerp(...) のように呼ぶ）
    asbind20::namespace_ mathNamespace(engine, "Math");
    asbind20::global(engine)
        .function("Vector2 Lerp(const Vector2 &in, const Vector2 &in, float)", &Vector2::Lerp)
        .function("Vector2 Slerp(const Vector2 &in, const Vector2 &in, float)", &Vector2::Slerp)
        .function("Vector3 Lerp(const Vector3 &in, const Vector3 &in, float)", &Vector3::Lerp)
        .function("Vector3 Slerp(const Vector3 &in, const Vector3 &in, float)", &Vector3::Slerp)
        .function("Vector4 Lerp(const Vector4 &in, const Vector4 &in, float)", &Vector4::Lerp)
        .function("Vector2 Bezier(const Vector2 &in, const Vector2 &in, const Vector2 &in, float)", &Vector2::Bezier)
        .function("Vector3 Bezier(const Vector3 &in, const Vector3 &in, const Vector3 &in, float)", &Vector3::Bezier)
        .function("Vector2 CatmullRom(const Vector2 &in, const Vector2 &in, const Vector2 &in, const Vector2 &in, float)", &Vector2::CatmullRomInterpolation)
        .function("Vector3 CatmullRom(const Vector3 &in, const Vector3 &in, const Vector3 &in, const Vector3 &in, float)", &Vector3::CatmullRomInterpolation)
        .function("Vector2 CatmullRomSpline(array<Vector2>@ points, float t, bool isLoop = false)", &Vector2CatmullRomPosition)
        .function("Vector3 CatmullRomSpline(array<Vector3>@ points, float t, bool isLoop = false)", &Vector3CatmullRomPosition)
        .function("Quaternion Slerp(const Quaternion &in, const Quaternion &in, float)", &Quaternion::Slerp)
        .function("Quaternion IdentityQuaternion()", &Quaternion::Identity)
        .function("Quaternion MakeRotateEuler(const Vector3 &in)", &Quaternion::MakeRotateEuler)
        .function("Quaternion MakeRotateAxisAngle(const Vector3 &in, float)", &Quaternion::MakeRotateAxisAngle)
        .function("Quaternion MakeFromRotationMatrix(const Matrix4x4 &in)", &Quaternion::MakeFromRotationMatrix)
        .function("Matrix3x3 IdentityMatrix3x3()", &Matrix3x3::Identity)
        .function("Matrix4x4 IdentityMatrix4x4()", &Matrix4x4::Identity);
}

/// @brief EaseType 列挙型と Easing:: 名前空間のユーティリティ関数を登録する
void RegisterEasingBindings(asIScriptEngine *engine) {
    engine->RegisterEnum("EaseType");
    static const std::pair<const char *, EaseType> kEaseTypeValues[] = {
        { "Linear", EaseType::Linear },
        { "EaseInQuad", EaseType::EaseInQuad }, { "EaseOutQuad", EaseType::EaseOutQuad },
        { "EaseInOutQuad", EaseType::EaseInOutQuad }, { "EaseOutInQuad", EaseType::EaseOutInQuad },
        { "EaseInCubic", EaseType::EaseInCubic }, { "EaseOutCubic", EaseType::EaseOutCubic },
        { "EaseInOutCubic", EaseType::EaseInOutCubic }, { "EaseOutInCubic", EaseType::EaseOutInCubic },
        { "EaseInQuart", EaseType::EaseInQuart }, { "EaseOutQuart", EaseType::EaseOutQuart },
        { "EaseInOutQuart", EaseType::EaseInOutQuart }, { "EaseOutInQuart", EaseType::EaseOutInQuart },
        { "EaseInQuint", EaseType::EaseInQuint }, { "EaseOutQuint", EaseType::EaseOutQuint },
        { "EaseInOutQuint", EaseType::EaseInOutQuint }, { "EaseOutInQuint", EaseType::EaseOutInQuint },
        { "EaseInSine", EaseType::EaseInSine }, { "EaseOutSine", EaseType::EaseOutSine },
        { "EaseInOutSine", EaseType::EaseInOutSine }, { "EaseOutInSine", EaseType::EaseOutInSine },
        { "EaseInExpo", EaseType::EaseInExpo }, { "EaseOutExpo", EaseType::EaseOutExpo },
        { "EaseInOutExpo", EaseType::EaseInOutExpo }, { "EaseOutInExpo", EaseType::EaseOutInExpo },
        { "EaseInCirc", EaseType::EaseInCirc }, { "EaseOutCirc", EaseType::EaseOutCirc },
        { "EaseInOutCirc", EaseType::EaseInOutCirc }, { "EaseOutInCirc", EaseType::EaseOutInCirc },
        { "EaseInBack", EaseType::EaseInBack }, { "EaseOutBack", EaseType::EaseOutBack },
        { "EaseInOutBack", EaseType::EaseInOutBack }, { "EaseOutInBack", EaseType::EaseOutInBack },
        { "EaseInElastic", EaseType::EaseInElastic }, { "EaseOutElastic", EaseType::EaseOutElastic },
        { "EaseInOutElastic", EaseType::EaseInOutElastic }, { "EaseOutInElastic", EaseType::EaseOutInElastic },
        { "EaseInBounce", EaseType::EaseInBounce }, { "EaseOutBounce", EaseType::EaseOutBounce },
        { "EaseInOutBounce", EaseType::EaseInOutBounce }, { "EaseOutInBounce", EaseType::EaseOutInBounce },
    };
    for (const auto &entry : kEaseTypeValues) {
        engine->RegisterEnumValue("EaseType", entry.first, static_cast<int>(entry.second));
    }

    // Easing:: 名前空間へユーティリティ関数をまとめて登録する
    asbind20::namespace_ easingNamespace(engine, "Easing");
    asbind20::global(engine)
        .function("float Normalize01(const float &in, const float &in, const float &in)",
            static_cast<float (*)(const float &, const float &, const float &)>(&Normalize01))
        .function("Vector2 Normalize01(const Vector2 &in, const Vector2 &in, const Vector2 &in)",
            static_cast<Vector2 (*)(const Vector2 &, const Vector2 &, const Vector2 &)>(&Normalize01))
        .function("Vector3 Normalize01(const Vector3 &in, const Vector3 &in, const Vector3 &in)",
            static_cast<Vector3 (*)(const Vector3 &, const Vector3 &, const Vector3 &)>(&Normalize01))
        .function("Vector4 Normalize01(const Vector4 &in, const Vector4 &in, const Vector4 &in)",
            static_cast<Vector4 (*)(const Vector4 &, const Vector4 &, const Vector4 &)>(&Normalize01))
        .function("float Lerp(const float &in, const float &in, const float &in)",
            static_cast<float (*)(const float &, const float &, const float &)>(&Lerp))
        .function("float Apply(float, EaseType)", &Apply)
        .function("float Eased(const float &in, const float &in, float, EaseType)", &Eased<float>)
        .function("Vector2 Eased(const Vector2 &in, const Vector2 &in, float, EaseType)", &Eased<Vector2>)
        .function("Vector3 Eased(const Vector3 &in, const Vector3 &in, float, EaseType)", &Eased<Vector3>)
        .function("Vector4 Eased(const Vector4 &in, const Vector4 &in, float, EaseType)", &Eased<Vector4>)
        .function("float EasedGAB(const float &in, const float &in, float, EaseType, EaseType)", &EasedGAB<float>)
        .function("Vector2 EasedGAB(const Vector2 &in, const Vector2 &in, float, EaseType, EaseType)", &EasedGAB<Vector2>)
        .function("Vector3 EasedGAB(const Vector3 &in, const Vector3 &in, float, EaseType, EaseType)", &EasedGAB<Vector3>)
        .function("Vector4 EasedGAB(const Vector4 &in, const Vector4 &in, float, EaseType, EaseType)", &EasedGAB<Vector4>);
}

/// @brief 角度変換・円周率・Clampをグローバル関数として登録する
void RegisterMathUtilBindings(asIScriptEngine *engine) {
    asbind20::global(engine)
        .function("float GetPI()", &GetPI<float>)
        .function("float ToDegrees(float)", &ToDegrees<float>)
        .function("Vector2 ToDegrees(const Vector2 &in)", &ToDegrees<Vector2>)
        .function("Vector3 ToDegrees(const Vector3 &in)", &ToDegrees<Vector3>)
        .function("Vector4 ToDegrees(const Vector4 &in)", &ToDegrees<Vector4>)
        .function("float ToRadians(float)", &ToRadians<float>)
        .function("Vector2 ToRadians(const Vector2 &in)", &ToRadians<Vector2>)
        .function("Vector3 ToRadians(const Vector3 &in)", &ToRadians<Vector3>)
        .function("Vector4 ToRadians(const Vector4 &in)", &ToRadians<Vector4>)
        .function("float Clamp(float, float, float)",
            static_cast<float (*)(float, float, float)>(&Clamp))
        .function("Vector2 Clamp(const Vector2 &in, const Vector2 &in, const Vector2 &in)",
            static_cast<Vector2 (*)(const Vector2 &, const Vector2 &, const Vector2 &)>(&Clamp))
        .function("Vector3 Clamp(const Vector3 &in, const Vector3 &in, const Vector3 &in)",
            static_cast<Vector3 (*)(const Vector3 &, const Vector3 &, const Vector3 &)>(&Clamp))
        .function("Vector4 Clamp(const Vector4 &in, const Vector4 &in, const Vector4 &in)",
            static_cast<Vector4 (*)(const Vector4 &, const Vector4 &, const Vector4 &)>(&Clamp));
}

/// @brief abs/sqrt/pow/三角関数など、標準的な数学関数をグローバル関数として登録する
void RegisterMathFunctionBindings(asIScriptEngine *engine) {
    asbind20::global(engine)
        .function("float Abs(float)", [](float value) -> float { return std::abs(value); })
        .function("int Abs(int)", [](int value) -> int { return std::abs(value); })
        .function("float Sqrt(float)", [](float value) -> float { return std::sqrt(value); })
        .function("float Pow(float, float)", [](float base, float exponent) -> float { return std::pow(base, exponent); })
        .function("float Floor(float)", [](float value) -> float { return std::floor(value); })
        .function("float Ceil(float)", [](float value) -> float { return std::ceil(value); })
        .function("float Round(float)", [](float value) -> float { return std::round(value); })
        .function("float Sign(float)", [](float value) -> float { return static_cast<float>((value > 0.0f) - (value < 0.0f)); })
        .function("float Min(float, float)", [](float a, float b) -> float { return std::min(a, b); })
        .function("float Max(float, float)", [](float a, float b) -> float { return std::max(a, b); })
        .function("int Min(int, int)", [](int a, int b) -> int { return std::min(a, b); })
        .function("int Max(int, int)", [](int a, int b) -> int { return std::max(a, b); })
        .function("float Sin(float)", [](float radians) -> float { return std::sin(radians); })
        .function("float Cos(float)", [](float radians) -> float { return std::cos(radians); })
        .function("float Tan(float)", [](float radians) -> float { return std::tan(radians); })
        .function("float Asin(float)", [](float value) -> float { return std::asin(value); })
        .function("float Acos(float)", [](float value) -> float { return std::acos(value); })
        .function("float Atan(float)", [](float value) -> float { return std::atan(value); })
        .function("float Atan2(float, float)", [](float y, float x) -> float { return std::atan2(y, x); })
        .function("float Exp(float)", [](float value) -> float { return std::exp(value); })
        .function("float Ln(float)", [](float value) -> float { return std::log(value); })
        .function("float Log10(float)", [](float value) -> float { return std::log10(value); });
}

/// @brief Random:: 名前空間へ乱数ユーティリティ関数を登録する
void RegisterRandomBindings(asIScriptEngine *engine) {
    asbind20::namespace_ randomNamespace(engine, "Random");
    asbind20::global(engine)
        .function("int Int(int, int)", &GetRandomInt)
        .function("int64 Int64(int64, int64)", &GetRandomInt64)
        .function("float Float(float, float)", &GetRandomFloat)
        .function("double Double(double, double)", &GetRandomDouble)
        .function("bool Bool(float trueProbability = 0.5f)", &GetRandomBool);
}

} // namespace KashipanEngine::ScriptBindingsInternal
