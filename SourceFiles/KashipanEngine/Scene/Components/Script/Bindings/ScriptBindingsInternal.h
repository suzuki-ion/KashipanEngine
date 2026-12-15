#pragma once
/// @file ScriptBindingsInternal.h
/// @brief スクリプトバインディング実装（Bindings/*.cpp）間で共有する内部定義
/// @details エンジン外から使う公開APIは Scene/Components/Script/ScriptBindings.h にある。
///          このヘッダーはバインディングの実装ファイルからのみインクルードすること。
///          各カテゴリの登録関数は RegisterEngineScriptBindings（ScriptBindings.cpp）が
///          型の依存関係に沿った順序で呼び出す。

#include <atomic>
#include <memory>
#include <string>
#include <unordered_map>
#include <vector>

#include <angelscript.h>
#include <add_on/scriptarray/scriptarray.h>
// Windows SDKのCOMヘッダー(combaseapi.h)が定義する interface マクロが asbind20 の
// asbind20::interface と衝突するため、読み込む間だけ一時的に解除する
#pragma push_macro("interface")
#undef interface
#include <asbind20/asbind.hpp>
#pragma pop_macro("interface")

#include "Math/Quaternion.h"
#include "Math/Vector2.h"
#include "Math/Vector3.h"
#include "Math/Vector4.h"
#include "Objects/Components/Collider/ICollider.h"
#include "Objects/Components/Render/IWindowObjectComponent.h"
#include "Objects/EmptyObject.h"
#include "Scene/Components/Script/ScriptBindings.h"
#include "Scene/Components/Script/ScriptComponentHandle.h"
#include "Scene/Components/Script/ScriptObjectHandle.h"
#include "Scene/SceneContext.h"
#include "Utilities/FileIO/JSON.h"
#include "Utilities/Tag.h"

namespace KashipanEngine {
struct CollisionShape2D;
struct CollisionShape3D;
} // namespace KashipanEngine

