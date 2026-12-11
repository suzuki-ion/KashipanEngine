#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include <cmath>

#include "Objects/Collision/CollisionQuery.h"
#include "Scene/Components/SceneObjectCollider.h"

namespace KashipanEngine::ScriptBindingsInternal {

namespace {

/// @brief ICollider::Shape をスクリプト用の ColliderShape 列挙型として登録する
void RegisterColliderShapeEnum(asIScriptEngine *engine) {
    engine->RegisterEnum("ColliderShape");
    engine->RegisterEnumValue("ColliderShape", "Box", static_cast<int>(ICollider::Shape::Box));
    engine->RegisterEnumValue("ColliderShape", "Sphere", static_cast<int>(ICollider::Shape::Sphere));
    engine->RegisterEnumValue("ColliderShape", "Capsule", static_cast<int>(ICollider::Shape::Capsule));
    engine->RegisterEnumValue("ColliderShape", "Ray", static_cast<int>(ICollider::Shape::Ray));
    engine->RegisterEnumValue("ColliderShape", "Mesh", static_cast<int>(ICollider::Shape::Mesh));
    engine->RegisterEnumValue("ColliderShape", "Ray2D", static_cast<int>(ICollider::Shape::Ray2D));
    engine->RegisterEnumValue("ColliderShape", "Box2D", static_cast<int>(ICollider::Shape::Box2D));
    engine->RegisterEnumValue("ColliderShape", "Circle2D", static_cast<int>(ICollider::Shape::Circle2D));
    engine->RegisterEnumValue("ColliderShape", "Capsule2D", static_cast<int>(ICollider::Shape::Capsule2D));
}

template <typename Hit>
CScriptArray *MakeCollisionHitArray(const std::vector<Hit> &hits) {
    auto *context = asGetActiveContext();
    auto *type = context ? context->GetEngine()->GetTypeInfoByDecl("array<CollisionHit@>") : nullptr;
    if (!type) return nullptr;
    auto *array = CScriptArray::Create(type, static_cast<asUINT>(hits.size()));
    for (asUINT i = 0; i < hits.size(); ++i) {
        auto *result = new ScriptCollisionHit();
        const auto &hit = hits[i];
        result->normal = hit.normal;
        result->penetration = hit.penetration;
        result->selfObject = ScriptObjectHandle::Create(hit.selfObject);
        result->otherObject = ScriptObjectHandle::Create(hit.otherObject);
        result->selfCollider = ScriptComponentHandle<ICollider>::Create(hit.selfCollider);
        result->otherCollider = ScriptComponentHandle<ICollider>::Create(hit.otherCollider);
        array->SetValue(i, &result);
        result->Release();
    }
    return array;
}

SceneObjectCollider *GetQueryScene() {
    auto *scene = ScriptExecutionScope::GetCurrentSceneContext();
    auto *colliders = scene ? scene->GetComponent<SceneObjectCollider>() : nullptr;
    if (!colliders && asGetActiveContext()) asGetActiveContext()->SetException("Collision query requires a scene with SceneObjectCollider");
    return colliders;
}

EmptyObject *ResolveQueryIgnore(ScriptObjectHandle *ignore) {
    if (!ignore) return nullptr;
    auto *object = ignore->Resolve();
    if (!object) ThrowDestroyedObjectException();
    return object;
}

} // namespace

/// @brief Collider（ICollider基底）型を参照型として登録する
/// @details HitInfoのselfCollider/otherColliderで「どのコライダー同士が衝突したか」を
///          受け渡すための共通型。各コライダー型はopImplCastでこの型へ暗黙変換でき、
///          cast<BoxCollider>(hit.otherCollider) のように具体型へダウンキャストもできる。
///          他のコンポーネントと同様、生ポインタではなくScriptComponentHandle<ICollider>
///          （UUID+追加順ID保持の参照カウント式ハンドル）として公開する
void RegisterColliderBaseType(asIScriptEngine *engine) {
    RegisterColliderShapeEnum(engine);
    asbind20::ref_class<ScriptComponentHandle<ICollider>>(engine, "Collider")
        .addref(&ScriptComponentHandle<ICollider>::AddRef)
        .release(&ScriptComponentHandle<ICollider>::Release)
        .method("bool IsActive() const", SafeCall<static_cast<bool (ICollider::*)() const>(&ICollider::IsActive)>())
        .method("void SetActive(bool)", SafeCall<static_cast<void (ICollider::*)(bool)>(&ICollider::SetActive)>())
        .method("const string &GetComponentType() const", [](const ScriptComponentHandle<ICollider> &self) -> const std::string & {
            static const std::string kEmpty;
            ICollider *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetComponentType();
        })
        .method("void SetTag(const string &in)", SafeCall<static_cast<void (ICollider::*)(const std::string &)>(&ICollider::SetTag)>())
        .method("Tag GetTag() const", [](const ScriptComponentHandle<ICollider> &self) -> Tag {
            ICollider *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return Tag(); }
            return obj->GetTag();
        })
        .method("const string &GetTagName() const", [](const ScriptComponentHandle<ICollider> &self) -> const std::string & {
            static const std::string kEmpty;
            ICollider *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTagName();
        })
        .method("bool IsTrigger() const", SafeCall<static_cast<bool (ICollider::*)() const noexcept>(&ICollider::IsTrigger)>())
        .method("void SetTrigger(bool)", SafeCall<static_cast<void (ICollider::*)(bool) noexcept>(&ICollider::SetTrigger)>())
        .method("bool IsContinuousDetection() const", SafeCall<static_cast<bool (ICollider::*)() const noexcept>(&ICollider::IsContinuousDetection)>())
        .method("void SetContinuousDetection(bool)", SafeCall<static_cast<void (ICollider::*)(bool) noexcept>(&ICollider::SetContinuousDetection)>())
        .method("bool Is2D() const", SafeCall<static_cast<bool (ICollider::*)() const noexcept>(&ICollider::Is2D)>())
        .method("ColliderShape GetShape() const", SafeCall<static_cast<ICollider::Shape (ICollider::*)() const noexcept>(&ICollider::GetShape)>())
        .method("Vector3 GetOwnerWorldPosition() const", SafeCall<static_cast<Vector3 (ICollider::*)() const>(&ICollider::GetOwnerWorldPosition)>())
        .method("bool IsSyncPositionEnabled(int) const", SafeCall<static_cast<bool (ICollider::*)(int) const noexcept>(&ICollider::IsSyncPositionEnabled)>())
        .method("bool IsSyncRotationEnabled() const", SafeCall<static_cast<bool (ICollider::*)() const noexcept>(&ICollider::IsSyncRotationEnabled)>())
        .method("bool IsSyncScaleEnabled(int) const", SafeCall<static_cast<bool (ICollider::*)(int) const noexcept>(&ICollider::IsSyncScaleEnabled)>())
        .method("Vector3 GetSyncedOwnerPosition() const", SafeCall<static_cast<Vector3 (ICollider::*)() const>(&ICollider::GetSyncedOwnerPosition)>())
        .method("Vector3 GetSyncedOwnerRotationEuler() const", SafeCall<static_cast<Vector3 (ICollider::*)() const>(&ICollider::GetSyncedOwnerRotationEuler)>())
        .method("Quaternion GetSyncedOwnerRotation() const", SafeCall<static_cast<Quaternion (ICollider::*)() const>(&ICollider::GetSyncedOwnerRotation)>())
        .method("Vector3 GetSyncedOwnerScale() const", SafeCall<static_cast<Vector3 (ICollider::*)() const>(&ICollider::GetSyncedOwnerScale)>())
        .method("Vector2 RotateOffsetBySyncedRotation2D(const Vector2 &in) const", SafeCall<static_cast<Vector2 (ICollider::*)(const Vector2 &) const>(&ICollider::RotateOffsetBySyncedRotation2D)>());
}

