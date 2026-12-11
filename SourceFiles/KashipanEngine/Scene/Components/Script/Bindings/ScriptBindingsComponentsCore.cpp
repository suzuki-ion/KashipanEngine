#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Objects/Components/Animator.h"
#include "Objects/Components/Comment.h"
#include "Objects/Components/Compute/ComputeShaderProcessing.h"
#include "Objects/Components/InputCommandApplier.h"
#include "Objects/Components/KeyFrameAnimator.h"
#include "Objects/Components/ObjectAnchor.h"
#include "Objects/Components/ParticleSystem2D.h"
#include "Objects/Components/ParticleSystem3D.h"
#include "Objects/Components/PreTransform.h"
#include "Objects/Components/PrefabInstanceComponent.h"
#include "Objects/Components/Rotation.h"
#include "Objects/Components/SceneVariableApplier.h"
#include "Objects/Components/ScriptComponent.h"
#include "Objects/Components/Shake.h"
#include "Objects/Components/TargetLookAt.h"
#include "Objects/Components/Transform.h"
#include "Objects/Components/TransformSync.h"
#include "Objects/Components/Velocity.h"

namespace KashipanEngine::ScriptBindingsInternal {

namespace {

/// @brief Transform.SetParentObject(Object@)の実体（nullを渡すと親を解除する）
bool TransformSetParentObject(ScriptComponentHandle<Transform> *self, ScriptObjectHandle *parent) {
    Transform *transform = self ? self->Resolve() : nullptr;
    if (!transform) { ThrowDestroyedObjectException(); return false; }
    if (!parent) return transform->SetParentObject(static_cast<EmptyObject *>(nullptr));
    EmptyObject *parentObject = ResolveObjectArg(parent);
    if (!parentObject) return false;
    return transform->SetParentObject(parentObject);
}

/// @brief Transform.GetParentObject()の実体（親が無い場合はnull）
ScriptObjectHandle *TransformGetParentObject(ScriptComponentHandle<Transform> *self) {
    Transform *transform = self ? self->Resolve() : nullptr;
    if (!transform) { ThrowDestroyedObjectException(); return nullptr; }
    return ScriptObjectHandle::Create(transform->GetParentObject());
}

} // namespace

/// @brief Transformコンポーネントを登録する
/// @details Object::GetTransform() が Transform@ を返すため、Object/Scene（RegisterObjectTypes）より
///          先に登録しておく必要がある。BindingData().components のクリアもここで行う（最初に呼ばれるため）
void RegisterTransformType(asIScriptEngine *engine) {
    BindingData(engine).components.clear();

    RegisterComponentType<Transform>(engine, "Transform")
        .method("void SetTranslate(const Vector3 &in)", SafeCall<&Transform::SetTranslate>())
        .method("const Vector3 &GetTranslate() const", SafeCall<&Transform::GetTranslate>())
        .method("void SetRotate(const Vector3 &in)", SafeCall<&Transform::SetRotate>())
        .method("const Vector3 &GetRotate() const", SafeCall<&Transform::GetRotate>())
        .method("void SetRotateQuaternion(const Quaternion &in)", SafeCall<&Transform::SetRotateQuaternion>())
        .method("const Quaternion &GetRotateQuaternion() const", SafeCall<&Transform::GetRotateQuaternion>())
        .method("void SetScale(const Vector3 &in)", SafeCall<&Transform::SetScale>())
        .method("const Vector3 &GetScale() const", SafeCall<&Transform::GetScale>())
        .method("const Matrix4x4 &GetWorldMatrix()", SafeCall<&Transform::GetWorldMatrix>())
        .method("Vector3 GetWorldPosition()", SafeCall<&Transform::GetWorldPosition>())
        .method("Vector3 GetWorldRotate() const", SafeCall<&Transform::GetWorldRotate>())
        .method("Quaternion GetWorldRotateQuaternion() const", SafeCall<&Transform::GetWorldRotateQuaternion>())
        .method("Vector3 GetWorldScale()", SafeCall<&Transform::GetWorldScale>());
}

/// @brief Transform周辺・パーティクル・アニメーション・スクリプト等の汎用コンポーネントを登録する
void RegisterCoreComponentTypes(asIScriptEngine *engine) {
    // Transformの親子付けはObject@を参照するため、Object登録後のここでTransformへ追加する
    // （Transform本体はObject::GetTransform()のためObjectより先に登録している）
    engine->RegisterObjectMethod("Transform", "bool SetParentObject(Object@ parent)",
        asFUNCTION(TransformSetParentObject), asCALL_CDECL_OBJFIRST);
    engine->RegisterObjectMethod("Transform", "Object@ GetParentObject() const",
        asFUNCTION(TransformGetParentObject), asCALL_CDECL_OBJFIRST);

    RegisterComponentType<Velocity>(engine, "Velocity")
        .method("void SetVelocity(const Vector3 &in)", SafeCall<&Velocity::SetVelocity>())
        .method("const Vector3 &GetVelocity() const", SafeCall<&Velocity::GetVelocity>())
        .method("void SetAcceleration(const Vector3 &in)", SafeCall<&Velocity::SetAcceleration>())
        .method("const Vector3 &GetAcceleration() const", SafeCall<&Velocity::GetAcceleration>())
        .method("void AddVelocity(const Vector3 &in)", SafeCall<&Velocity::AddVelocity>());

    RegisterComponentType<Rotation>(engine, "Rotation")
        .method("void SetAngularVelocity(const Vector3 &in)", SafeCall<&Rotation::SetAngularVelocity>())
        .method("const Vector3 &GetAngularVelocity() const", SafeCall<&Rotation::GetAngularVelocity>())
        .method("void SetAngularAcceleration(const Vector3 &in)", SafeCall<&Rotation::SetAngularAcceleration>())
        .method("const Vector3 &GetAngularAcceleration() const", SafeCall<&Rotation::GetAngularAcceleration>())
        .method("void AddAngularVelocity(const Vector3 &in)", SafeCall<&Rotation::AddAngularVelocity>());

    RegisterComponentType<PreTransform>(engine, "PreTransform")
        .method("const Vector3 &GetPreviousTranslate() const", SafeCall<&PreTransform::GetPreviousTranslate>())
        .method("const Vector3 &GetPreviousRotate() const", SafeCall<&PreTransform::GetPreviousRotate>())
        .method("const Quaternion &GetPreviousRotateQuaternion() const", SafeCall<&PreTransform::GetPreviousRotateQuaternion>())
        .method("const Vector3 &GetPreviousScale() const", SafeCall<&PreTransform::GetPreviousScale>())
        .method("const Matrix4x4 &GetPreviousWorldMatrix() const", SafeCall<&PreTransform::GetPreviousWorldMatrix>())
        .method("const Vector3 &GetPreviousWorldPosition() const", SafeCall<&PreTransform::GetPreviousWorldPosition>())
        .method("const Vector3 &GetPreviousWorldRotate() const", SafeCall<&PreTransform::GetPreviousWorldRotate>())
        .method("const Quaternion &GetPreviousWorldRotateQuaternion() const", SafeCall<&PreTransform::GetPreviousWorldRotateQuaternion>())
        .method("const Vector3 &GetPreviousWorldScale() const", SafeCall<&PreTransform::GetPreviousWorldScale>());

    // TargetLookAtの回転モード（ParticleSystemのビルボード設定でも使うため先に登録する）
    engine->RegisterEnum("TargetLookAtMode");
    engine->RegisterEnumValue("TargetLookAtMode", "SyncRotation", static_cast<int>(TargetLookAt::RotationMode::SyncRotation));
    engine->RegisterEnumValue("TargetLookAtMode", "LookAt", static_cast<int>(TargetLookAt::RotationMode::LookAt));

    RegisterComponentType<ParticleSystem2D>(engine, "ParticleSystem2D")
        .method("void Play()", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.Play(); })
        .method("void Stop()", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.Stop(); })
        .method("bool IsPlaying() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> bool {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ParticleSystem2D &self = *selfPtr; return self.IsPlaying(); })
        .method("void Clear()", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.Clear(); })
        .method("void SetEmissionRate(float)", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle, float rate) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.SetEmissionRate(rate); })
        .method("float GetEmissionRate() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> float {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ParticleSystem2D &self = *selfPtr; return self.GetEmissionRate(); })
        .method("void SetMaxParticles(int)", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle, int count) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.SetMaxParticles(count); })
        .method("int GetMaxParticles() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> int {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ParticleSystem2D &self = *selfPtr; return self.GetMaxParticles(); })
        .method("void SetBillboard(bool)", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle, bool enabled) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.SetBillboard(enabled); })
        .method("bool IsBillboard() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> bool {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ParticleSystem2D &self = *selfPtr; return self.IsBillboard(); })
        .method("void SetBillboardTarget(Object@)", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle, ScriptObjectHandle *obj) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.SetBillboardTarget(ResolveObjectArg(obj)); })
        .method("Object@ GetBillboardTarget() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> ScriptObjectHandle * {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ParticleSystem2D &self = *selfPtr; return ScriptObjectHandle::Create(self.GetBillboardTarget()); })
        .method("void SetBillboardRotationMode(TargetLookAtMode)", [](ScriptComponentHandle<ParticleSystem2D> &selfHandle, TargetLookAt::RotationMode mode) {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem2D &self = *selfPtr; self.SetBillboardRotationMode(mode); })
        .method("TargetLookAtMode GetBillboardRotationMode() const", [](const ScriptComponentHandle<ParticleSystem2D> &selfHandle) -> TargetLookAt::RotationMode {
            ParticleSystem2D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<TargetLookAt::RotationMode>(); }
            const ParticleSystem2D &self = *selfPtr; return self.GetBillboardRotationMode(); });

    RegisterComponentType<ParticleSystem3D>(engine, "ParticleSystem3D")
        .method("void Play()", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.Play(); })
        .method("void Stop()", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.Stop(); })
        .method("bool IsPlaying() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> bool {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ParticleSystem3D &self = *selfPtr; return self.IsPlaying(); })
        .method("void Clear()", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.Clear(); })
        .method("void SetEmissionRate(float)", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle, float rate) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.SetEmissionRate(rate); })
        .method("float GetEmissionRate() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> float {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const ParticleSystem3D &self = *selfPtr; return self.GetEmissionRate(); })
        .method("void SetMaxParticles(int)", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle, int count) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.SetMaxParticles(count); })
        .method("int GetMaxParticles() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> int {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ParticleSystem3D &self = *selfPtr; return self.GetMaxParticles(); })
        .method("void SetBillboard(bool)", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle, bool enabled) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.SetBillboard(enabled); })
        .method("bool IsBillboard() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> bool {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ParticleSystem3D &self = *selfPtr; return self.IsBillboard(); })
        .method("void SetBillboardTarget(Object@)", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle, ScriptObjectHandle *obj) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.SetBillboardTarget(ResolveObjectArg(obj)); })
        .method("Object@ GetBillboardTarget() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> ScriptObjectHandle * {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ParticleSystem3D &self = *selfPtr; return ScriptObjectHandle::Create(self.GetBillboardTarget()); })
        .method("void SetBillboardRotationMode(TargetLookAtMode)", [](ScriptComponentHandle<ParticleSystem3D> &selfHandle, TargetLookAt::RotationMode mode) {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return; }
            ParticleSystem3D &self = *selfPtr; self.SetBillboardRotationMode(mode); })
        .method("TargetLookAtMode GetBillboardRotationMode() const", [](const ScriptComponentHandle<ParticleSystem3D> &selfHandle) -> TargetLookAt::RotationMode {
            ParticleSystem3D *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<TargetLookAt::RotationMode>(); }
            const ParticleSystem3D &self = *selfPtr; return self.GetBillboardRotationMode(); });

    RegisterComponentType<TargetLookAt>(engine, "TargetLookAt")
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<TargetLookAt> &cHandle, ScriptObjectHandle *obj) {
            TargetLookAt *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TargetLookAt &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<TargetLookAt> &cHandle) -> ScriptObjectHandle * {
            TargetLookAt *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const TargetLookAt &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("void SetRotationOffset(const Vector3 &in)", SafeCall<&TargetLookAt::SetRotationOffset>())
        .method("const Vector3 &GetRotationOffset() const", SafeCall<&TargetLookAt::GetRotationOffset>())
        .method("void SetRotationMode(TargetLookAtMode)", SafeCall<&TargetLookAt::SetRotationMode>())
        .method("TargetLookAtMode GetRotationMode() const", SafeCall<&TargetLookAt::GetRotationMode>())
        .method("void SetFollowStrength(float)", SafeCall<&TargetLookAt::SetFollowStrength>())
        .method("float GetFollowStrength() const", SafeCall<&TargetLookAt::GetFollowStrength>());

    RegisterComponentType<TransformSync>(engine, "TransformSync")
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<TransformSync> &cHandle, ScriptObjectHandle *obj) {
            TransformSync *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TransformSync &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<TransformSync> &cHandle) -> ScriptObjectHandle * {
            TransformSync *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const TransformSync &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("void SetSyncPosition(bool)", SafeCall<&TransformSync::SetSyncPosition>())
        .method("bool GetSyncPosition() const", SafeCall<&TransformSync::GetSyncPosition>())
        .method("void SetSyncRotation(bool)", SafeCall<&TransformSync::SetSyncRotation>())
        .method("bool GetSyncRotation() const", SafeCall<&TransformSync::GetSyncRotation>())
        .method("void SetSyncScale(bool)", SafeCall<&TransformSync::SetSyncScale>())
        .method("bool GetSyncScale() const", SafeCall<&TransformSync::GetSyncScale>())
        .method("void SetPositionOffset(const Vector3 &in)", SafeCall<&TransformSync::SetPositionOffset>())
        .method("const Vector3 &GetPositionOffset() const", SafeCall<&TransformSync::GetPositionOffset>())
        .method("void SetRotationOffset(const Vector3 &in)", SafeCall<&TransformSync::SetRotationOffset>())
        .method("const Vector3 &GetRotationOffset() const", SafeCall<&TransformSync::GetRotationOffset>())
        .method("void SetScaleOffset(const Vector3 &in)", SafeCall<&TransformSync::SetScaleOffset>())
        .method("const Vector3 &GetScaleOffset() const", SafeCall<&TransformSync::GetScaleOffset>());

    RegisterComponentType<ObjectAnchor>(engine, "ObjectAnchor")
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<ObjectAnchor> &cHandle, ScriptObjectHandle *obj) {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            ObjectAnchor &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<ObjectAnchor> &cHandle) -> ScriptObjectHandle * {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ObjectAnchor &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<ObjectAnchor> &cHandle) -> std::string {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const ObjectAnchor &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        // 範囲の求め方（0=Auto, 1=Mesh, 2=Text, 3=Transform）
        .method("void SetBoundsSource(int)", [](ScriptComponentHandle<ObjectAnchor> &cHandle, int source) {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            if (source < 0 || source > static_cast<int>(ObjectAnchor::BoundsSource::Transform)) return;
            ObjectAnchor &c = *cPtr; c.SetBoundsSource(static_cast<ObjectAnchor::BoundsSource>(source)); })
        .method("int GetBoundsSource() const", [](const ScriptComponentHandle<ObjectAnchor> &cHandle) {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ObjectAnchor &c = *cPtr; return static_cast<int>(c.GetBoundsSource()); })
        .method("int GetResolvedBoundsSource() const", [](const ScriptComponentHandle<ObjectAnchor> &cHandle) {
            ObjectAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ObjectAnchor &c = *cPtr; return static_cast<int>(c.GetResolvedBoundsSource()); })
        .method("void SetAnchorPoint(const Vector3 &in)", SafeCall<&ObjectAnchor::SetAnchorPoint>())
        .method("const Vector3 &GetAnchorPoint() const", SafeCall<&ObjectAnchor::GetAnchorPoint>())
        .method("void SetOffset(const Vector3 &in)", SafeCall<&ObjectAnchor::SetOffset>())
        .method("const Vector3 &GetOffset() const", SafeCall<&ObjectAnchor::GetOffset>())
        .method("void SetOffsetInTargetSpace(bool)", SafeCall<&ObjectAnchor::SetOffsetInTargetSpace>())
        .method("bool GetOffsetInTargetSpace() const", SafeCall<&ObjectAnchor::GetOffsetInTargetSpace>())
        .method("void SetApplyAxes(bool, bool, bool)", SafeCall<&ObjectAnchor::SetApplyAxes>())
        .method("void SetApplyX(bool)", SafeCall<&ObjectAnchor::SetApplyX>())
        .method("void SetApplyY(bool)", SafeCall<&ObjectAnchor::SetApplyY>())
        .method("void SetApplyZ(bool)", SafeCall<&ObjectAnchor::SetApplyZ>())
        .method("bool GetApplyX() const", SafeCall<&ObjectAnchor::GetApplyX>())
        .method("bool GetApplyY() const", SafeCall<&ObjectAnchor::GetApplyY>())
        .method("bool GetApplyZ() const", SafeCall<&ObjectAnchor::GetApplyZ>())
        .method("void SetFollowRotation(bool)", SafeCall<&ObjectAnchor::SetFollowRotation>())
        .method("bool GetFollowRotation() const", SafeCall<&ObjectAnchor::GetFollowRotation>())
        .method("bool TryGetAnchorWorldPosition(Vector3 &out) const", SafeCall<&ObjectAnchor::TryGetAnchorWorldPosition>());

    RegisterComponentType<ScriptComponent>(engine, "ScriptComponent")
        .method("void SetScriptPath(const string &in)", SafeCall<&ScriptComponent::SetScriptPath>())
        .method("const string &GetScriptPath() const", SafeCall<&ScriptComponent::GetScriptPath>())
        .method("string GetClassName() const", SafeCall<&ScriptComponent::GetClassName>())
        .method("bool Reload()", SafeCall<&ScriptComponent::Reload>())
        // 他オブジェクトのScriptComponentを取得した上で、その[SerializeField]変数を名前で直接読み書きする
        // （シーン変数を介さないスクリプト間のデータ受け渡し用。対応型はプリミティブ/数学型/enum、および
        //  Object@・array<T>@・dictionary@・[System.Serializable]クラスを含むあらゆるハンドル型。ただし
        //  呼び出し元と呼び出し先で型IDが完全一致する必要があり、独自クラス/独自enumをやり取りする場合は
        //  shared class / shared enum として宣言すること）
        .method("bool GetVariable(const string &in, ?&out) const", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name, void *ref, int typeId) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ScriptComponent &self = *selfPtr;
            return self.GetVariable(name, ref, typeId);
        })
        .method("bool SetVariable(const string &in, ?&in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name, void *ref, int typeId) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            ScriptComponent &self = *selfPtr;
            return self.SetVariable(name, ref, typeId);
        })
        // 他オブジェクトのScriptComponentを取得した上で、そのBehaviorインスタンスの関数を名前で直接呼び出す
        // （スクリプト間の関数呼び出し用。引数は0〜4個まで対応し、対応する引数型はGetVariable/SetVariableと同じ。
        //  戻り値の有無は問わない。呼び出した関数の戻り値はGetLastReturnValueで取得できる）
        .method("bool CallMethod(const string &in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            return selfPtr->InvokeMethod(name);
        })
        .method("bool CallMethod(const string &in, ?&in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name, void *ref0, int typeId0) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            return selfPtr->InvokeMethod(name, {{ref0, typeId0}});
        })
        .method("bool CallMethod(const string &in, ?&in, ?&in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name,
                void *ref0, int typeId0, void *ref1, int typeId1) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            return selfPtr->InvokeMethod(name, {{ref0, typeId0}, {ref1, typeId1}});
        })
        .method("bool CallMethod(const string &in, ?&in, ?&in, ?&in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name,
                void *ref0, int typeId0, void *ref1, int typeId1, void *ref2, int typeId2) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            return selfPtr->InvokeMethod(name, {{ref0, typeId0}, {ref1, typeId1}, {ref2, typeId2}});
        })
        .method("bool CallMethod(const string &in, ?&in, ?&in, ?&in, ?&in)", [](ScriptComponentHandle<ScriptComponent> &selfHandle, const std::string &name,
                void *ref0, int typeId0, void *ref1, int typeId1, void *ref2, int typeId2, void *ref3, int typeId3) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            return selfPtr->InvokeMethod(name, {{ref0, typeId0}, {ref1, typeId1}, {ref2, typeId2}, {ref3, typeId3}});
        })
        // 直近のCallMethodで呼び出した関数の戻り値を取得する（戻り値の型とtypeIdが完全一致しない場合や、
        // 戻り値の無い関数を呼んだ直後・一度も呼び出していない場合はfalseを返す）
        .method("bool GetLastReturnValue(?&out) const", [](ScriptComponentHandle<ScriptComponent> &selfHandle, void *ref, int typeId) -> bool {
            ScriptComponent *selfPtr = selfHandle.Resolve();
            if (!selfPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const ScriptComponent &self = *selfPtr;
            return self.GetLastReturnValue(ref, typeId);
        });

    RegisterComponentType<Animator>(engine, "Animator")
        .method("void SetClipName(const string &in)", SafeCall<&Animator::SetClipName>())
        .method("const string &GetClipName() const", SafeCall<&Animator::GetClipName>())
        .method("void SetAnimationSourceAssetPath(const string &in)", SafeCall<&Animator::SetAnimationSourceAssetPath>())
        .method("const string &GetAnimationSourceAssetPath() const", SafeCall<&Animator::GetAnimationSourceAssetPath>())
        .method("void SetPlayOnStart(bool)", SafeCall<&Animator::SetPlayOnStart>())
        .method("bool GetPlayOnStart() const", SafeCall<&Animator::GetPlayOnStart>())
        .method("void SetLoop(bool)", SafeCall<&Animator::SetLoop>())
        .method("bool GetLoop() const", SafeCall<&Animator::GetLoop>())
        .method("void SetPlaybackSpeed(float)", SafeCall<&Animator::SetPlaybackSpeed>())
        .method("float GetPlaybackSpeed() const", SafeCall<&Animator::GetPlaybackSpeed>())
        .method("void Play()", SafeCall<&Animator::Play>())
        .method("void Stop()", SafeCall<&Animator::Stop>())
        .method("bool IsPlaying() const", SafeCall<&Animator::IsPlaying>());

    RegisterComponentType<KeyFrameAnimator>(engine, "KeyFrameAnimator")
        .method("bool Play(const string &in name)", SafeCall<&KeyFrameAnimator::Play>())
        .method("bool Stop(const string &in name)", SafeCall<&KeyFrameAnimator::Stop>())
        .method("void PlayAll()", SafeCall<&KeyFrameAnimator::PlayAll>())
        .method("void StopAll()", SafeCall<&KeyFrameAnimator::StopAll>())
        .method("bool IsPlaying(const string &in name) const", SafeCall<&KeyFrameAnimator::IsPlaying>())
        .method("bool SetPlaybackSpeed(const string &in name, float speed)", SafeCall<&KeyFrameAnimator::SetPlaybackSpeed>())
        .method("float GetPlaybackSpeed(const string &in name) const", SafeCall<&KeyFrameAnimator::GetPlaybackSpeed>())
        .method("bool TryGetValue(const string &in name, float &out value) const", SafeCall<&KeyFrameAnimator::TryGetValue>())
        .method("uint GetAnimationCount() const", [](const ScriptComponentHandle<KeyFrameAnimator> &animatorHandle) -> std::uint32_t {
            KeyFrameAnimator *animatorPtr = animatorHandle.Resolve();
            if (!animatorPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::uint32_t>(); }
            const KeyFrameAnimator &animator = *animatorPtr;
            return static_cast<std::uint32_t>(animator.GetAnimationCount());
        })
        .method("bool AddAnimation(const string &in name, const string &in jsonPath)", SafeCall<&KeyFrameAnimator::AddAnimation>())
        .method("bool RemoveAnimation(const string &in name)", SafeCall<&KeyFrameAnimator::RemoveAnimation>())
        .method("void ClearAnimations()", SafeCall<&KeyFrameAnimator::ClearAnimations>())
        .method("bool HasAnimation(const string &in name) const", SafeCall<&KeyFrameAnimator::HasAnimation>())
        .method("bool SetJsonPath(const string &in name, const string &in jsonPath)", SafeCall<&KeyFrameAnimator::SetJsonPath>())
        .method("string GetJsonPath(const string &in name) const", SafeCall<&KeyFrameAnimator::GetJsonPath>())
        .method("bool SetLoop(const string &in name, bool loop)", SafeCall<&KeyFrameAnimator::SetLoop>())
        .method("bool GetLoop(const string &in name) const", SafeCall<&KeyFrameAnimator::GetLoop>())
        .method("bool SetPlayOnStart(const string &in name, bool playOnStart)", SafeCall<&KeyFrameAnimator::SetPlayOnStart>())
        .method("bool GetPlayOnStart(const string &in name) const", SafeCall<&KeyFrameAnimator::GetPlayOnStart>())
        .method("bool SetTimeOffset(const string &in name, float timeOffset)", SafeCall<&KeyFrameAnimator::SetTimeOffset>())
        .method("float GetTimeOffset(const string &in name) const", SafeCall<&KeyFrameAnimator::GetTimeOffset>())
        .method("bool SetValueScale(const string &in name, float valueScale)", SafeCall<&KeyFrameAnimator::SetValueScale>())
        .method("float GetValueScale(const string &in name) const", SafeCall<&KeyFrameAnimator::GetValueScale>())
        .method("bool SetValueOffset(const string &in name, float valueOffset)", SafeCall<&KeyFrameAnimator::SetValueOffset>())
        .method("float GetValueOffset(const string &in name) const", SafeCall<&KeyFrameAnimator::GetValueOffset>())
        .method("bool AddBinding(const string &in name, const string &in componentType, const string &in parameterName, int channel = 0, int componentIndex = 0, bool isScriptVariable = false)",
            SafeCall<&KeyFrameAnimator::AddBinding>())
        .method("bool ClearBindings(const string &in name)", SafeCall<&KeyFrameAnimator::ClearBindings>())
        .method("uint GetBindingCount(const string &in name) const", [](const ScriptComponentHandle<KeyFrameAnimator> &animatorHandle, const std::string &name) -> std::uint32_t {
            KeyFrameAnimator *animatorPtr = animatorHandle.Resolve();
            if (!animatorPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::uint32_t>(); }
            const KeyFrameAnimator &animator = *animatorPtr;
            return static_cast<std::uint32_t>(animator.GetBindingCount(name));
        });

    RegisterComponentType<InputCommandApplier>(engine, "InputCommandApplier")
        .method("bool WasApplied(const string &in name) const", SafeCall<&InputCommandApplier::WasApplied>())
        .method("bool TryGetLastValue(const string &in name, float &out value) const", SafeCall<&InputCommandApplier::TryGetLastValue>())
        .method("uint GetCommandCount() const", [](const ScriptComponentHandle<InputCommandApplier> &applierHandle) -> std::uint32_t {
            InputCommandApplier *applierPtr = applierHandle.Resolve();
            if (!applierPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::uint32_t>(); }
            const InputCommandApplier &applier = *applierPtr;
            return static_cast<std::uint32_t>(applier.GetCommandCount());
        });

    RegisterComponentType<SceneVariableApplier>(engine, "SceneVariableApplier")
        .method("void SetVariableName(const string &in)", SafeCall<&SceneVariableApplier::SetVariableName>())
        .method("const string &GetVariableName() const", SafeCall<&SceneVariableApplier::GetVariableName>())
        .method("bool WasApplied() const", SafeCall<&SceneVariableApplier::WasApplied>());

    RegisterComponentType<Shake>(engine, "Shake")
        // 引数省略時はduration_（インスペクターで設定した既定の再生時間）を使う。明示的に0以下を渡した場合のみ無期限再生になる
        .method("void Play(float = -1.0f)", SafeCall<&Shake::Play>())
        .method("void Stop()", SafeCall<&Shake::Stop>())
        .method("bool IsPlaying() const", SafeCall<&Shake::IsPlaying>())
        // ProcessTiming: 0=即時、1=終了時に遅延実行
        .method("void SetProcessTiming(int)", SafeCall<&Shake::SetProcessTimingInt>())
        .method("int GetProcessTiming() const", SafeCall<&Shake::GetProcessTimingInt>())
        // ApplyTarget: 0=Transformに適用、1=描画のみに適用
        .method("void SetApplyTarget(int)", SafeCall<&Shake::SetApplyTargetInt>())
        .method("int GetApplyTarget() const", SafeCall<&Shake::GetApplyTargetInt>())
        .method("void SetPositionEnable(bool, bool, bool)", SafeCall<&Shake::SetPositionEnable>())
        .method("void SetPositionAmplitude(const Vector3 &in)", SafeCall<&Shake::SetPositionAmplitude>())
        .method("const Vector3 &GetPositionAmplitude() const", SafeCall<&Shake::GetPositionAmplitude>())
        .method("void SetPositionSpeed(const Vector3 &in)", SafeCall<&Shake::SetPositionSpeed>())
        .method("const Vector3 &GetPositionSpeed() const", SafeCall<&Shake::GetPositionSpeed>())
        .method("void SetPositionEaseType(int)", SafeCall<&Shake::SetPositionEaseTypeInt>())
        .method("int GetPositionEaseType() const", SafeCall<&Shake::GetPositionEaseTypeInt>())
        .method("void SetPositionAmplitudeMultiplier(float, float)", SafeCall<&Shake::SetPositionAmplitudeMultiplier>())
        .method("float GetPositionAmplitudeStartMultiplier() const", SafeCall<&Shake::GetPositionAmplitudeStartMultiplier>())
        .method("float GetPositionAmplitudeEndMultiplier() const", SafeCall<&Shake::GetPositionAmplitudeEndMultiplier>())
        .method("void SetPositionSpeedMultiplier(float, float)", SafeCall<&Shake::SetPositionSpeedMultiplier>())
        .method("float GetPositionSpeedStartMultiplier() const", SafeCall<&Shake::GetPositionSpeedStartMultiplier>())
        .method("float GetPositionSpeedEndMultiplier() const", SafeCall<&Shake::GetPositionSpeedEndMultiplier>())
        .method("void SetPositionEnvelopeEaseType(int)", SafeCall<&Shake::SetPositionEnvelopeEaseTypeInt>())
        .method("int GetPositionEnvelopeEaseType() const", SafeCall<&Shake::GetPositionEnvelopeEaseTypeInt>())
        .method("void SetRotationEnable(bool, bool, bool)", SafeCall<&Shake::SetRotationEnable>())
        .method("void SetRotationAmplitude(const Vector3 &in)", SafeCall<&Shake::SetRotationAmplitude>())
        .method("const Vector3 &GetRotationAmplitude() const", SafeCall<&Shake::GetRotationAmplitude>())
        .method("void SetRotationSpeed(const Vector3 &in)", SafeCall<&Shake::SetRotationSpeed>())
        .method("const Vector3 &GetRotationSpeed() const", SafeCall<&Shake::GetRotationSpeed>())
        .method("void SetRotationEaseType(int)", SafeCall<&Shake::SetRotationEaseTypeInt>())
        .method("int GetRotationEaseType() const", SafeCall<&Shake::GetRotationEaseTypeInt>())
        .method("void SetRotationAmplitudeMultiplier(float, float)", SafeCall<&Shake::SetRotationAmplitudeMultiplier>())
        .method("float GetRotationAmplitudeStartMultiplier() const", SafeCall<&Shake::GetRotationAmplitudeStartMultiplier>())
        .method("float GetRotationAmplitudeEndMultiplier() const", SafeCall<&Shake::GetRotationAmplitudeEndMultiplier>())
        .method("void SetRotationSpeedMultiplier(float, float)", SafeCall<&Shake::SetRotationSpeedMultiplier>())
        .method("float GetRotationSpeedStartMultiplier() const", SafeCall<&Shake::GetRotationSpeedStartMultiplier>())
        .method("float GetRotationSpeedEndMultiplier() const", SafeCall<&Shake::GetRotationSpeedEndMultiplier>())
        .method("void SetRotationEnvelopeEaseType(int)", SafeCall<&Shake::SetRotationEnvelopeEaseTypeInt>())
        .method("int GetRotationEnvelopeEaseType() const", SafeCall<&Shake::GetRotationEnvelopeEaseTypeInt>())
        .method("float GetPlayProgress() const", SafeCall<&Shake::GetPlayProgress>());

    RegisterComponentType<Comment>(engine, "Comment")
        .method("void SetComment(const string &in)", SafeCall<&Comment::SetComment>())
        .method("const string &GetComment() const", SafeCall<&Comment::GetComment>());

    RegisterComponentType<ComputeShaderProcessing>(engine, "ComputeShaderProcessing")
        .method("void SetPipelineName(const string &in)", SafeCall<&ComputeShaderProcessing::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&ComputeShaderProcessing::GetPipelineName>())
        .method("void SetGroupCounts(uint, uint, uint)", SafeCall<&ComputeShaderProcessing::SetGroupCounts>())
        .method("void GetGroupCounts(uint &out, uint &out, uint &out) const", SafeCall<&ComputeShaderProcessing::GetGroupCounts>());

    auto prefabInstanceBinder = RegisterComponentType<PrefabInstanceComponent>(engine, "PrefabInstanceComponent");
    prefabInstanceBinder
        .method("string GetPrefabID() const", [](const ScriptComponentHandle<PrefabInstanceComponent> &cHandle) -> std::string {
            PrefabInstanceComponent *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const PrefabInstanceComponent &c = *cPtr; return c.GetPrefabID().ToString(); });
#if defined(USE_IMGUI)
    // GetPrefabPath()はUSE_IMGUI限定の実装（PrefabInstanceComponent.cpp）のため、Release構成では登録しない
    prefabInstanceBinder.method("string GetPrefabPath() const", SafeCall<&PrefabInstanceComponent::GetPrefabPath>());
#endif
}

} // namespace KashipanEngine::ScriptBindingsInternal