namespace KashipanEngine::ScriptBindingsInternal {

//==================================================
// エンジン単位の登録データ
//==================================================

/// @brief スクリプトの型ID→コンポーネント取得/生成処理のマップ（GetComponent/AddComponent(?&out)用）
/// @details コンポーネントはScriptComponentHandle<T>（UUID+追加順ID保持の参照カウント式ハンドル）として
///          スクリプトへ渡すため、生ポインタとハンドル(void*)の相互変換を型ごとの関数ポインタで扱う
struct ComponentTypeBinding {
    /// @brief ComponentRegistryへ登録されている型名（CreateObjectComponentByTypeへ渡す）
    std::string engineTypeName;
    IObjectComponent *(*getOne)(EmptyObject &) = nullptr;
    std::vector<IObjectComponent *> (*getAll)(EmptyObject &) = nullptr;
    /// @brief 生ポインタからこの型のScriptComponentHandleを生成する（refcount=1、呼び出し側が所有）
    void *(*wrapAsHandle)(IObjectComponent *) = nullptr;
    /// @brief wrapAsHandleで得たハンドルの所有権を1つ手放す（他で保持されていなければ破棄される）
    void (*releaseHandle)(void *) = nullptr;
    /// @brief ハンドル(void*)を実体へ解決する（削除済み・null時はnullptr）。RemoveComponent用
    IObjectComponent *(*resolveHandle)(void *) = nullptr;
};
struct SceneVariableTypeIds {
    int stringTypeId = 0;
    int vector2TypeId = 0;
    int vector3TypeId = 0;
    int vector4TypeId = 0;
    int quaternionTypeId = 0;
};

struct ScriptBindingData {
    std::unordered_map<int, ComponentTypeBinding> components;
    SceneVariableTypeIds variables;
};

/// @brief エンジンに紐づく登録データを取得する（未作成なら作成し、エンジン破棄時に解放されるよう登録する）
/// @param engine 対象エンジン（nullptrの場合は実行中のスクリプトコンテキストのエンジン）
ScriptBindingData &BindingData(asIScriptEngine *engine = nullptr);

//==================================================
// 共有ハンドル型
//==================================================

// 弱参照の生存確認により、保持されたScene@ハンドルから破棄済みシーンへのアクセスを防ぐ。
class ScriptSceneHandle final {
public:
    explicit ScriptSceneHandle(SceneContext *scene) : scene_(scene), lifetime_(scene->GetLifetimeToken()) {}
    void AddRef() { refs_.fetch_add(1, std::memory_order_relaxed); }
    void Release() { if (refs_.fetch_sub(1, std::memory_order_acq_rel) == 1) delete this; }
    SceneContext *Resolve() const {
        if (!lifetime_.expired() && scene_ == ScriptExecutionScope::GetCurrentSceneContext()) return scene_;
        if (auto *ctx = asGetActiveContext()) ctx->SetException("Scene reference is expired or belongs to another scene");
        return nullptr;
    }
    static ScriptSceneHandle *Create(SceneContext *scene) { return scene ? new ScriptSceneHandle(scene) : nullptr; }
private:
    SceneContext *scene_;
    std::weak_ptr<void> lifetime_;
    std::atomic<int> refs_{1};
};

// 問い合わせ結果がハンドルを所有するため、対象の削除後も結果を安全に保持できる。
// 配列の破棄時にはすべての参照を解放する。
class ScriptCollisionHit final {
public:
    void AddRef() { refs_.fetch_add(1, std::memory_order_relaxed); }
    void Release() { if (refs_.fetch_sub(1, std::memory_order_acq_rel) == 1) delete this; }
    Vector3 normal{};
    float penetration = 0.0f;
    ScriptObjectHandle *selfObject = nullptr;
    ScriptObjectHandle *otherObject = nullptr;
    ScriptComponentHandle<ICollider> *selfCollider = nullptr;
    ScriptComponentHandle<ICollider> *otherCollider = nullptr;
private:
    std::atomic<int> refs_{1};
    ~ScriptCollisionHit() {
        if (selfObject) selfObject->Release();
        if (otherObject) otherObject->Release();
        if (selfCollider) selfCollider->Release();
        if (otherCollider) otherCollider->Release();
    }
};

/// @brief スクリプト用のJSON値ラッパー（参照カウント式の参照型）
/// @details 内部にJSON（nlohmann::json）を1つ保持する。GetJson/Atは部分木のコピーを持つ
///          新しいインスタンスを返すため、子のJsonへの変更は親へ反映されない
///          （変更後にSetJsonで書き戻すこと）。
class ScriptJsonValue final {
public:
    ScriptJsonValue() = default;
    explicit ScriptJsonValue(JSON value) : data(std::move(value)) {}

    void AddRef() { refCount_.fetch_add(1, std::memory_order_relaxed); }
    void Release() {
        if (refCount_.fetch_sub(1, std::memory_order_acq_rel) == 1) delete this;
    }