/// @brief ICollider*のポインタ配列から array<Collider@>@ を構築する（RigidBody2D/3D::GetOwnerColliders用）
CScriptArray *MakeColliderArray(const std::vector<ICollider *> &colliders) {
    asIScriptContext *context = asGetActiveContext();
    asIScriptEngine *engine = context ? context->GetEngine() : nullptr;
    if (!engine) return nullptr;

    asITypeInfo *arrayType = engine->GetTypeInfoByDecl("array<Collider@>");
    if (!arrayType) return nullptr;

    CScriptArray *array = CScriptArray::Create(arrayType, static_cast<asUINT>(colliders.size()));
    if (!array) return nullptr;
    for (asUINT i = 0; i < colliders.size(); ++i) {
        // ScriptComponentHandle<ICollider>::Createはrefcount=1で生成される。SetValueは配列側で
        // 独自にAddRefするため、格納後にこちら側の分をReleaseして所有権を配列だけに残す
        ScriptComponentHandle<ICollider> *handle = ScriptComponentHandle<ICollider>::Create(colliders[i]);
        void *handlePtr = handle;
        array->SetValue(i, &handlePtr);
        if (handle) handle->Release();
    }
    return array;
}

CScriptArray *QueryCollision2D(const CollisionShape2D &shape, bool includeTriggers, ScriptObjectHandle *ignore) {
    auto *scene = GetQueryScene();
    auto *ignored = ResolveQueryIgnore(ignore);
    if (!scene || (ignore && !ignored)) return nullptr;
    ColliderInfo2D info;
    info.shape = shape.Build();
    if (shape.type < CollisionShapeType2D::Point || shape.type > CollisionShapeType2D::Capsule || !IsValidQueryShape(info.shape)) {
        asGetActiveContext()->SetException("Invalid CollisionShape2D");
        return nullptr;
    }
    return MakeCollisionHitArray(scene->Query2D(info, includeTriggers, ignored));
}

