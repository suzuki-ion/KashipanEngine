#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Objects/Components/Collider/Box2DCollider.h"
#include "Objects/Components/Collider/BoxCollider.h"
#include "Objects/Components/Collider/Capsule2DCollider.h"
#include "Objects/Components/Collider/CapsuleCollider.h"
#include "Objects/Components/Collider/CharacterController2D.h"
#include "Objects/Components/Collider/CharacterController3D.h"
#include "Objects/Components/Collider/Circle2DCollider.h"
#include "Objects/Components/Collider/MeshCollider.h"
#include "Objects/Components/Collider/Ray2DCollider.h"
#include "Objects/Components/Collider/RayCollider.h"
#include "Objects/Components/Collider/RigidBody2D.h"
#include "Objects/Components/Collider/RigidBody3D.h"
#include "Objects/Components/Collider/SphereCollider.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief 剛体・キャラクターコントローラー・各形状のコライダーを登録する
void RegisterPhysicsComponentTypes(asIScriptEngine *engine) {
    RegisterComponentType<RigidBody2D>(engine, "RigidBody2D")
        .method("void SetVelocity(const Vector2 &in)", SafeCall<&RigidBody2D::SetVelocity>())
        .method("Vector2 GetVelocity() const", SafeCall<&RigidBody2D::GetVelocity>())
        .method("void SetAngularVelocity(float)", SafeCall<&RigidBody2D::SetAngularVelocity>())
        .method("float GetAngularVelocity() const", SafeCall<&RigidBody2D::GetAngularVelocity>())
        .method("void SetMass(float)", SafeCall<&RigidBody2D::SetMass>())
        .method("float GetMass() const", SafeCall<&RigidBody2D::GetMass>())
        .method("void SetUseGravity(bool)", SafeCall<&RigidBody2D::SetUseGravity>())
        .method("bool IsGravityEnabled() const", SafeCall<&RigidBody2D::IsGravityEnabled>())
        .method("void SetSelectedCollider(Collider@)", [](ScriptComponentHandle<RigidBody2D> &rbHandle, ScriptComponentHandle<ICollider> *colliderHandle) {
            RigidBody2D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return; }
            ICollider *collider = colliderHandle ? colliderHandle->Resolve() : nullptr;
            if (colliderHandle && !collider) { ThrowDestroyedObjectException(); return; }
            rbPtr->SetSelectedCollider(collider); })
        .method("Collider@ GetSelectedCollider() const", [](const ScriptComponentHandle<RigidBody2D> &rbHandle) -> ScriptComponentHandle<ICollider> * {
            RigidBody2D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(rbPtr->GetSelectedCollider()); })
        .method("array<Collider@>@ GetOwnerColliders() const", [](const ScriptComponentHandle<RigidBody2D> &rbHandle) -> CScriptArray * {
            RigidBody2D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<CScriptArray *>(); }
            const RigidBody2D &rb = *rbPtr; return MakeColliderArray(rb.GetOwnerColliders()); });

    RegisterComponentType<CharacterController2D>(engine, "CharacterController2D")
        .method("void Move(const Vector2 &in)", SafeCall<&CharacterController2D::Move>())
        .method("void SetSkinWidth(float)", SafeCall<&CharacterController2D::SetSkinWidth>())
        .method("float GetSkinWidth() const", SafeCall<&CharacterController2D::GetSkinWidth>())
        .method("void SetGroundedThreshold(float)", SafeCall<&CharacterController2D::SetGroundedThreshold>())
        .method("float GetGroundedThreshold() const", SafeCall<&CharacterController2D::GetGroundedThreshold>())
        .method("bool IsGrounded() const", SafeCall<&CharacterController2D::IsGrounded>())
        .method("bool IsTouchingCeiling() const", SafeCall<&CharacterController2D::IsTouchingCeiling>())
        .method("bool IsTouchingLeft() const", SafeCall<&CharacterController2D::IsTouchingLeft>())
        .method("bool IsTouchingRight() const", SafeCall<&CharacterController2D::IsTouchingRight>())
        .method("bool IsTouchingWall() const", SafeCall<&CharacterController2D::IsTouchingWall>())
        .method("bool WasLastMoveShapeSupported() const", SafeCall<&CharacterController2D::WasLastMoveShapeSupported>())
        .method("Vector2 GetGroundNormal() const", SafeCall<&CharacterController2D::GetGroundNormal>())
        .method("Vector2 GetRequestedDelta() const", SafeCall<&CharacterController2D::GetRequestedDelta>())
        .method("Vector2 GetAppliedDelta() const", SafeCall<&CharacterController2D::GetAppliedDelta>())
        .method("void AddIgnoredTag(const string &in)", SafeCall<&CharacterController2D::AddIgnoredTag>())
        .method("void RemoveIgnoredTag(const string &in)", SafeCall<&CharacterController2D::RemoveIgnoredTag>())
        .method("void ClearIgnoredTags()", SafeCall<&CharacterController2D::ClearIgnoredTags>())
        .method("bool IsTagIgnored(const string &in) const", SafeCall<&CharacterController2D::IsTagIgnored>())
        .method("void SetSelectedCollider(Collider@)", [](ScriptComponentHandle<CharacterController2D> &controllerHandle, ScriptComponentHandle<ICollider> *colliderHandle) {
            CharacterController2D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return; }
            ICollider *collider = colliderHandle ? colliderHandle->Resolve() : nullptr;
            if (colliderHandle && !collider) { ThrowDestroyedObjectException(); return; }
            controller->SetSelectedCollider(collider); })
        .method("Collider@ GetSelectedCollider() const", [](const ScriptComponentHandle<CharacterController2D> &controllerHandle) -> ScriptComponentHandle<ICollider> * {
            CharacterController2D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(controller->GetSelectedCollider()); })
        .method("array<Collider@>@ GetOwnerColliders() const", [](const ScriptComponentHandle<CharacterController2D> &controllerHandle) -> CScriptArray * {
            CharacterController2D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return SafeCallDefault<CScriptArray *>(); }
            return MakeColliderArray(controller->GetOwnerColliders()); });

    RegisterComponentType<CharacterController3D>(engine, "CharacterController3D")
        .method("void Move(const Vector3 &in)", SafeCall<&CharacterController3D::Move>())
        .method("void SetSkinWidth(float)", SafeCall<&CharacterController3D::SetSkinWidth>())
        .method("float GetSkinWidth() const", SafeCall<&CharacterController3D::GetSkinWidth>())
        .method("void SetGroundedThreshold(float)", SafeCall<&CharacterController3D::SetGroundedThreshold>())
        .method("float GetGroundedThreshold() const", SafeCall<&CharacterController3D::GetGroundedThreshold>())
        .method("bool IsGrounded() const", SafeCall<&CharacterController3D::IsGrounded>())
        .method("bool IsTouchingCeiling() const", SafeCall<&CharacterController3D::IsTouchingCeiling>())
        .method("bool IsTouchingPosX() const", SafeCall<&CharacterController3D::IsTouchingPosX>())
        .method("bool IsTouchingNegX() const", SafeCall<&CharacterController3D::IsTouchingNegX>())
        .method("bool IsTouchingPosZ() const", SafeCall<&CharacterController3D::IsTouchingPosZ>())
        .method("bool IsTouchingNegZ() const", SafeCall<&CharacterController3D::IsTouchingNegZ>())
        .method("bool IsTouchingWall() const", SafeCall<&CharacterController3D::IsTouchingWall>())
        .method("bool WasLastMoveShapeSupported() const", SafeCall<&CharacterController3D::WasLastMoveShapeSupported>())
        .method("Vector3 GetGroundNormal() const", SafeCall<&CharacterController3D::GetGroundNormal>())
        .method("Vector3 GetRequestedDelta() const", SafeCall<&CharacterController3D::GetRequestedDelta>())
        .method("Vector3 GetAppliedDelta() const", SafeCall<&CharacterController3D::GetAppliedDelta>())
        .method("Object@ GetGroundObject() const", [](const ScriptComponentHandle<CharacterController3D> &controllerHandle) -> ScriptObjectHandle * {
            CharacterController3D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptObjectHandle::Create(controller->GetGroundObject()); })
        .method("Collider@ GetGroundCollider() const", [](const ScriptComponentHandle<CharacterController3D> &controllerHandle) -> ScriptComponentHandle<ICollider> * {
            CharacterController3D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(controller->GetGroundCollider()); })
        .method("void AddIgnoredTag(const string &in)", SafeCall<&CharacterController3D::AddIgnoredTag>())
        .method("void RemoveIgnoredTag(const string &in)", SafeCall<&CharacterController3D::RemoveIgnoredTag>())
        .method("void ClearIgnoredTags()", SafeCall<&CharacterController3D::ClearIgnoredTags>())
        .method("bool IsTagIgnored(const string &in) const", SafeCall<&CharacterController3D::IsTagIgnored>())
        .method("void SetSelectedCollider(Collider@)", [](ScriptComponentHandle<CharacterController3D> &controllerHandle, ScriptComponentHandle<ICollider> *colliderHandle) {
            CharacterController3D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return; }
            ICollider *collider = colliderHandle ? colliderHandle->Resolve() : nullptr;
            if (colliderHandle && !collider) { ThrowDestroyedObjectException(); return; }
            controller->SetSelectedCollider(collider); })
        .method("Collider@ GetSelectedCollider() const", [](const ScriptComponentHandle<CharacterController3D> &controllerHandle) -> ScriptComponentHandle<ICollider> * {
            CharacterController3D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(controller->GetSelectedCollider()); })
        .method("array<Collider@>@ GetOwnerColliders() const", [](const ScriptComponentHandle<CharacterController3D> &controllerHandle) -> CScriptArray * {
            CharacterController3D *controller = controllerHandle.Resolve();
            if (!controller) { ThrowDestroyedObjectException(); return SafeCallDefault<CScriptArray *>(); }
            return MakeColliderArray(controller->GetOwnerColliders()); });

    RegisterComponentType<RigidBody3D>(engine, "RigidBody3D")
        .method("void SetBodyType(int)", [](ScriptComponentHandle<RigidBody3D> &rbHandle, int type) {
            RigidBody3D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return; }
            RigidBody3D &rb = *rbPtr; rb.SetBodyType(static_cast<reactphysics3d::BodyType>(type)); })
        .method("int GetBodyType() const", [](const ScriptComponentHandle<RigidBody3D> &rbHandle) -> int {
            RigidBody3D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const RigidBody3D &rb = *rbPtr; return static_cast<int>(rb.GetBodyType()); })
        .method("void SetMass(float)", SafeCall<&RigidBody3D::SetMass>())
        .method("float GetMass() const", SafeCall<&RigidBody3D::GetMass>())
        .method("void SetUseGravity(bool)", SafeCall<&RigidBody3D::SetUseGravity>())
        .method("bool IsGravityEnabled() const", SafeCall<&RigidBody3D::IsGravityEnabled>())
        .method("void SetInterpolate(bool)", SafeCall<&RigidBody3D::SetInterpolate>())
        .method("bool IsInterpolateEnabled() const", SafeCall<&RigidBody3D::IsInterpolateEnabled>())
        .method("void SetVelocity(const Vector3 &in)", SafeCall<&RigidBody3D::SetVelocity>())
        .method("Vector3 GetVelocity() const", SafeCall<&RigidBody3D::GetVelocity>())
        .method("void SyncFromTransform()", SafeCall<&RigidBody3D::SyncFromTransform>())
        .method("void SetSelectedCollider(Collider@)", [](ScriptComponentHandle<RigidBody3D> &rbHandle, ScriptComponentHandle<ICollider> *colliderHandle) {
            RigidBody3D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return; }
            ICollider *collider = colliderHandle ? colliderHandle->Resolve() : nullptr;
            if (colliderHandle && !collider) { ThrowDestroyedObjectException(); return; }
            rbPtr->SetSelectedCollider(collider); })
        .method("Collider@ GetSelectedCollider() const", [](const ScriptComponentHandle<RigidBody3D> &rbHandle) -> ScriptComponentHandle<ICollider> * {
            RigidBody3D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<ICollider>::Create(rbPtr->GetSelectedCollider()); })
        .method("array<Collider@>@ GetOwnerColliders() const", [](const ScriptComponentHandle<RigidBody3D> &rbHandle) -> CScriptArray * {
            RigidBody3D *rbPtr = rbHandle.Resolve();
            if (!rbPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<CScriptArray *>(); }
            const RigidBody3D &rb = *rbPtr; return MakeColliderArray(rb.GetOwnerColliders()); });

    // コライダー（形状固有パラメータ）
    RegisterColliderType<BoxCollider>(engine, "BoxCollider")
        .method("void SetSize(const Vector3 &in)", SafeCall<&BoxCollider::SetSize>())
        .method("const Vector3 &GetSize() const", SafeCall<&BoxCollider::GetSize>())
        .method("void SetCenter(const Vector3 &in)", SafeCall<&BoxCollider::SetCenter>())
        .method("const Vector3 &GetCenter() const", SafeCall<&BoxCollider::GetCenter>());

    RegisterColliderType<SphereCollider>(engine, "SphereCollider")
        .method("void SetRadius(float)", SafeCall<&SphereCollider::SetRadius>())
        .method("float GetRadius() const", SafeCall<&SphereCollider::GetRadius>())
        .method("void SetCenter(const Vector3 &in)", SafeCall<&SphereCollider::SetCenter>())
        .method("const Vector3 &GetCenter() const", SafeCall<&SphereCollider::GetCenter>());

    RegisterColliderType<CapsuleCollider>(engine, "CapsuleCollider")
        .method("void SetRadius(float)", SafeCall<&CapsuleCollider::SetRadius>())
        .method("float GetRadius() const", SafeCall<&CapsuleCollider::GetRadius>())
        .method("void SetHeight(float)", SafeCall<&CapsuleCollider::SetHeight>())
        .method("float GetHeight() const", SafeCall<&CapsuleCollider::GetHeight>())
        .method("void SetCenter(const Vector3 &in)", SafeCall<&CapsuleCollider::SetCenter>())
        .method("const Vector3 &GetCenter() const", SafeCall<&CapsuleCollider::GetCenter>());

    RegisterColliderType<MeshCollider>(engine, "MeshCollider")
        .method("void SetConvex(bool)", SafeCall<&MeshCollider::SetConvex>())
        .method("bool IsConvex() const", SafeCall<&MeshCollider::IsConvex>())
        .method("void SetMeshHandle(uint)", [](ScriptComponentHandle<MeshCollider> &cHandle, uint32_t handle) {
            MeshCollider *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshCollider &c = *cPtr; c.SetMeshHandle(handle); })
        .method("uint GetMeshHandle() const", [](const ScriptComponentHandle<MeshCollider> &cHandle) -> uint32_t {
            MeshCollider *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshCollider &c = *cPtr; return c.GetMeshHandle(); })
        .method("uint GetEffectiveMeshHandle() const", [](const ScriptComponentHandle<MeshCollider> &cHandle) -> uint32_t {
            MeshCollider *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshCollider &c = *cPtr; return c.GetEffectiveMeshHandle(); });

    RegisterColliderType<RayCollider>(engine, "RayCollider")
        .method("void SetDirection(const Vector3 &in)", SafeCall<&RayCollider::SetDirection>())
        .method("const Vector3 &GetDirection() const", SafeCall<&RayCollider::GetDirection>())
        .method("void SetMaxDistance(float)", SafeCall<&RayCollider::SetMaxDistance>())
        .method("float GetMaxDistance() const", SafeCall<&RayCollider::GetMaxDistance>())
        .method("bool CastRay(HitInfo &out)", [](const ScriptComponentHandle<RayCollider> &selfHandle, ScriptHitInfo &outHit) -> bool {
            RayCollider *self = selfHandle.Resolve();
            if (!self) { ThrowDestroyedObjectException(); return false; }
            HitInfo3D hit{};
            const bool result = self->CastRay(hit);
            outHit.normal = hit.normal;
            outHit.penetration = hit.penetration;
            outHit.selfObject = ScriptObjectHandle::Create(hit.selfObject);
            outHit.otherObject = ScriptObjectHandle::Create(hit.otherObject);
            outHit.selfCollider = ScriptComponentHandle<ICollider>::Create(hit.selfCollider);
            outHit.otherCollider = ScriptComponentHandle<ICollider>::Create(hit.otherCollider);
            return result;
        });

    RegisterColliderType<Box2DCollider>(engine, "Box2DCollider")
        .method("void SetSize(const Vector2 &in)", SafeCall<&Box2DCollider::SetSize>())
        .method("const Vector2 &GetSize() const", SafeCall<&Box2DCollider::GetSize>())
        .method("void SetCenter(const Vector2 &in)", SafeCall<&Box2DCollider::SetCenter>())
        .method("const Vector2 &GetCenter() const", SafeCall<&Box2DCollider::GetCenter>());

    RegisterColliderType<Circle2DCollider>(engine, "Circle2DCollider")
        .method("void SetRadius(float)", SafeCall<&Circle2DCollider::SetRadius>())
        .method("float GetRadius() const", SafeCall<&Circle2DCollider::GetRadius>())
        .method("void SetCenter(const Vector2 &in)", SafeCall<&Circle2DCollider::SetCenter>())
        .method("const Vector2 &GetCenter() const", SafeCall<&Circle2DCollider::GetCenter>());

    RegisterColliderType<Capsule2DCollider>(engine, "Capsule2DCollider")
        .method("void SetStart(const Vector2 &in)", SafeCall<&Capsule2DCollider::SetStart>())
        .method("const Vector2 &GetStart() const", SafeCall<&Capsule2DCollider::GetStart>())
        .method("void SetEnd(const Vector2 &in)", SafeCall<&Capsule2DCollider::SetEnd>())
        .method("const Vector2 &GetEnd() const", SafeCall<&Capsule2DCollider::GetEnd>())
        .method("void SetRadius(float)", SafeCall<&Capsule2DCollider::SetRadius>())
        .method("float GetRadius() const", SafeCall<&Capsule2DCollider::GetRadius>());

    RegisterColliderType<Ray2DCollider>(engine, "Ray2DCollider")
        .method("void SetDirection(const Vector2 &in)", SafeCall<&Ray2DCollider::SetDirection>())
        .method("const Vector2 &GetDirection() const", SafeCall<&Ray2DCollider::GetDirection>())
        .method("void SetLength(float)", SafeCall<&Ray2DCollider::SetLength>())
        .method("float GetLength() const", SafeCall<&Ray2DCollider::GetLength>());
}

} // namespace KashipanEngine::ScriptBindingsInternal