    /// @brief 保持しているJSON値（未設定時はnull。オブジェクトのキー設定/配列へのPushで型が確定する）
    JSON data;

private:
    ~ScriptJsonValue() = default;
    std::atomic<int> refCount_{1};
};

//==================================================
// コンポーネント型の登録ヘルパー
//==================================================

/// @brief コンポーネント型を参照型として登録し、GetComponent(?&out)用の取得処理をマップへ追加する
/// @details IObjectComponent共通のメソッドも合わせて登録する。戻り値のバインダで型固有のメソッドを追加できる。
///          スクリプトへは生ポインタではなくScriptComponentHandle<T>（UUID+追加順ID保持の参照カウント式
///          ハンドル）として公開し、各メソッドは呼び出しの都度Resolve()で生存確認してから転送する
///          （SafeCall/型固有のラムダの詳細はScriptComponentHandle.h参照）
template <typename T>
auto RegisterComponentType(asIScriptEngine *engine, const char *name) {
    auto binder = asbind20::ref_class<ScriptComponentHandle<T>>(engine, name);
    binder
        .addref(&ScriptComponentHandle<T>::AddRef)
        .release(&ScriptComponentHandle<T>::Release)
        .method("bool IsActive() const", SafeCall<static_cast<bool (T::*)() const>(&T::IsActive)>())
        .method("void SetActive(bool)", SafeCall<static_cast<void (T::*)(bool)>(&T::SetActive)>())
        .method("const string &GetComponentType() const", [](const ScriptComponentHandle<T> &self) -> const std::string & {
            static const std::string kEmpty;
            T *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetComponentType();
        })
        .method("void SetTag(const string &in)", SafeCall<static_cast<void (T::*)(const std::string &)>(&T::SetTag)>())
        .method("Tag GetTag() const", [](const ScriptComponentHandle<T> &self) -> Tag {
            T *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return Tag(); }
            return obj->GetTag();
        })
        .method("const string &GetTagName() const", [](const ScriptComponentHandle<T> &self) -> const std::string & {
            static const std::string kEmpty;
            T *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTagName();
        });

    const int typeId = engine->GetTypeIdByDecl(name);
    BindingData(engine).components[typeId] = ComponentTypeBinding{
        name,
        +[](EmptyObject &obj) -> IObjectComponent * { return obj.GetComponent<T>(); },
        +[](EmptyObject &obj) -> std::vector<IObjectComponent *> {
            auto typed = obj.GetComponents<T>();
            return std::vector<IObjectComponent *>(typed.begin(), typed.end());
        },
        +[](IObjectComponent *component) -> void * {
            return ScriptComponentHandle<T>::Create(static_cast<T *>(component));
        },
        +[](void *handlePtr) { if (handlePtr) static_cast<ScriptComponentHandle<T> *>(handlePtr)->Release(); },
        +[](void *handlePtr) -> IObjectComponent * {
            auto *handle = static_cast<ScriptComponentHandle<T> *>(handlePtr);
            return handle ? handle->Resolve() : nullptr;
        },
    };
    return binder;
}

/// @brief Collider@ハンドルから具体的なコライダー型のハンドルへのダウンキャスト（cast<T>用）
/// @details 参照先が削除済みの場合は例外化してnullptrを返す。生存していれば実際の型を
///          dynamic_castで確認し、一致すれば同じComponentRefを持つ新しいハンドルを作る
template <typename T>
ScriptComponentHandle<T> *ColliderDownCast(ScriptComponentHandle<ICollider> *handle) {
    if (!handle) return nullptr;
    ICollider *collider = handle->Resolve();
    if (!collider) { ThrowDestroyedObjectException(); return nullptr; }
    return ScriptComponentHandle<T>::Create(dynamic_cast<T *>(collider));
}