CScriptArray *QueryCollision3D(const CollisionShape3D &shape, bool includeTriggers, ScriptObjectHandle *ignore) {
    auto *scene = GetQueryScene();
    auto *ignored = ResolveQueryIgnore(ignore);
    if (!scene || (ignore && !ignored)) return nullptr;
    bool valid = IsFinite(shape.center) && std::isfinite(shape.rotation.NormSquared()) && shape.rotation.NormSquared() > 0;
    switch (shape.type) {
    case CollisionShapeType3D::Sphere: valid &= std::isfinite(shape.radius) && shape.radius > 0; break;
    case CollisionShapeType3D::Box: valid &= IsFinite(shape.halfExtents) && shape.halfExtents.x > 0 && shape.halfExtents.y > 0 && shape.halfExtents.z > 0; break;
    case CollisionShapeType3D::Capsule: valid &= std::isfinite(shape.radius) && shape.radius > 0 && std::isfinite(shape.height) && shape.height > 0; break;
    case CollisionShapeType3D::ConvexMesh:
        valid &= shape.vertices.size() >= 4;
        for (const auto &v : shape.vertices) valid &= IsFinite(v);
        break;
    default: valid = false; break;
    }
    if (!valid) { asGetActiveContext()->SetException("Invalid CollisionShape3D"); return nullptr; }
    return MakeCollisionHitArray(scene->Query3D(shape.Build(), shape.center, shape.rotation, includeTriggers, ignored));
}

CScriptArray *QueryCollider(const ScriptComponentHandle<ICollider> *handle, bool includeTriggers, ScriptObjectHandle *ignore) {
    auto *scene = GetQueryScene();
    auto *ignored = ResolveQueryIgnore(ignore);
    auto *component = handle ? handle->Resolve() : nullptr;
    if (!scene || (ignore && !ignored)) return nullptr;
    if (!component) { asGetActiveContext()->SetException("QueryCollider requires a live Collider"); return nullptr; }
    const auto *owner = component->GetOwnerObject();
    if (!owner || ScriptExecutionScope::GetCurrentSceneContext()->GetSceneObject(owner->GetObjectID()) != owner) {
        asGetActiveContext()->SetException("QueryCollider must belong to the current scene"); return nullptr;
    }
    if (component->Is2D()) {
        auto info = component->BuildColliderInfo2D();
        if (info) {
            info->sourceCollider = component;
            return MakeCollisionHitArray(scene->Query2D(*info, includeTriggers, ignored));
        }
    } else {
        auto info = component->BuildColliderInfo3D();
        if (info) {
            info->sourceCollider = component;
            return MakeCollisionHitArray(scene->Query3D(*info, {}, Quaternion::Identity(), includeTriggers, ignored));
        }
    }
    asGetActiveContext()->SetException("Collider has no overlap shape; use RayCollider.CastRay for a 3D ray");
    return nullptr;
}

} // namespace KashipanEngine::ScriptBindingsInternal
