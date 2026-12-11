#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "ComponentSerialize/ComponentRegistry.h"
#include "Objects/Collision/CollisionQuery.h"
#include "Objects/ObjectContext.h"
#include "Objects/Components/Transform.h"
#include "Objects/Components/ScriptComponent.h"
#include "Scene/Scene.h"
#include "Utilities/MyAny.h"
#include "Utilities/ValueType.h"

namespace KashipanEngine::ScriptBindingsInternal {

namespace {

template <typename Method> struct SceneMethodTraits;
template <typename Ret, typename... Args>
struct SceneMethodTraits<Ret (SceneContext::*)(Args...)> {
    template <auto Method> static auto Make() {
        return [](ScriptSceneHandle &self, Args... args) -> Ret {
            auto *scene = self.Resolve();
            if (!scene) { if constexpr (!std::is_void_v<Ret>) return SafeCallDefault<Ret>(); else return; }
            return (scene->*Method)(args...);
        };
    }
};
template <typename Ret, typename... Args>
struct SceneMethodTraits<Ret (SceneContext::*)(Args...) const> {
    template <auto Method> static auto Make() {
        return [](const ScriptSceneHandle &self, Args... args) -> Ret {
            auto *scene = self.Resolve();
            if (!scene) { if constexpr (!std::is_void_v<Ret>) return SafeCallDefault<Ret>(); else return; }
            return (scene->*Method)(args...);
        };
    }
};
template <auto Method> auto SceneCall() { return SceneMethodTraits<decltype(Method)>::template Make<Method>(); }

/// @brief EmptyObjectのポインタ配列から array<Object@>@ を構築する（Scene::GetObjects用）
CScriptArray *MakeObjectArray(const std::vector<EmptyObject *> &objects) {
    asIScriptContext *context = asGetActiveContext();
    asIScriptEngine *engine = context ? context->GetEngine() : nullptr;
    if (!engine) return nullptr;

    asITypeInfo *arrayType = engine->GetTypeInfoByDecl("array<Object@>");
    if (!arrayType) return nullptr;

    CScriptArray *array = CScriptArray::Create(arrayType, static_cast<asUINT>(objects.size()));
    if (!array) return nullptr;
    for (asUINT i = 0; i < objects.size(); ++i) {
        // ScriptObjectHandle::Createはrefcount=1で生成される。SetValueは配列側で
        // 独自にAddRefするため、格納後にこちら側の分をReleaseして所有権を配列だけに残す
        ScriptObjectHandle *handle = ScriptObjectHandle::Create(objects[i]);
        void *handlePtr = handle;
        array->SetValue(i, &handlePtr);
        if (handle) handle->Release();
    }
    return array;
}

// シーン変数・JSONの型IDはBindingDataで実行中のエンジンから取得する。

/// @brief ?&in で渡された値を型に応じてシーン変数へ書き込む（上書き）
/// @return 対応している型であれば true、対応外の型の場合は false
bool SetSceneVariableFromGeneric(SceneContext &scene, const std::string &key, void *ref, int typeId) {
    if (!ref) return false;
    if (typeId == asTYPEID_BOOL) { scene.AddSceneVariable<bool>(key, *static_cast<bool *>(ref)); return true; }
    if (typeId == asTYPEID_INT32) { scene.AddSceneVariable<int32_t>(key, *static_cast<int32_t *>(ref)); return true; }
    if (typeId == asTYPEID_UINT32) { scene.AddSceneVariable<uint32_t>(key, *static_cast<uint32_t *>(ref)); return true; }
    if (typeId == asTYPEID_FLOAT) { scene.AddSceneVariable<float>(key, *static_cast<float *>(ref)); return true; }
    if (typeId == asTYPEID_DOUBLE) { scene.AddSceneVariable<double>(key, *static_cast<double *>(ref)); return true; }
    if (typeId == BindingData().variables.stringTypeId) { scene.AddSceneVariable<std::string>(key, *static_cast<std::string *>(ref)); return true; }
    if (typeId == BindingData().variables.vector2TypeId) { scene.AddSceneVariable<Vector2>(key, *static_cast<Vector2 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector3TypeId) { scene.AddSceneVariable<Vector3>(key, *static_cast<Vector3 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector4TypeId) { scene.AddSceneVariable<Vector4>(key, *static_cast<Vector4 *>(ref)); return true; }
    if (typeId == BindingData().variables.quaternionTypeId) { scene.AddSceneVariable<Quaternion>(key, *static_cast<Quaternion *>(ref)); return true; }
    return false;
}

/// @brief ?&in で渡された値を型に応じてグローバルシーン変数へ書き込む（上書き）
/// @details AddGlobalSceneVariable は既存キーがあっても上書きしない仕様のため、先に削除してから追加する
/// @return 対応している型であれば true、対応外の型の場合は false
bool SetGlobalSceneVariableFromGeneric(SceneContext &scene, const std::string &key, void *ref, int typeId) {
    if (!ref) return false;
    scene.RemoveGlobalSceneVariable(key);
    if (typeId == asTYPEID_BOOL) { scene.AddGlobalSceneVariable<bool>(key, *static_cast<bool *>(ref)); return true; }
    if (typeId == asTYPEID_INT32) { scene.AddGlobalSceneVariable<int32_t>(key, *static_cast<int32_t *>(ref)); return true; }
    if (typeId == asTYPEID_UINT32) { scene.AddGlobalSceneVariable<uint32_t>(key, *static_cast<uint32_t *>(ref)); return true; }
    if (typeId == asTYPEID_FLOAT) { scene.AddGlobalSceneVariable<float>(key, *static_cast<float *>(ref)); return true; }
    if (typeId == asTYPEID_DOUBLE) { scene.AddGlobalSceneVariable<double>(key, *static_cast<double *>(ref)); return true; }
    if (typeId == BindingData().variables.stringTypeId) { scene.AddGlobalSceneVariable<std::string>(key, *static_cast<std::string *>(ref)); return true; }
    if (typeId == BindingData().variables.vector2TypeId) { scene.AddGlobalSceneVariable<Vector2>(key, *static_cast<Vector2 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector3TypeId) { scene.AddGlobalSceneVariable<Vector3>(key, *static_cast<Vector3 *>(ref)); return true; }
    if (typeId == BindingData().variables.vector4TypeId) { scene.AddGlobalSceneVariable<Vector4>(key, *static_cast<Vector4 *>(ref)); return true; }
    if (typeId == BindingData().variables.quaternionTypeId) { scene.AddGlobalSceneVariable<Quaternion>(key, *static_cast<Quaternion *>(ref)); return true; }
    return false;
}

/// @brief MyAny（シーン変数の実体）の値を型に応じて ?&out の変数へ書き戻す
/// @return 変数が存在し、かつ渡された型と一致していれば true
bool WriteSceneVariableToGeneric(MyAny *value, void *ref, int typeId) {
    if (!value || !ref || value->IsEmpty()) return false;
    if (typeId == asTYPEID_BOOL && value->IsType<bool>()) { *static_cast<bool *>(ref) = value->AnyCast<bool>(); return true; }
    if (typeId == asTYPEID_INT32 && value->IsType<int32_t>()) { *static_cast<int32_t *>(ref) = value->AnyCast<int32_t>(); return true; }
    if (typeId == asTYPEID_UINT32 && value->IsType<uint32_t>()) { *static_cast<uint32_t *>(ref) = value->AnyCast<uint32_t>(); return true; }
    if (typeId == asTYPEID_FLOAT && value->IsType<float>()) { *static_cast<float *>(ref) = value->AnyCast<float>(); return true; }
    if (typeId == asTYPEID_DOUBLE && value->IsType<double>()) { *static_cast<double *>(ref) = value->AnyCast<double>(); return true; }
    if (typeId == BindingData().variables.stringTypeId && value->IsType<std::string>()) { *static_cast<std::string *>(ref) = value->AnyCast<std::string>(); return true; }
    if (typeId == BindingData().variables.vector2TypeId && value->IsType<Vector2>()) { *static_cast<Vector2 *>(ref) = value->AnyCast<Vector2>(); return true; }
    if (typeId == BindingData().variables.vector3TypeId && value->IsType<Vector3>()) { *static_cast<Vector3 *>(ref) = value->AnyCast<Vector3>(); return true; }
    if (typeId == BindingData().variables.vector4TypeId && value->IsType<Vector4>()) { *static_cast<Vector4 *>(ref) = value->AnyCast<Vector4>(); return true; }
    if (typeId == BindingData().variables.quaternionTypeId && value->IsType<Quaternion>()) { *static_cast<Quaternion *>(ref) = value->AnyCast<Quaternion>(); return true; }
    return false;
}

} // namespace

/// @brief Object@引数（ScriptObjectHandle）を実体へ解決する
/// @details handleがnull（スクリプトが明示的にnullを渡した）ならそのままnullptrを返し、
///          handleはあるが参照先が既に削除されている場合はAngelScriptの例外を投げてnullptrを返す
EmptyObject *ResolveObjectArg(ScriptObjectHandle *handle) {
    if (!handle) return nullptr;
    EmptyObject *obj = handle->Resolve();
    if (!obj) ThrowDestroyedObjectException();
    return obj;
}

/// @brief 型IDに対応するコンポーネントを取得して出力ハンドルへ格納する
/// @param ref 出力先（T@ 変数へのポインタ）
/// @param typeId 出力先のスクリプト型ID
/// @return コンポーネントが見つかった場合は true
bool GetComponentIntoHandle(EmptyObject &obj, void *ref, int typeId) {
    if (!ref || !(typeId & asTYPEID_OBJHANDLE)) return false;
    const int baseTypeId = typeId & ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
    auto it = BindingData().components.find(baseTypeId);
    if (it == BindingData().components.end()) return false;

    IObjectComponent *component = it->second.getOne(obj);
    // wrapAsHandleはrefcount=1で生成する。出力先ハンドルへそのまま所有権を移す（他にAddRef元は無い）
    void *handle = component ? it->second.wrapAsHandle(component) : nullptr;
    *static_cast<void **>(ref) = handle;
    return handle != nullptr;
}

/// @brief 配列の要素型に対応する全コンポーネントを取得して出力ハンドル(array<T@>@)へ格納する
/// @param ref 出力先（array<T@>@ 変数へのポインタ）
/// @param typeId 出力先のスクリプト型ID
/// @return 取得に成功した場合は true（0個でも配列は生成される）
bool GetComponentsIntoArray(EmptyObject &obj, void *ref, int typeId) {
    if (!ref || !(typeId & asTYPEID_OBJHANDLE)) return false;

    asIScriptContext *context = asGetActiveContext();
    asIScriptEngine *engine = context ? context->GetEngine() : nullptr;
    if (!engine) return false;

    asITypeInfo *arrayType = engine->GetTypeInfoById(typeId);
    if (!arrayType || std::string_view(arrayType->GetName()) != "array") return false;

    const int subTypeId = arrayType->GetSubTypeId();
    if (!(subTypeId & asTYPEID_OBJHANDLE)) return false;
    const int baseTypeId = subTypeId & ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
    auto it = BindingData().components.find(baseTypeId);
    if (it == BindingData().components.end()) return false;

    auto components = it->second.getAll(obj);
    CScriptArray *array = CScriptArray::Create(arrayType, static_cast<asUINT>(components.size()));
    if (!array) return false;
    for (asUINT i = 0; i < components.size(); ++i) {
        void *handle = it->second.wrapAsHandle(components[i]);
        array->SetValue(i, &handle);
        // SetValueが内部で独自にAddRefするため、生成時点(refcount=1)の所有権は解放して配列だけに残す
        if (handle) it->second.releaseHandle(handle);
    }
    // Createで得た参照をそのまま出力ハンドルへ移譲する（解放はスクリプト側で行われる）
    *static_cast<CScriptArray **>(ref) = array;
    return true;
}

/// @brief 型IDに対応するコンポーネントを新規生成してオブジェクトへ追加し、出力ハンドルへ格納する
/// @param ref 出力先（T@ 変数へのポインタ）。渡した変数の型からどのコンポーネントを追加するか決まる
/// @param typeId 出力先のスクリプト型ID
/// @return 追加できた場合は true（型が未登録、または追加数上限などで失敗した場合は false）
bool AddComponentIntoHandle(EmptyObject &obj, void *ref, int typeId) {
    if (!ref || !(typeId & asTYPEID_OBJHANDLE)) return false;
    const int baseTypeId = typeId & ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
    auto it = BindingData().components.find(baseTypeId);
    if (it == BindingData().components.end()) {
        *static_cast<void **>(ref) = nullptr;
        return false;
    }

    auto newComponent = CreateObjectComponentByType(it->second.engineTypeName);
    IObjectComponent *added = newComponent ? obj.AddComponent(std::move(newComponent)) : nullptr;
    void *handle = added ? it->second.wrapAsHandle(added) : nullptr;
    *static_cast<void **>(ref) = handle;
    return handle != nullptr;
}

/// @brief ?&in で渡されたコンポーネントハンドルをオブジェクトから削除する
/// @param ref 削除したいコンポーネントハンドルへのポインタ
/// @param typeId 渡されたハンドルのスクリプト型ID
/// @return 削除できた場合は true
bool RemoveComponentFromHandle(EmptyObject &obj, void *ref, int typeId) {
    if (!ref || !(typeId & asTYPEID_OBJHANDLE)) return false;
    const int baseTypeId = typeId & ~(asTYPEID_OBJHANDLE | asTYPEID_HANDLETOCONST);
    auto it = BindingData().components.find(baseTypeId);
    if (it == BindingData().components.end()) return false;

    void *handlePtr = *static_cast<void **>(ref);
    if (!handlePtr) return false;
    IObjectComponent *component = it->second.resolveHandle(handlePtr);
    if (!component) { ThrowDestroyedObjectException(); return false; }
    return obj.RemoveComponent(component);
}

/// @brief Object/Scene/HitInfo とそれらのメソッドを登録する
/// @details Object::GetTransform() が Transform@ を返すため、RegisterTransformType の後に呼ぶこと。
///          MeshRenderer 等ここより後に登録されるコンポーネントは Object@/Scene@ を
///          パラメータ/戻り値として自由に参照できる（型は既に登録済みのため）。
void RegisterObjectTypes(asIScriptEngine *engine) {
    // シーン変数の ?&in/?&out 変換で使うタイプIDをキャッシュする（string/Vector2等はここまでに登録済み）
    BindingData(engine).variables.stringTypeId = engine->GetTypeIdByDecl("string");
    BindingData(engine).variables.vector2TypeId = engine->GetTypeIdByDecl("Vector2");
    BindingData(engine).variables.vector3TypeId = engine->GetTypeIdByDecl("Vector3");
    BindingData(engine).variables.vector4TypeId = engine->GetTypeIdByDecl("Vector4");
    BindingData(engine).variables.quaternionTypeId = engine->GetTypeIdByDecl("Quaternion");

    // Objectはスクリプトから参照先の生死を安全に判定できるよう、生ポインタではなくUUID保持の
    // 参照カウント式ハンドル(ScriptObjectHandle)で登録する。各メソッドは呼び出しの都度Resolve()で
    // 生存確認し、削除済みならAngelScriptの例外として処理する（詳細はScriptObjectHandle.h参照）
    asbind20::ref_class<ScriptObjectHandle>(engine, "Object")
        .addref(&ScriptObjectHandle::AddRef)
        .release(&ScriptObjectHandle::Release)
        .method("const string &GetName() const", [](const ScriptObjectHandle &self) -> const std::string & {
            static const std::string kEmpty;
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetName();
        })
        .method("void SetName(const string &in)", [](ScriptObjectHandle &self, const std::string &name) {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return; }
            obj->SetName(name);
        })
        .method("bool IsActive() const", [](const ScriptObjectHandle &self) -> bool {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return false; }
            return obj->IsActive();
        })
        .method("void SetActive(bool)", [](ScriptObjectHandle &self, bool active) {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return; }
            obj->SetActive(active);
        })
        .method("void SetComponentsActiveExceptTransformAndScript(bool)", [](ScriptObjectHandle &self, bool active) {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return; }
            obj->SetComponentsActiveExceptTransformAndScript(active);
        })
        .method("void SetTag(const string &in)", [](ScriptObjectHandle &self, const std::string &tag) {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return; }
            obj->SetTag(tag);
        })
        .method("Tag GetTag() const", [](const ScriptObjectHandle &self) -> Tag {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return Tag(); }
            return obj->GetTag();
        })
        .method("const string &GetTagName() const", [](const ScriptObjectHandle &self) -> const std::string & {
            static const std::string kEmpty;
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTagName();
        })
        // オブジェクト固有のUUID(シーンJSON上のフォルダ名と同じ値)。シーン内に複数存在しうる
        // オブジェクト(宝箱・会話トリガー等)ごとのセーブデータキーを作る用途などに使う
        .method("string GetUUID() const", [](const ScriptObjectHandle &self) -> std::string {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return std::string(); }
            return obj->GetObjectID().ToString();
        })
        .method("Transform@ GetTransform()", [](ScriptObjectHandle &self) -> ScriptComponentHandle<Transform> * {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<Transform>::Create(obj->GetComponent<Transform>());
        })
        .method("bool GetComponent(?&out)", [](ScriptObjectHandle &self, void *ref, int typeId) -> bool {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return false; }
            return GetComponentIntoHandle(*obj, ref, typeId);
        })
        .method("bool GetComponents(?&out)", [](ScriptObjectHandle &self, void *ref, int typeId) -> bool {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return false; }
            return GetComponentsIntoArray(*obj, ref, typeId);
        })
        .method("bool AddComponent(?&out)", [](ScriptObjectHandle &self, void *ref, int typeId) -> bool {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return false; }
            return AddComponentIntoHandle(*obj, ref, typeId);
        })
        .method("bool RemoveComponent(?&in)", [](ScriptObjectHandle &self, void *ref, int typeId) -> bool {
            EmptyObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return false; }
            return RemoveComponentFromHandle(*obj, ref, typeId);
        });

    asbind20::value_class<ScriptHitInfo>(engine, "HitInfo")
        .behaviours_by_traits()
        .property("Vector3 normal", &ScriptHitInfo::normal)
        .property("float penetration", &ScriptHitInfo::penetration)
        .property("Object@ selfObject", &ScriptHitInfo::selfObject)
        .property("Object@ otherObject", &ScriptHitInfo::otherObject)
        .property("Collider@ selfCollider", &ScriptHitInfo::selfCollider)
        .property("Collider@ otherCollider", &ScriptHitInfo::otherCollider);

    engine->RegisterEnum("CollisionShapeType2D");
    engine->RegisterEnumValue("CollisionShapeType2D", "Point", 0);
    engine->RegisterEnumValue("CollisionShapeType2D", "Circle", 1);
    engine->RegisterEnumValue("CollisionShapeType2D", "Box", 2);
    engine->RegisterEnumValue("CollisionShapeType2D", "Segment", 3);
    engine->RegisterEnumValue("CollisionShapeType2D", "Capsule", 4);
    engine->RegisterEnum("CollisionShapeType3D");
    engine->RegisterEnumValue("CollisionShapeType3D", "Sphere", 0);
    engine->RegisterEnumValue("CollisionShapeType3D", "Box", 1);
    engine->RegisterEnumValue("CollisionShapeType3D", "Capsule", 2);
    engine->RegisterEnumValue("CollisionShapeType3D", "ConvexMesh", 3);
    asbind20::value_class<CollisionShape2D>(engine, "CollisionShape2D")
        .behaviours_by_traits()
        .property("CollisionShapeType2D type", &CollisionShape2D::type)
        .property("Vector2 center", &CollisionShape2D::center)
        .property("Vector2 halfSize", &CollisionShape2D::halfSize)
        .property("Vector2 start", &CollisionShape2D::start)
        .property("Vector2 end", &CollisionShape2D::end)
        .property("float radius", &CollisionShape2D::radius)
        .property("float rotation", &CollisionShape2D::rotation);
    asbind20::value_class<CollisionShape3D>(engine, "CollisionShape3D")
        .behaviours_by_traits()
        .property("CollisionShapeType3D type", &CollisionShape3D::type)
        .property("Vector3 center", &CollisionShape3D::center)
        .property("Vector3 halfExtents", &CollisionShape3D::halfExtents)
        .property("Quaternion rotation", &CollisionShape3D::rotation)
        .property("float radius", &CollisionShape3D::radius)
        .property("float height", &CollisionShape3D::height)
        .method("void SetVertices(array<Vector3>@)", [](CollisionShape3D &shape, CScriptArray *vertices) {
            shape.vertices.clear();
            if (!vertices) return;
            shape.vertices.reserve(vertices->GetSize());
            for (asUINT i = 0; i < vertices->GetSize(); ++i) shape.vertices.push_back(*static_cast<Vector3 *>(vertices->At(i)));
        });
    asbind20::ref_class<ScriptCollisionHit>(engine, "CollisionHit")
        .addref(&ScriptCollisionHit::AddRef)
        .release(&ScriptCollisionHit::Release)
        .property("Vector3 normal", &ScriptCollisionHit::normal)
        .property("float penetration", &ScriptCollisionHit::penetration)
        .property("Object@ selfObject", &ScriptCollisionHit::selfObject)
        .property("Object@ otherObject", &ScriptCollisionHit::otherObject)
        .property("Collider@ selfCollider", &ScriptCollisionHit::selfCollider)
        .property("Collider@ otherCollider", &ScriptCollisionHit::otherCollider);

    // ウィンドウメッセージ通知（OnWindowMessage）へ渡す情報
    asbind20::value_class<ScriptWindowMessageInfo>(engine, "WindowMessageInfo")
        .behaviours_by_traits()
        .property("WindowObject@ sourceComponent", &ScriptWindowMessageInfo::sourceComponent)
        .property("uint message", &ScriptWindowMessageInfo::message)
        .property("uint64 wParam", &ScriptWindowMessageInfo::wparam)
        .property("int64 lParam", &ScriptWindowMessageInfo::lparam);

    asbind20::ref_class<ScriptSceneHandle>(engine, "Scene")
        .addref(&ScriptSceneHandle::AddRef)
        .release(&ScriptSceneHandle::Release)
        .method("const string &GetName() const", SceneCall<&SceneContext::GetName>())
        .method("Object@ GetObject(const string &in) const",
            [](const ScriptSceneHandle &self, const std::string &name) -> ScriptObjectHandle * {
            auto *resolved = self.Resolve();
            if (!resolved) return nullptr;
            auto &scene = *resolved; return ScriptObjectHandle::Create(scene.GetSceneObject(name)); })
        .method("array<Object@>@ GetObjects(const string &in) const", [](const ScriptSceneHandle &self, const std::string &name) -> CScriptArray * {
            auto *resolved = self.Resolve();
            if (!resolved) return nullptr;
            auto &scene = *resolved;
            return MakeObjectArray(scene.GetSceneObjects(name));
        })
        .method("void SetNextSceneName(const string &in)", SceneCall<&SceneContext::SetNextSceneName>())
        .method("bool ChangeToNextScene()", SceneCall<&SceneContext::ChangeToNextScene>())
        .method("bool ChangeSceneWithLoading(const string &in target, const string &in loadingScene)", SceneCall<&SceneContext::ChangeSceneWithLoading>())
        .method("bool BeginSceneLoad(const string &in)", SceneCall<&SceneContext::BeginSceneLoad>())
        .method("bool IsSceneLoading() const", SceneCall<&SceneContext::IsSceneLoading>())
        .method("bool IsSceneLoadReady() const", SceneCall<&SceneContext::IsSceneLoadReady>())
        .method("float GetSceneLoadProgress() const", SceneCall<&SceneContext::GetSceneLoadProgress>())
        .method("string GetSceneLoadError() const", SceneCall<&SceneContext::GetSceneLoadError>())
        .method("string GetSceneLoadTarget() const", SceneCall<&SceneContext::GetSceneLoadTarget>())
        .method("bool ActivateLoadedScene()", SceneCall<&SceneContext::ActivateLoadedScene>())
        .method("void CancelSceneLoad()", SceneCall<&SceneContext::CancelSceneLoad>())
        .method("bool SetSceneLoadBudgetMilliseconds(float)", SceneCall<&SceneContext::SetSceneLoadBudgetMilliseconds>())
        .method("bool HasNextSceneName() const", SceneCall<&SceneContext::HasNextSceneName>())
        .method("void ClearNextSceneName()", SceneCall<&SceneContext::ClearNextSceneName>())
        // オブジェクトの生成・複製・削除
        .method("Object@ CreateObject(const string &in name = \"\")", [](ScriptSceneHandle &self, const std::string &name) -> ScriptObjectHandle * {
            auto *resolved = self.Resolve();
            if (!resolved) return nullptr;
            auto &scene = *resolved;
            return ScriptObjectHandle::Create(scene.CreateEmptyObject(name));
        })
        .method("Object@ CloneObject(Object@ source, const string &in name = \"\", bool includeChildren = false)", [](ScriptSceneHandle &self, ScriptObjectHandle *source, const std::string &name, bool includeChildren) -> ScriptObjectHandle * {
            auto *resolved = self.Resolve();
            if (!resolved) return nullptr;
            auto &scene = *resolved;
            EmptyObject *sourceObj = source ? source->Resolve() : nullptr;
            if (source && !sourceObj) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptObjectHandle::Create(scene.CloneObject(sourceObj, name, includeChildren));
        })
        .method("bool DeleteObject(Object@ obj)", [](ScriptSceneHandle &self, ScriptObjectHandle *handle) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            EmptyObject *obj = handle ? handle->Resolve() : nullptr;
            if (handle && !obj) { ThrowDestroyedObjectException(); return false; }
            return scene.DeleteObject(obj);
        })
        // シーン変数（このシーンが読み込まれている間だけ有効。スクリプト間で値を受け渡すのに使う）
        .method("bool SetVariable(const string &in, ?&in)", [](ScriptSceneHandle &self, const std::string &key, void *ref, int typeId) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return SetSceneVariableFromGeneric(scene, key, ref, typeId);
        })
        .method("bool GetVariable(const string &in, ?&out)", [](ScriptSceneHandle &self, const std::string &key, void *ref, int typeId) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return WriteSceneVariableToGeneric(scene.GetSceneVariable(key), ref, typeId);
        })
        .method("bool HasVariable(const string &in)", [](ScriptSceneHandle &self, const std::string &key) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return scene.GetSceneVariable(key) != nullptr;
        })
        .method("bool RemoveVariable(const string &in)", SceneCall<&SceneContext::RemoveSceneVariable>())
        // グローバルシーン変数（シーンを跨いでも値が残る。SceneManagerが保持する）
        .method("bool SetGlobalVariable(const string &in, ?&in)", [](ScriptSceneHandle &self, const std::string &key, void *ref, int typeId) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return SetGlobalSceneVariableFromGeneric(scene, key, ref, typeId);
        })
        .method("bool GetGlobalVariable(const string &in, ?&out)", [](ScriptSceneHandle &self, const std::string &key, void *ref, int typeId) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return WriteSceneVariableToGeneric(scene.GetGlobalSceneVariable(key), ref, typeId);
        })
        .method("bool HasGlobalVariable(const string &in)", [](ScriptSceneHandle &self, const std::string &key) -> bool {
            auto *resolved = self.Resolve();
            if (!resolved) return false;
            auto &scene = *resolved;
            return scene.GetGlobalSceneVariable(key) != nullptr;
        })
        .method("bool RemoveGlobalVariable(const string &in)", SceneCall<&SceneContext::RemoveGlobalSceneVariable>())
        .method("void ClearGlobalVariables()", SceneCall<&SceneContext::ClearGlobalSceneVariables>())
        // グローバルシーン変数の永続化（ゲームのセーブ/ロード用途。filePathを省略すると既定のパスを使用する）
        .method("bool SaveGlobalVariables(const string &in filePath = \"\") const", SceneCall<&SceneContext::SaveGlobalSceneVariables>())
        .method("bool LoadGlobalVariables(const string &in filePath = \"\")", SceneCall<&SceneContext::LoadGlobalSceneVariables>())
        // ゲームループの終了要求（エディター実行時は再生停止として扱われる）
        .method("void RequestExitGameLoop()", SceneCall<&SceneContext::RequestExitGameLoop>())
        // シーンが再生中かどうか（エディターでPlayボタンを押している間のみtrue。
        // エディターを持たないビルドではこのフラグ自体が意味を持たないため、
        // セーブ処理などの分岐にはIsEditorBuild()と組み合わせて使うこと）
        .method("bool IsPlaying() const", SceneCall<&SceneContext::IsPlaying>());

    // スクリプト側でコンポーネントの動作を定義するためのインターフェース
    // （ScriptComponentはこのインターフェースを実装したクラスを探して実行する）
    engine->RegisterInterface("ScriptComponentBehavior");

    // エディターツール用スクリプトのインターフェース
    // （EditorToolManagerがEditorToolsフォルダの.asからこのインターフェースを実装したクラスを探して実行する）
    engine->RegisterInterface("EditorTool");
}

} // namespace KashipanEngine::ScriptBindingsInternal