/// @brief コライダー型を登録する（ICollider共通のメソッドを追加で登録する）
template <typename T>
auto RegisterColliderType(asIScriptEngine *engine, const char *name) {
    auto binder = RegisterComponentType<T>(engine, name);
    binder
        .method("bool IsTrigger() const", SafeCall<static_cast<bool (T::*)() const noexcept>(&T::IsTrigger)>())
        .method("void SetTrigger(bool)", SafeCall<static_cast<void (T::*)(bool) noexcept>(&T::SetTrigger)>())
        .method("bool IsContinuousDetection() const", SafeCall<static_cast<bool (T::*)() const noexcept>(&T::IsContinuousDetection)>())
        .method("void SetContinuousDetection(bool)", SafeCall<static_cast<void (T::*)(bool) noexcept>(&T::SetContinuousDetection)>())
        .method("bool Is2D() const", SafeCall<static_cast<bool (T::*)() const noexcept>(&T::Is2D)>())
        .method("ColliderShape GetShape() const", SafeCall<static_cast<ICollider::Shape (T::*)() const noexcept>(&T::GetShape)>())
        .method("Vector3 GetOwnerWorldPosition() const", SafeCall<static_cast<Vector3 (T::*)() const>(&T::GetOwnerWorldPosition)>())
        .method("bool IsSyncPositionEnabled(int) const", SafeCall<static_cast<bool (T::*)(int) const noexcept>(&T::IsSyncPositionEnabled)>())
        .method("bool IsSyncRotationEnabled() const", SafeCall<static_cast<bool (T::*)() const noexcept>(&T::IsSyncRotationEnabled)>())
        .method("bool IsSyncScaleEnabled(int) const", SafeCall<static_cast<bool (T::*)(int) const noexcept>(&T::IsSyncScaleEnabled)>())
        .method("Vector3 GetSyncedOwnerPosition() const", SafeCall<static_cast<Vector3 (T::*)() const>(&T::GetSyncedOwnerPosition)>())
        .method("Vector3 GetSyncedOwnerRotationEuler() const", SafeCall<static_cast<Vector3 (T::*)() const>(&T::GetSyncedOwnerRotationEuler)>())
        .method("Quaternion GetSyncedOwnerRotation() const", SafeCall<static_cast<Quaternion (T::*)() const>(&T::GetSyncedOwnerRotation)>())
        .method("Vector3 GetSyncedOwnerScale() const", SafeCall<static_cast<Vector3 (T::*)() const>(&T::GetSyncedOwnerScale)>())
        .method("Vector2 RotateOffsetBySyncedRotation2D(const Vector2 &in) const", SafeCall<static_cast<Vector2 (T::*)(const Vector2 &) const>(&T::RotateOffsetBySyncedRotation2D)>())
        // 基底のCollider型への暗黙変換（HitInfoのselfCollider/otherColliderとの比較用）。
        // 参照先が削除済みでも「同じComponentRefを持つCollider@ハンドル」は作れるため、
        // ここではResolve失敗を例外化しない（Colliderとしての生死判定はCollider側のメソッドで行われる）
        .method("Collider@ opImplCast()", [](ScriptComponentHandle<T> &self) -> ScriptComponentHandle<ICollider> * {
            T *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(static_cast<ICollider *>(obj));
        });
    // cast<具体型>(Collider@) によるダウンキャスト
    engine->RegisterObjectMethod("Collider", (std::string(name) + "@ opCast()").c_str(),
        asFUNCTION((ColliderDownCast<T>)), asCALL_CDECL_OBJLAST);
    return binder;
}

/// @brief WindowObject@ハンドルから具体的なウィンドウコンポーネント型のハンドルへのダウンキャスト（cast<T>用）
template <typename T>
ScriptComponentHandle<T> *WindowObjectDownCast(ScriptComponentHandle<IWindowObjectComponent> *handle) {
    if (!handle) return nullptr;
    IWindowObjectComponent *component = handle->Resolve();
    if (!component) { ThrowDestroyedObjectException(); return nullptr; }
    return ScriptComponentHandle<T>::Create(dynamic_cast<T *>(component));
}

//==================================================
// カテゴリをまたいで使う変換ヘルパー
//==================================================

/// @brief Object@引数を実体へ解決する（ScriptBindingsObject.cpp）
EmptyObject *ResolveObjectArg(ScriptObjectHandle *handle);
/// @brief 型IDに対応するコンポーネントを取得して出力ハンドルへ格納する（ScriptBindingsObject.cpp）
bool GetComponentIntoHandle(EmptyObject &obj, void *ref, int typeId);
/// @brief Object.GetComponents/AddComponent/RemoveComponent(?&) の実体（ScriptBindingsObject.cpp）
bool GetComponentsIntoArray(EmptyObject &obj, void *ref, int typeId);
bool AddComponentIntoHandle(EmptyObject &obj, void *ref, int typeId);
bool RemoveComponentFromHandle(EmptyObject &obj, void *ref, int typeId);
/// @brief ICollider*の配列から array<Collider@>@ を構築する（ScriptBindingsCollision.cpp）
CScriptArray *MakeColliderArray(const std::vector<ICollider *> &colliders);
/// @brief std::stringの配列から array<string>@ を構築する（ScriptBindingsJson.cpp）
CScriptArray *MakeStringArray(const std::vector<std::string> &values);
/// @brief array<string>@ からstd::vector<std::string>へ変換する（ScriptBindingsJson.cpp）
std::vector<std::string> StringArrayToVector(CScriptArray *array);
/// @brief ウィンドウコンポーネントのクライアント座標系でのマウス座標を取得する（ScriptBindingsWindow.cpp）
Vector2 GetWindowMousePosition(const IWindowObjectComponent *component);
/// @brief マウスカーソルがウィンドウコンポーネントのクライアント領域内にあるか（ScriptBindingsWindow.cpp）
bool IsWindowMouseInside(const IWindowObjectComponent *component);
/// @brief 衝突問い合わせ（グローバル関数 QueryCollision2D/3D・QueryCollider の実体。ScriptBindingsCollision.cpp）
CScriptArray *QueryCollision2D(const CollisionShape2D &shape, bool includeTriggers, ScriptObjectHandle *ignore);
CScriptArray *QueryCollision3D(const CollisionShape3D &shape, bool includeTriggers, ScriptObjectHandle *ignore);
CScriptArray *QueryCollider(const ScriptComponentHandle<ICollider> *handle, bool includeTriggers, ScriptObjectHandle *ignore);

//==================================================
// カテゴリごとの登録関数（呼び出し順は RegisterEngineScriptBindings を参照）
//==================================================

// ScriptBindingsMath.cpp
void RegisterMathTypes(asIScriptEngine *engine);
void RegisterEasingBindings(asIScriptEngine *engine);
void RegisterMathUtilBindings(asIScriptEngine *engine);
void RegisterMathFunctionBindings(asIScriptEngine *engine);
void RegisterRandomBindings(asIScriptEngine *engine);

// ScriptBindingsCore.cpp
void RegisterDebugDrawBindings(asIScriptEngine *engine);
void RegisterTagType(asIScriptEngine *engine);
void RegisterGlobalFunctions(asIScriptEngine *engine);

// ScriptBindingsCollision.cpp
void RegisterColliderBaseType(asIScriptEngine *engine);

// ScriptBindingsWindow.cpp
void RegisterWindowObjectBaseType(asIScriptEngine *engine);
void RegisterWindowMessageConstants(asIScriptEngine *engine);

// ScriptBindingsObject.cpp
void RegisterObjectTypes(asIScriptEngine *engine);

// ScriptBindingsComponentsCore.cpp
void RegisterTransformType(asIScriptEngine *engine);
void RegisterCoreComponentTypes(asIScriptEngine *engine);
// ScriptBindingsComponentsAudio.cpp
void RegisterAudioComponentTypes(asIScriptEngine *engine);
// ScriptBindingsComponentsRender.cpp
void RegisterLightTypeEnum(asIScriptEngine *engine);
void RegisterTextRendererEnums(asIScriptEngine *engine);
void RegisterSkinQualityEnum(asIScriptEngine *engine);
void RegisterRenderComponentTypes(asIScriptEngine *engine);
// ScriptBindingsComponentsPhysics.cpp
void RegisterPhysicsComponentTypes(asIScriptEngine *engine);
// ScriptBindingsComponentsUI.cpp
void RegisterUIComponentTypes(asIScriptEngine *engine);
// ScriptBindingsComponentsPostEffect.cpp
void RegisterPostEffectComponentTypes(asIScriptEngine *engine);

// ScriptBindingsJson.cpp
void RegisterJsonBindings(asIScriptEngine *engine);
// ScriptBindingsGameEvent.cpp
void RegisterGameEventBindings(asIScriptEngine *engine);
// ScriptBindingsProcedural.cpp
void RegisterWaveFunctionCollapseBindings(asIScriptEngine *engine);
void RegisterStageGenerationBindings(asIScriptEngine *engine);

} // namespace KashipanEngine::ScriptBindingsInternal
