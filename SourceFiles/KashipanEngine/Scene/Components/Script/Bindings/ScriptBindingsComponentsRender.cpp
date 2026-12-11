#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include <algorithm>

#include "Objects/Components/MeshFilter.h"
#include "Objects/Components/Render/BitmapTextRenderer.h"
#include "Objects/Components/Render/Camera2D.h"
#include "Objects/Components/Render/Camera3D.h"
#include "Objects/Components/Render/CameraController.h"
#include "Objects/Components/Render/CameraController2D.h"
#include "Objects/Components/Render/CameraRenderer.h"
#include "Objects/Components/Render/Light.h"
#include "Objects/Components/Render/LightRenderer.h"
#include "Objects/Components/Render/MeshRenderer.h"
#include "Objects/Components/Render/ShadowMapObject.h"
#include "Objects/Components/Render/SkinnedMeshRenderer.h"
#include "Objects/Components/Render/SpriteRenderer.h"
#include "Objects/Components/Render/TextRenderer.h"
#include "Objects/Components/Render/TilemapRenderer.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief Light::Type をスクリプト用の LightType 列挙型として登録する
void RegisterLightTypeEnum(asIScriptEngine *engine) {
    engine->RegisterEnum("LightType");
    engine->RegisterEnumValue("LightType", "Directional", static_cast<int>(Light::Type::Directional));
    engine->RegisterEnumValue("LightType", "Point", static_cast<int>(Light::Type::Point));
    engine->RegisterEnumValue("LightType", "Spot", static_cast<int>(Light::Type::Spot));
    engine->RegisterEnumValue("LightType", "Rect", static_cast<int>(Light::Type::Rect));
    engine->RegisterEnumValue("LightType", "Sphere", static_cast<int>(Light::Type::Sphere));
    engine->RegisterEnumValue("LightType", "Disc", static_cast<int>(Light::Type::Disc));
    engine->RegisterEnumValue("LightType", "Tube", static_cast<int>(Light::Type::Tube));
    engine->RegisterEnumValue("LightType", "Box", static_cast<int>(Light::Type::Box));
}

/// @brief TextRenderer::HorizontalAlign/VerticalAlign をスクリプト用の列挙型として登録する
void RegisterTextRendererEnums(asIScriptEngine *engine) {
    engine->RegisterEnum("TextHorizontalAlign");
    engine->RegisterEnumValue("TextHorizontalAlign", "Left", static_cast<int>(TextRenderer::HorizontalAlign::Left));
    engine->RegisterEnumValue("TextHorizontalAlign", "Center", static_cast<int>(TextRenderer::HorizontalAlign::Center));
    engine->RegisterEnumValue("TextHorizontalAlign", "Right", static_cast<int>(TextRenderer::HorizontalAlign::Right));

    engine->RegisterEnum("TextVerticalAlign");
    engine->RegisterEnumValue("TextVerticalAlign", "Top", static_cast<int>(TextRenderer::VerticalAlign::Top));
    engine->RegisterEnumValue("TextVerticalAlign", "Middle", static_cast<int>(TextRenderer::VerticalAlign::Middle));
    engine->RegisterEnumValue("TextVerticalAlign", "Bottom", static_cast<int>(TextRenderer::VerticalAlign::Bottom));
}

/// @brief SkinnedMeshRenderer::SkinQuality をスクリプト用の SkinQuality 列挙型として登録する
void RegisterSkinQualityEnum(asIScriptEngine *engine) {
    engine->RegisterEnum("SkinQuality");
    engine->RegisterEnumValue("SkinQuality", "Auto", static_cast<int>(SkinQuality::Auto));
    engine->RegisterEnumValue("SkinQuality", "Bone1", static_cast<int>(SkinQuality::Bone1));
    engine->RegisterEnumValue("SkinQuality", "Bone2", static_cast<int>(SkinQuality::Bone2));
    engine->RegisterEnumValue("SkinQuality", "Bone4", static_cast<int>(SkinQuality::Bone4));
}

/// @brief カメラ・メッシュ/スプライト/テキスト描画・ライト・シャドウマップ系のコンポーネントを登録する
void RegisterRenderComponentTypes(asIScriptEngine *engine) {
    RegisterComponentType<Camera3D>(engine, "Camera3D")
        .method("void SetFovY(float)", SafeCall<&Camera3D::SetFovY>())
        .method("float GetFovY() const", SafeCall<&Camera3D::GetFovY>())
        .method("void SetNearClip(float)", SafeCall<&Camera3D::SetNearClip>())
        .method("float GetNearClip() const", SafeCall<&Camera3D::GetNearClip>())
        .method("void SetFarClip(float)", SafeCall<&Camera3D::SetFarClip>())
        .method("float GetFarClip() const", SafeCall<&Camera3D::GetFarClip>())
        .method("void SetAspectRatio(float)", SafeCall<&Camera3D::SetAspectRatio>())
        .method("float GetAspectRatio() const", SafeCall<&Camera3D::GetAspectRatio>())
        .method("void SetOrthographic(bool)", SafeCall<&Camera3D::SetOrthographic>())
        .method("bool IsOrthographic() const", SafeCall<&Camera3D::IsOrthographic>())
        .method("void SetOrthoSize(float)", SafeCall<&Camera3D::SetOrthoSize>())
        .method("float GetOrthoSize() const", SafeCall<&Camera3D::GetOrthoSize>())
        .method("void SetEnableJitter(bool)", SafeCall<&Camera3D::SetEnableJitter>())
        .method("bool IsJitterEnabled() const", SafeCall<&Camera3D::IsJitterEnabled>())
        .method("void SetAutoSyncAspectRatio(bool)", SafeCall<&Camera3D::SetAutoSyncAspectRatio>())
        .method("bool GetAutoSyncAspectRatio() const", SafeCall<&Camera3D::GetAutoSyncAspectRatio>());

    RegisterComponentType<SpriteRenderer>(engine, "SpriteRenderer")
        .method("void SetAnchor(const Vector2 &in)", SafeCall<&SpriteRenderer::SetAnchor>())
        .method("const Vector2 &GetAnchor() const", SafeCall<&SpriteRenderer::GetAnchor>())
        .method("void SetPivot(const Vector2 &in)", SafeCall<&SpriteRenderer::SetPivot>())
        .method("const Vector2 &GetPivot() const", SafeCall<&SpriteRenderer::GetPivot>())
        .method("void SetPipelineName(const string &in)", SafeCall<&SpriteRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&SpriteRenderer::GetPipelineName>())
        .method("void SetMaterialName(const string &in)", SafeCall<&SpriteRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&SpriteRenderer::GetMaterialName>())
        .method("void SetMaterialHandle(uint)", [](ScriptComponentHandle<SpriteRenderer> &cHandle, uint32_t handle) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SpriteRenderer &c = *cPtr; c.SetMaterialHandle(handle); })
        .method("uint GetMaterialHandle() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) -> uint32_t {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SpriteRenderer &c = *cPtr; return c.GetMaterialHandle(); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) -> ScriptObjectHandle * {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const SpriteRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) -> std::string {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const SpriteRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetInstanceColor(const Vector4 &in)", SafeCall<&SpriteRenderer::SetInstanceColor>())
        .method("const Vector4 &GetInstanceColor() const", SafeCall<&SpriteRenderer::GetInstanceColor>())
        // instanceColorBlendModeは 0=Override, 1=Multiply, 2=Add, 3=Subtract
        .method("void SetInstanceColorBlendMode(int)", [](ScriptComponentHandle<SpriteRenderer> &cHandle, int mode) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SpriteRenderer &c = *cPtr;
            c.SetInstanceColorBlendMode(static_cast<SpriteRenderer::ColorBlendMode>(mode));
        })
        .method("int GetInstanceColorBlendMode() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SpriteRenderer &c = *cPtr;
            return static_cast<int>(c.GetInstanceColorBlendMode());
        })
        .method("void SetInstanceUvTranslate(const Vector2 &in)", SafeCall<&SpriteRenderer::SetInstanceUvTranslate>())
        .method("const Vector2 &GetInstanceUvTranslate() const", SafeCall<&SpriteRenderer::GetInstanceUvTranslate>())
        .method("void SetInstanceUvRotation(float)", SafeCall<&SpriteRenderer::SetInstanceUvRotation>())
        .method("float GetInstanceUvRotation() const", SafeCall<&SpriteRenderer::GetInstanceUvRotation>())
        .method("void SetInstanceUvScale(const Vector2 &in)", SafeCall<&SpriteRenderer::SetInstanceUvScale>())
        .method("const Vector2 &GetInstanceUvScale() const", SafeCall<&SpriteRenderer::GetInstanceUvScale>())
        .method("void SetInstanceUvPivot(const Vector2 &in)", SafeCall<&SpriteRenderer::SetInstanceUvPivot>())
        .method("const Vector2 &GetInstanceUvPivot() const", SafeCall<&SpriteRenderer::GetInstanceUvPivot>())
        // instanceUvCombineModeは 0=MaterialThenInstance, 1=InstanceThenMaterial, 2=InstanceOnly
        .method("void SetInstanceUvCombineMode(int)", [](ScriptComponentHandle<SpriteRenderer> &cHandle, int mode) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SpriteRenderer &c = *cPtr;
            c.SetInstanceUvCombineMode(static_cast<SpriteRenderer::UVCombineMode>(mode));
        })
        .method("int GetInstanceUvCombineMode() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SpriteRenderer &c = *cPtr;
            return static_cast<int>(c.GetInstanceUvCombineMode());
        })
        .method("void SetRenderPriority(int)", [](ScriptComponentHandle<SpriteRenderer> &cHandle, int32_t priority) {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SpriteRenderer &c = *cPtr; c.SetRenderPriority(priority); })
        .method("int GetRenderPriority() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) -> int32_t {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int32_t>(); }
            const SpriteRenderer &c = *cPtr; return c.GetRenderPriority(); })
        .method("void SetAllowInstancing(bool)", SafeCall<&SpriteRenderer::SetAllowInstancing>())
        .method("bool GetAllowInstancing() const", SafeCall<&SpriteRenderer::GetAllowInstancing>())
        .method("uint GetMeshHandle() const", [](const ScriptComponentHandle<SpriteRenderer> &cHandle) -> uint32_t {
            SpriteRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SpriteRenderer &c = *cPtr; return c.GetMeshHandle(); })
        .method("Matrix4x4 GetWorldMatrix() const", SafeCall<&SpriteRenderer::GetWorldMatrix>());

    RegisterComponentType<TilemapRenderer>(engine, "TilemapRenderer")
        .method("void SetTile(int, int, int)", SafeCall<&TilemapRenderer::SetTile>())
        .method("int GetTile(int, int) const", SafeCall<&TilemapRenderer::GetTile>())
        .method("void Resize(int, int)", SafeCall<&TilemapRenderer::Resize>())
        .method("void Clear()", SafeCall<&TilemapRenderer::Clear>())
        .method("int GetGridWidth() const", SafeCall<&TilemapRenderer::GetGridWidth>())
        .method("int GetGridHeight() const", SafeCall<&TilemapRenderer::GetGridHeight>())
        .method("void SetMaterialName(const string &in)", SafeCall<&TilemapRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&TilemapRenderer::GetMaterialName>())
        .method("void SetPipelineName(const string &in)", SafeCall<&TilemapRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&TilemapRenderer::GetPipelineName>())
        .method("void SetTileSize(const Vector2 &in)", SafeCall<&TilemapRenderer::SetTileSize>())
        .method("const Vector2 &GetTileSize() const", SafeCall<&TilemapRenderer::GetTileSize>())
        .method("void SetTilePixelSize(const Vector2 &in)", SafeCall<&TilemapRenderer::SetTilePixelSize>())
        .method("const Vector2 &GetTilePixelSize() const", SafeCall<&TilemapRenderer::GetTilePixelSize>())
        .method("int AddTileType(const Vector2 &in)", SafeCall<&TilemapRenderer::AddTileType>())
        .method("void RemoveTileType(int)", SafeCall<&TilemapRenderer::RemoveTileType>())
        .method("int GetTileTypeCount() const", SafeCall<&TilemapRenderer::GetTileTypeCount>())
        .method("void AddTileTypeConnection(int, int)", SafeCall<&TilemapRenderer::AddTileTypeConnection>())
        .method("void RemoveTileTypeConnection(int, int)", SafeCall<&TilemapRenderer::RemoveTileTypeConnection>())
        .method("int GetTileTypeConnectionCount(int) const", SafeCall<&TilemapRenderer::GetTileTypeConnectionCount>())
        .method("int GetTileTypeConnectionAt(int, int) const", SafeCall<&TilemapRenderer::GetTileTypeConnectionAt>())
        .method("void SetTileTypeOriginPx(int, const Vector2 &in)", SafeCall<&TilemapRenderer::SetTileTypeOriginPx>())
        .method("void SetTileTypeSolid(int, bool)", SafeCall<&TilemapRenderer::SetTileTypeSolid>())
        .method("bool GetTileTypeSolid(int) const", SafeCall<&TilemapRenderer::GetTileTypeSolid>())
        .method("void SetGenerateColliders(bool)", SafeCall<&TilemapRenderer::SetGenerateColliders>())
        .method("bool GetGenerateColliders() const", SafeCall<&TilemapRenderer::GetGenerateColliders>())
        // autotileModeは 0=FourDirection, 1=EightDirection
        .method("void SetAutotileMode(int)", [](ScriptComponentHandle<TilemapRenderer> &cHandle, int mode) {
            TilemapRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TilemapRenderer &c = *cPtr;
            c.SetAutotileMode(static_cast<TilemapRenderer::AutotileMode>(mode));
        })
        .method("int GetAutotileMode() const", [](const ScriptComponentHandle<TilemapRenderer> &cHandle) {
            TilemapRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const TilemapRenderer &c = *cPtr;
            return static_cast<int>(c.GetAutotileMode());
        });

    RegisterComponentType<MeshFilter>(engine, "MeshFilter")
        .method("void SetMeshHandle(uint)", [](ScriptComponentHandle<MeshFilter> &cHandle, uint32_t handle) {
            MeshFilter *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshFilter &c = *cPtr; c.SetMeshHandle(handle); })
        .method("uint GetMeshHandle() const", [](const ScriptComponentHandle<MeshFilter> &cHandle) -> uint32_t {
            MeshFilter *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshFilter &c = *cPtr; return c.GetMeshHandle(); })
        .method("bool HasMesh() const", SafeCall<&MeshFilter::HasMesh>());

    RegisterComponentType<TextRenderer>(engine, "TextRenderer")
        .method("void SetText(const string &in)", SafeCall<&TextRenderer::SetText>())
        .method("const string &GetText() const", SafeCall<&TextRenderer::GetText>())
        .method("void SetFontName(const string &in)", SafeCall<&TextRenderer::SetFontName>())
        .method("const string &GetFontName() const", SafeCall<&TextRenderer::GetFontName>())
        .method("void SetFontSize(float)", SafeCall<&TextRenderer::SetFontSize>())
        .method("float GetFontSize() const", SafeCall<&TextRenderer::GetFontSize>())
        .method("void SetColor(const Vector4 &in)", SafeCall<&TextRenderer::SetColor>())
        .method("const Vector4 &GetColor() const", SafeCall<&TextRenderer::GetColor>())
        .method("void SetInstanceColor(const Vector4 &in)", SafeCall<&TextRenderer::SetInstanceColor>())
        .method("const Vector4 &GetInstanceColor() const", SafeCall<&TextRenderer::GetInstanceColor>())
        .method("void SetInstanceColorBlendMode(int)", [](ScriptComponentHandle<TextRenderer> &cHandle, int mode) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetInstanceColorBlendMode(static_cast<TextRenderer::ColorBlendMode>(mode));
        })
        .method("int GetInstanceColorBlendMode() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const TextRenderer &c = *cPtr;
            return static_cast<int>(c.GetInstanceColorBlendMode());
        })
        .method("void SetMaterialName(const string &in)", SafeCall<&TextRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&TextRenderer::GetMaterialName>())
        .method("void SetOutlineWidth(float)", SafeCall<&TextRenderer::SetOutlineWidth>())
        .method("float GetOutlineWidth() const", SafeCall<&TextRenderer::GetOutlineWidth>())
        .method("void SetOutlineColor(const Vector4 &in)", SafeCall<&TextRenderer::SetOutlineColor>())
        .method("const Vector4 &GetOutlineColor() const", SafeCall<&TextRenderer::GetOutlineColor>())
        .method("void SetHorizontalAlign(TextHorizontalAlign)", [](ScriptComponentHandle<TextRenderer> &cHandle, int align) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetHorizontalAlign(static_cast<TextRenderer::HorizontalAlign>(align));
        })
        .method("TextHorizontalAlign GetHorizontalAlign() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> int {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const TextRenderer &c = *cPtr;
            return static_cast<int>(c.GetHorizontalAlign());
        })
        .method("void SetVerticalAlign(TextVerticalAlign)", [](ScriptComponentHandle<TextRenderer> &cHandle, int align) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetVerticalAlign(static_cast<TextRenderer::VerticalAlign>(align));
        })
        .method("TextVerticalAlign GetVerticalAlign() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> int {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const TextRenderer &c = *cPtr;
            return static_cast<int>(c.GetVerticalAlign());
        })
        .method("void SetDefaultCharacterAnchor(const Vector2 &in)", SafeCall<&TextRenderer::SetDefaultCharacterAnchor>())
        .method("const Vector2 &GetDefaultCharacterAnchor() const", SafeCall<&TextRenderer::GetDefaultCharacterAnchor>())
        .method("void SetDefaultCharacterPivot(const Vector2 &in)", SafeCall<&TextRenderer::SetDefaultCharacterPivot>())
        .method("const Vector2 &GetDefaultCharacterPivot() const", SafeCall<&TextRenderer::GetDefaultCharacterPivot>())
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<TextRenderer> &cHandle, ScriptObjectHandle *obj) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> ScriptObjectHandle * {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const TextRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> std::string {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const TextRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetMaterialHandle(uint)", [](ScriptComponentHandle<TextRenderer> &cHandle, uint32_t handle) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr; c.SetMaterialHandle(handle); })
        .method("uint GetMaterialHandle() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> uint32_t {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const TextRenderer &c = *cPtr; return c.GetMaterialHandle(); })
        .method("void SetUseLocalizationKey(bool)", SafeCall<&TextRenderer::SetUseLocalizationKey>())
        .method("bool GetUseLocalizationKey() const", SafeCall<&TextRenderer::GetUseLocalizationKey>())
        .method("void SetLocalizationKey(const string &in)", SafeCall<&TextRenderer::SetLocalizationKey>())
        .method("const string &GetLocalizationKey() const", SafeCall<&TextRenderer::GetLocalizationKey>())
        .method("void SetRenderPriority(int)", [](ScriptComponentHandle<TextRenderer> &cHandle, int32_t priority) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr; c.SetRenderPriority(priority); })
        .method("int GetRenderPriority() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> int32_t {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int32_t>(); }
            const TextRenderer &c = *cPtr; return c.GetRenderPriority(); })
        .method("void SetAllowInstancing(bool)", SafeCall<&TextRenderer::SetAllowInstancing>())
        .method("bool GetAllowInstancing() const", SafeCall<&TextRenderer::GetAllowInstancing>())
        .method("void SetPipelineName(const string &in)", SafeCall<&TextRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&TextRenderer::GetPipelineName>())
        .method("uint64 GetCharacterCount() const", [](const ScriptComponentHandle<TextRenderer> &cHandle) -> uint64_t {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint64_t>(); }
            const TextRenderer &c = *cPtr; return static_cast<uint64_t>(c.GetCharacterCount()); })
        .method("void SetCharacterOffset(uint64, const Vector2 &in)", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index, const Vector2 &offset) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetCharacterOffset(static_cast<size_t>(index), offset);
        })
        .method("Vector2 GetCharacterOffset(uint64) const", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index) -> Vector2 {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const TextRenderer &c = *cPtr;
            return c.GetCharacterOffset(static_cast<size_t>(index));
        })
        .method("void SetCharacterRotation(uint64, float)", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index, float rotation) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetCharacterRotation(static_cast<size_t>(index), rotation);
        })
        .method("float GetCharacterRotation(uint64) const", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index) -> float {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const TextRenderer &c = *cPtr;
            return c.GetCharacterRotation(static_cast<size_t>(index));
        })
        .method("void SetCharacterScale(uint64, const Vector2 &in)", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index, const Vector2 &scale) {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            TextRenderer &c = *cPtr;
            c.SetCharacterScale(static_cast<size_t>(index), scale);
        })
        .method("Vector2 GetCharacterScale(uint64) const", [](ScriptComponentHandle<TextRenderer> &cHandle, uint64_t index) -> Vector2 {
            TextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const TextRenderer &c = *cPtr;
            return c.GetCharacterScale(static_cast<size_t>(index));
        });

    RegisterComponentType<BitmapTextRenderer>(engine, "BitmapTextRenderer")
        .method("void SetText(const string &in)", SafeCall<&BitmapTextRenderer::SetText>())
        .method("const string &GetText() const", SafeCall<&BitmapTextRenderer::GetText>())
        .method("void SetFontName(const string &in)", SafeCall<&BitmapTextRenderer::SetFontName>())
        .method("const string &GetFontName() const", SafeCall<&BitmapTextRenderer::GetFontName>())
        .method("void SetFontSize(float)", SafeCall<&BitmapTextRenderer::SetFontSize>())
        .method("float GetFontSize() const", SafeCall<&BitmapTextRenderer::GetFontSize>())
        .method("void SetInstanceColor(const Vector4 &in)", SafeCall<&BitmapTextRenderer::SetInstanceColor>())
        .method("const Vector4 &GetInstanceColor() const", SafeCall<&BitmapTextRenderer::GetInstanceColor>())
        .method("void SetInstanceColorBlendMode(int)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, int mode) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetInstanceColorBlendMode(static_cast<BitmapTextRenderer::ColorBlendMode>(mode));
        })
        .method("int GetInstanceColorBlendMode() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const BitmapTextRenderer &c = *cPtr;
            return static_cast<int>(c.GetInstanceColorBlendMode());
        })
        .method("void SetMaterialName(const string &in)", SafeCall<&BitmapTextRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&BitmapTextRenderer::GetMaterialName>())
        .method("void SetHorizontalAlign(TextHorizontalAlign)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, int align) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetHorizontalAlign(static_cast<BitmapTextRenderer::HorizontalAlign>(align));
        })
        .method("TextHorizontalAlign GetHorizontalAlign() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> int {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const BitmapTextRenderer &c = *cPtr;
            return static_cast<int>(c.GetHorizontalAlign());
        })
        .method("void SetVerticalAlign(TextVerticalAlign)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, int align) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetVerticalAlign(static_cast<BitmapTextRenderer::VerticalAlign>(align));
        })
        .method("TextVerticalAlign GetVerticalAlign() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> int {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const BitmapTextRenderer &c = *cPtr;
            return static_cast<int>(c.GetVerticalAlign());
        })
        .method("void SetPointSampling(bool)", SafeCall<&BitmapTextRenderer::SetPointSampling>())
        .method("bool GetPointSampling() const", SafeCall<&BitmapTextRenderer::GetPointSampling>())
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, ScriptObjectHandle *obj) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> ScriptObjectHandle * {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const BitmapTextRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> std::string {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const BitmapTextRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetMaterialHandle(uint)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint32_t handle) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr; c.SetMaterialHandle(handle); })
        .method("uint GetMaterialHandle() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> uint32_t {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const BitmapTextRenderer &c = *cPtr; return c.GetMaterialHandle(); })
        .method("void SetRenderPriority(int)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, int32_t priority) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr; c.SetRenderPriority(priority); })
        .method("int GetRenderPriority() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> int32_t {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int32_t>(); }
            const BitmapTextRenderer &c = *cPtr; return c.GetRenderPriority(); })
        .method("void SetAllowInstancing(bool)", SafeCall<&BitmapTextRenderer::SetAllowInstancing>())
        .method("bool GetAllowInstancing() const", SafeCall<&BitmapTextRenderer::GetAllowInstancing>())
        .method("void SetPixelSnapping(bool)", SafeCall<&BitmapTextRenderer::SetPixelSnapping>())
        .method("bool GetPixelSnapping() const", SafeCall<&BitmapTextRenderer::GetPixelSnapping>())
        .method("void SetPixelSnapOutsetPixels(float)", SafeCall<&BitmapTextRenderer::SetPixelSnapOutsetPixels>())
        .method("float GetPixelSnapOutsetPixels() const", SafeCall<&BitmapTextRenderer::GetPixelSnapOutsetPixels>())
        .method("void SetPipelineName(const string &in)", SafeCall<&BitmapTextRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&BitmapTextRenderer::GetPipelineName>())
        .method("uint64 GetCharacterCount() const", [](const ScriptComponentHandle<BitmapTextRenderer> &cHandle) -> uint64_t {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint64_t>(); }
            const BitmapTextRenderer &c = *cPtr; return static_cast<uint64_t>(c.GetCharacterCount()); })
        .method("void SetCharacterOffset(uint64, const Vector2 &in)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index, const Vector2 &offset) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetCharacterOffset(static_cast<size_t>(index), offset);
        })
        .method("Vector2 GetCharacterOffset(uint64) const", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index) -> Vector2 {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const BitmapTextRenderer &c = *cPtr;
            return c.GetCharacterOffset(static_cast<size_t>(index));
        })
        .method("void SetCharacterRotation(uint64, float)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index, float rotation) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetCharacterRotation(static_cast<size_t>(index), rotation);
        })
        .method("float GetCharacterRotation(uint64) const", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index) -> float {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const BitmapTextRenderer &c = *cPtr;
            return c.GetCharacterRotation(static_cast<size_t>(index));
        })
        .method("void SetCharacterScale(uint64, const Vector2 &in)", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index, const Vector2 &scale) {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            BitmapTextRenderer &c = *cPtr;
            c.SetCharacterScale(static_cast<size_t>(index), scale);
        })
        .method("Vector2 GetCharacterScale(uint64) const", [](ScriptComponentHandle<BitmapTextRenderer> &cHandle, uint64_t index) -> Vector2 {
            BitmapTextRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const BitmapTextRenderer &c = *cPtr;
            return c.GetCharacterScale(static_cast<size_t>(index));
        });

    RegisterComponentType<MeshRenderer>(engine, "MeshRenderer")
        .method("bool SetWorldBillboardPairs(const array<Vector3> &in, const array<float> &in, const Quaternion &in, float, float, const Vector4 &in, const Vector4 &in)",
            [](ScriptComponentHandle<MeshRenderer> &h,CScriptArray *positions,CScriptArray *alpha,const Quaternion &q,float outerSize,float innerSize,const Vector4 &outer,const Vector4 &inner){
                auto *r=h.Resolve();if(!r){ThrowDestroyedObjectException();return false;}if(!positions||!alpha)return false;
                // scriptarrayは値オブジェクトを間接的に格納する。GetBuffer()は
                // Vector3の連続配列ではない。At()で各所有オブジェクトを取得する。
                std::vector<Vector3> values;values.reserve(positions->GetSize());
                for(asUINT i=0;i<positions->GetSize();++i)values.push_back(*static_cast<const Vector3*>(positions->At(i)));
                return r->SetWorldBillboardPairs(values,{static_cast<const float*>(alpha->GetBuffer()),alpha->GetSize()},q,outerSize,innerSize,outer,inner);
            })
        .method("bool SetWorldMeshInstances(const array<Vector3> &in, const array<Quaternion> &in, const array<Vector3> &in, const array<Vector4> &in)",
            [](ScriptComponentHandle<MeshRenderer> &h,CScriptArray *positions,CScriptArray *rotations,CScriptArray *scales,CScriptArray *colors){
                auto *r=h.Resolve();if(!r){ThrowDestroyedObjectException();return false;}
                if(!positions||!rotations||!scales||!colors)return false;
                const asUINT count=positions->GetSize();
                if(rotations->GetSize()!=count||scales->GetSize()!=count||colors->GetSize()!=count)return false;
                std::vector<Vector3> p,s;std::vector<Quaternion> q;std::vector<Vector4> c;
                p.reserve(count);s.reserve(count);q.reserve(count);c.reserve(count);
                for(asUINT i=0;i<count;++i){
                    p.push_back(*static_cast<const Vector3*>(positions->At(i)));
                    q.push_back(*static_cast<const Quaternion*>(rotations->At(i)));
                    s.push_back(*static_cast<const Vector3*>(scales->At(i)));
                    c.push_back(*static_cast<const Vector4*>(colors->At(i)));
                }
                return r->SetWorldMeshInstances(p,q,s,c);
            })
        .method("uint GetWorldInstanceCount() const",SafeCall<&MeshRenderer::GetWorldInstanceCount>())
        .method("Vector3 GetWorldInstancePosition(uint) const",SafeCall<&MeshRenderer::GetWorldInstancePosition>())
        .method("Vector4 GetWorldInstanceColor(uint) const",SafeCall<&MeshRenderer::GetWorldInstanceColor>())
        .method("void ClearWorldInstances()",SafeCall<&MeshRenderer::ClearWorldInstances>())
        .method("void SetPipelineName(const string &in)", SafeCall<&MeshRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&MeshRenderer::GetPipelineName>())
        .method("void SetMaterialName(const string &in)", SafeCall<&MeshRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&MeshRenderer::GetMaterialName>())
        .method("void SetMaterialHandle(uint)", [](ScriptComponentHandle<MeshRenderer> &cHandle, uint32_t handle) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetMaterialHandle(handle); })
        .method("uint GetMaterialHandle() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> uint32_t {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshRenderer &c = *cPtr; return c.GetMaterialHandle(); })
        .method("uint GetMaterialSlotCount() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> uint32_t {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshRenderer &c = *cPtr; return static_cast<uint32_t>(c.GetMaterialSlotCount()); })
        .method("void SetMaterialSlotCount(uint)", [](ScriptComponentHandle<MeshRenderer> &cHandle, uint32_t count) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetMaterialSlotCount(count); })
        .method("void SetMaterialNameAt(uint, const string &in)", [](ScriptComponentHandle<MeshRenderer> &cHandle, uint32_t slot, const std::string &name) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetMaterialNameAt(slot, name); })
        .method("const string &GetMaterialNameAt(uint) const", [](ScriptComponentHandle<MeshRenderer> &cHandle, uint32_t slot) -> const std::string & {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<const std::string &>(); }
            const MeshRenderer &c = *cPtr; return c.GetMaterialNameAt(slot); })
        .method("uint GetMaterialHandleAt(uint) const", [](ScriptComponentHandle<MeshRenderer> &cHandle, uint32_t slot) -> uint32_t {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshRenderer &c = *cPtr; return c.GetMaterialHandleAt(slot); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> ScriptObjectHandle * {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const MeshRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<MeshRenderer> &cHandle, ScriptObjectHandle *obj) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> std::string {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const MeshRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetInstanceColor(const Vector4 &in)", SafeCall<&MeshRenderer::SetInstanceColor>())
        .method("const Vector4 &GetInstanceColor() const", SafeCall<&MeshRenderer::GetInstanceColor>())
        // instanceColorBlendModeは 0=Override, 1=Multiply, 2=Add, 3=Subtract
        .method("void SetInstanceColorBlendMode(int)", [](ScriptComponentHandle<MeshRenderer> &cHandle, int mode) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetInstanceColorBlendMode(static_cast<MeshRenderer::ColorBlendMode>(mode)); })
        .method("int GetInstanceColorBlendMode() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const MeshRenderer &c = *cPtr; return static_cast<int>(c.GetInstanceColorBlendMode()); })
        .method("void SetInstanceUvTranslate(const Vector2 &in)", SafeCall<&MeshRenderer::SetInstanceUvTranslate>())
        .method("const Vector2 &GetInstanceUvTranslate() const", SafeCall<&MeshRenderer::GetInstanceUvTranslate>())
        .method("void SetInstanceUvRotation(float)", SafeCall<&MeshRenderer::SetInstanceUvRotation>())
        .method("float GetInstanceUvRotation() const", SafeCall<&MeshRenderer::GetInstanceUvRotation>())
        .method("void SetInstanceUvScale(const Vector2 &in)", SafeCall<&MeshRenderer::SetInstanceUvScale>())
        .method("const Vector2 &GetInstanceUvScale() const", SafeCall<&MeshRenderer::GetInstanceUvScale>())
        .method("void SetInstanceUvPivot(const Vector2 &in)", SafeCall<&MeshRenderer::SetInstanceUvPivot>())
        .method("const Vector2 &GetInstanceUvPivot() const", SafeCall<&MeshRenderer::GetInstanceUvPivot>())
        // instanceUvCombineModeは 0=MaterialThenInstance, 1=InstanceThenMaterial, 2=InstanceOnly
        .method("void SetInstanceUvCombineMode(int)", [](ScriptComponentHandle<MeshRenderer> &cHandle, int mode) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetInstanceUvCombineMode(static_cast<MeshRenderer::UVCombineMode>(mode)); })
        .method("int GetInstanceUvCombineMode() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const MeshRenderer &c = *cPtr; return static_cast<int>(c.GetInstanceUvCombineMode()); })
        .method("void SetRenderPriority(int)", [](ScriptComponentHandle<MeshRenderer> &cHandle, int32_t priority) {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshRenderer &c = *cPtr; c.SetRenderPriority(priority); })
        .method("int GetRenderPriority() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> int32_t {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int32_t>(); }
            const MeshRenderer &c = *cPtr; return c.GetRenderPriority(); })
        .method("void SetAllowInstancing(bool)", SafeCall<&MeshRenderer::SetAllowInstancing>())
        .method("bool GetAllowInstancing() const", SafeCall<&MeshRenderer::GetAllowInstancing>())
        .method("void SetCastShadows(bool)", SafeCall<&MeshRenderer::SetCastShadows>())
        .method("bool GetCastShadows() const", SafeCall<&MeshRenderer::GetCastShadows>())
        .method("uint GetMeshHandle() const", [](const ScriptComponentHandle<MeshRenderer> &cHandle) -> uint32_t {
            MeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const MeshRenderer &c = *cPtr; return c.GetMeshHandle(); })
        .method("Matrix4x4 GetWorldMatrix() const", SafeCall<&MeshRenderer::GetWorldMatrix>());

    RegisterComponentType<SkinnedMeshRenderer>(engine, "SkinnedMeshRenderer")
        .method("void SetPipelineName(const string &in)", SafeCall<&SkinnedMeshRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&SkinnedMeshRenderer::GetPipelineName>())
        .method("void SetMaterialName(const string &in)", SafeCall<&SkinnedMeshRenderer::SetMaterialName>())
        .method("const string &GetMaterialName() const", SafeCall<&SkinnedMeshRenderer::GetMaterialName>())
        .method("void SetMaterialHandle(uint)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t handle) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetMaterialHandle(handle); })
        .method("uint GetMaterialHandle() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> uint32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetMaterialHandle(); })
        .method("uint GetMaterialSlotCount() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> uint32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return static_cast<uint32_t>(c.GetMaterialSlotCount()); })
        .method("void SetMaterialSlotCount(uint)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t count) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetMaterialSlotCount(count); })
        .method("void SetMaterialNameAt(uint, const string &in)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t slot, const std::string &name) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetMaterialNameAt(slot, name); })
        .method("const string &GetMaterialNameAt(uint) const", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t slot) -> const std::string & {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<const std::string &>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetMaterialNameAt(slot); })
        .method("uint GetMaterialHandleAt(uint) const", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t slot) -> uint32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetMaterialHandleAt(slot); })
        .method("void SetBlendShapeWeight(const string &in, float)", SafeCall<&SkinnedMeshRenderer::SetBlendShapeWeight>())
        .method("float GetBlendShapeWeight(const string &in) const", SafeCall<&SkinnedMeshRenderer::GetBlendShapeWeight>())
        .method("uint GetBlendShapeCount() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> uint32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return static_cast<uint32_t>(c.GetBlendShapes().size()); })
        .method("string GetBlendShapeNameAt(uint) const", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t index) -> std::string {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const SkinnedMeshRenderer &c = *cPtr;
            const auto &shapes = c.GetBlendShapes();
            return index < shapes.size() ? shapes[index].name : std::string();
        })
        .method("float GetBlendShapeWeightAt(uint) const", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, uint32_t index) -> float {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const SkinnedMeshRenderer &c = *cPtr;
            const auto &shapes = c.GetBlendShapes();
            return index < shapes.size() ? shapes[index].weight : 0.0f;
        })
        .method("void SetInstanceColor(const Vector4 &in)", SafeCall<&SkinnedMeshRenderer::SetInstanceColor>())
        .method("const Vector4 &GetInstanceColor() const", SafeCall<&SkinnedMeshRenderer::GetInstanceColor>())
        // instanceColorBlendModeは 0=Override, 1=Multiply, 2=Add, 3=Subtract
        .method("void SetInstanceColorBlendMode(int)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, int mode) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetInstanceColorBlendMode(static_cast<SkinnedMeshRenderer::ColorBlendMode>(mode)); })
        .method("int GetInstanceColorBlendMode() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SkinnedMeshRenderer &c = *cPtr; return static_cast<int>(c.GetInstanceColorBlendMode()); })
        .method("void SetInstanceUvTranslate(const Vector2 &in)", SafeCall<&SkinnedMeshRenderer::SetInstanceUvTranslate>())
        .method("const Vector2 &GetInstanceUvTranslate() const", SafeCall<&SkinnedMeshRenderer::GetInstanceUvTranslate>())
        .method("void SetInstanceUvRotation(float)", SafeCall<&SkinnedMeshRenderer::SetInstanceUvRotation>())
        .method("float GetInstanceUvRotation() const", SafeCall<&SkinnedMeshRenderer::GetInstanceUvRotation>())
        .method("void SetInstanceUvScale(const Vector2 &in)", SafeCall<&SkinnedMeshRenderer::SetInstanceUvScale>())
        .method("const Vector2 &GetInstanceUvScale() const", SafeCall<&SkinnedMeshRenderer::GetInstanceUvScale>())
        .method("void SetInstanceUvPivot(const Vector2 &in)", SafeCall<&SkinnedMeshRenderer::SetInstanceUvPivot>())
        .method("const Vector2 &GetInstanceUvPivot() const", SafeCall<&SkinnedMeshRenderer::GetInstanceUvPivot>())
        // instanceUvCombineModeは 0=MaterialThenInstance, 1=InstanceThenMaterial, 2=InstanceOnly
        .method("void SetInstanceUvCombineMode(int)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, int mode) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetInstanceUvCombineMode(static_cast<SkinnedMeshRenderer::UVCombineMode>(mode)); })
        .method("int GetInstanceUvCombineMode() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SkinnedMeshRenderer &c = *cPtr; return static_cast<int>(c.GetInstanceUvCombineMode()); })
        .method("void SetRenderPriority(int)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, int32_t priority) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetRenderPriority(priority); })
        .method("int GetRenderPriority() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> int32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetRenderPriority(); })
        .method("void SetAllowInstancing(bool)", SafeCall<&SkinnedMeshRenderer::SetAllowInstancing>())
        .method("bool GetAllowInstancing() const", SafeCall<&SkinnedMeshRenderer::GetAllowInstancing>())
        .method("void SetCastShadows(bool)", SafeCall<&SkinnedMeshRenderer::SetCastShadows>())
        .method("bool GetCastShadows() const", SafeCall<&SkinnedMeshRenderer::GetCastShadows>())
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> ScriptObjectHandle * {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const SkinnedMeshRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, ScriptObjectHandle *obj) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> std::string {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetQuality(SkinQuality)", [](ScriptComponentHandle<SkinnedMeshRenderer> &cHandle, int quality) {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            SkinnedMeshRenderer &c = *cPtr; c.SetQuality(static_cast<SkinQuality>(quality)); })
        .method("SkinQuality GetQuality() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> int {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const SkinnedMeshRenderer &c = *cPtr; return static_cast<int>(c.GetQuality()); })
        .method("Animator@ GetAnimator() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> ScriptComponentHandle<Animator> * {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<Animator>::Create(cPtr->GetAnimator());
        })
        .method("void ResetAnimationToBindPose()", SafeCall<&SkinnedMeshRenderer::ResetAnimationToBindPose>())
        .method("uint GetMeshHandle() const", [](const ScriptComponentHandle<SkinnedMeshRenderer> &cHandle) -> uint32_t {
            SkinnedMeshRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const SkinnedMeshRenderer &c = *cPtr; return c.GetMeshHandle(); })
        .method("Matrix4x4 GetWorldMatrix() const", SafeCall<&SkinnedMeshRenderer::GetWorldMatrix>());

    RegisterComponentType<Camera2D>(engine, "Camera2D")
        .method("void SetSize(float, float)", SafeCall<&Camera2D::SetSize>())
        .method("void SetNearClip(float)", SafeCall<&Camera2D::SetNearClip>())
        .method("void SetFarClip(float)", SafeCall<&Camera2D::SetFarClip>())
        .method("float GetWidth() const", SafeCall<&Camera2D::GetWidth>())
        .method("float GetHeight() const", SafeCall<&Camera2D::GetHeight>())
        .method("float GetNearClip() const", SafeCall<&Camera2D::GetNearClip>())
        .method("float GetFarClip() const", SafeCall<&Camera2D::GetFarClip>())
        .method("void SetAutoSyncSize(bool)", SafeCall<&Camera2D::SetAutoSyncSize>())
        .method("bool GetAutoSyncSize() const", SafeCall<&Camera2D::GetAutoSyncSize>());

    RegisterComponentType<CameraRenderer>(engine, "CameraRenderer")
        .method("void SetPipelineName(const string &in)", SafeCall<&CameraRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&CameraRenderer::GetPipelineName>())
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<CameraRenderer> &cHandle, ScriptObjectHandle *obj) {
            CameraRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<CameraRenderer> &cHandle) -> ScriptObjectHandle * {
            CameraRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const CameraRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<CameraRenderer> &cHandle) -> std::string {
            CameraRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const CameraRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("void SetBindVariableNames(array<string>@)", [](ScriptComponentHandle<CameraRenderer> &cHandle, CScriptArray *names) {
            CameraRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraRenderer &c = *cPtr; c.SetBindVariableNames(StringArrayToVector(names)); })
        .method("array<string>@ GetBindVariableNames() const", [](const ScriptComponentHandle<CameraRenderer> &cHandle) -> CScriptArray * {
            CameraRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<CScriptArray *>(); }
            const CameraRenderer &c = *cPtr; return MakeStringArray(c.GetBindVariableNames()); })
        .method("Vector3 GetWorldPosition() const", SafeCall<&CameraRenderer::GetWorldPosition>())
        .method("const Matrix4x4 &GetViewProjectionMatrix() const", SafeCall<&CameraRenderer::GetViewProjectionMatrix>())
        .method("float GetNearClip() const", SafeCall<&CameraRenderer::GetNearClip>())
        .method("float GetFarClip() const", SafeCall<&CameraRenderer::GetFarClip>());

    RegisterComponentType<CameraController>(engine, "CameraController")
        .method("bool IsControllable() const", SafeCall<&CameraController::IsControllable>())
        .method("void AddFollowTarget(Object@)", [](ScriptComponentHandle<CameraController> &cHandle, ScriptObjectHandle *obj) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            EmptyObject *resolved = ResolveObjectArg(obj);
            if (resolved) c.AddFollowTarget(resolved->GetObjectID());
        })
        .method("void RemoveFollowTarget(uint)", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr; c.RemoveFollowTarget(index); })
        .method("uint GetFollowTargetCount() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> uint32_t {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const CameraController &c = *cPtr;
            return static_cast<uint32_t>(c.GetFollowTargets().size());
        })
        .method("Object@ GetFollowTargetObject(uint) const", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index) -> ScriptObjectHandle * {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const CameraController &c = *cPtr;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size() || !ScriptExecutionScope::GetCurrentSceneContext()) return nullptr;
            return ScriptObjectHandle::Create(ScriptExecutionScope::GetCurrentSceneContext()->GetSceneObject(targets[index].objectID));
        })
        .method("void SetFollowPositionEnable(uint, bool, bool, bool)", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index, bool x, bool y, bool z) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            targets[index].followPositionX = x;
            targets[index].followPositionY = y;
            targets[index].followPositionZ = z;
        })
        .method("void GetFollowPositionEnable(uint, bool &out, bool &out, bool &out) const", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index, bool &x, bool &y, bool &z) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            const CameraController &c = *cPtr;
            x = y = z = false;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            x = targets[index].followPositionX;
            y = targets[index].followPositionY;
            z = targets[index].followPositionZ;
        })
        .method("void SetFollowRotationEnable(uint, bool, bool, bool)", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index, bool x, bool y, bool z) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            targets[index].followRotationX = x;
            targets[index].followRotationY = y;
            targets[index].followRotationZ = z;
        })
        .method("void GetFollowRotationEnable(uint, bool &out, bool &out, bool &out) const", [](ScriptComponentHandle<CameraController> &cHandle, uint32_t index, bool &x, bool &y, bool &z) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            const CameraController &c = *cPtr;
            x = y = z = false;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            x = targets[index].followRotationX;
            y = targets[index].followRotationY;
            z = targets[index].followRotationZ;
        })
        .method("void SetPositionOffset(const Vector3 &in)", SafeCall<&CameraController::SetPositionOffset>())
        .method("const Vector3 &GetPositionOffset() const", SafeCall<&CameraController::GetPositionOffset>())
        .method("void SetRotationOffset(const Vector3 &in)", SafeCall<&CameraController::SetRotationOffset>())
        .method("const Vector3 &GetRotationOffset() const", SafeCall<&CameraController::GetRotationOffset>())
        .method("void SetTargetFovY(float)", SafeCall<&CameraController::SetTargetFovY>())
        .method("float GetTargetFovY() const", SafeCall<&CameraController::GetTargetFovY>())
        .method("void SetMoveStrength(float)", [](ScriptComponentHandle<CameraController> &cHandle, float v) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            c.GetMoveStrength().usePerAxis = false;
            c.GetMoveStrength().all = v;
        })
        .method("float GetMoveStrength() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> float {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const CameraController &c = *cPtr; return c.GetMoveStrength().all; })
        .method("void SetMoveStrengthPerAxis(const Vector3 &in)", [](ScriptComponentHandle<CameraController> &cHandle, const Vector3 &v) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            c.GetMoveStrength().usePerAxis = true;
            c.GetMoveStrength().perAxis = v;
        })
        .method("Vector3 GetMoveStrengthPerAxis() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> Vector3 {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector3>(); }
            const CameraController &c = *cPtr; return c.GetMoveStrength().perAxis; })
        .method("void SetMoveStrengthUsePerAxis(bool)", [](ScriptComponentHandle<CameraController> &cHandle, bool usePerAxis) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr; c.GetMoveStrength().usePerAxis = usePerAxis; })
        .method("bool GetMoveStrengthUsePerAxis() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> bool {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const CameraController &c = *cPtr; return c.GetMoveStrength().usePerAxis; })
        .method("void SetRotateStrength(float)", [](ScriptComponentHandle<CameraController> &cHandle, float v) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            c.GetRotateStrength().usePerAxis = false;
            c.GetRotateStrength().all = v;
        })
        .method("float GetRotateStrength() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> float {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const CameraController &c = *cPtr; return c.GetRotateStrength().all; })
        .method("void SetRotateStrengthPerAxis(const Vector3 &in)", [](ScriptComponentHandle<CameraController> &cHandle, const Vector3 &v) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr;
            c.GetRotateStrength().usePerAxis = true;
            c.GetRotateStrength().perAxis = v;
        })
        .method("Vector3 GetRotateStrengthPerAxis() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> Vector3 {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector3>(); }
            const CameraController &c = *cPtr; return c.GetRotateStrength().perAxis; })
        .method("void SetRotateStrengthUsePerAxis(bool)", [](ScriptComponentHandle<CameraController> &cHandle, bool usePerAxis) {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController &c = *cPtr; c.GetRotateStrength().usePerAxis = usePerAxis; })
        .method("bool GetRotateStrengthUsePerAxis() const", [](const ScriptComponentHandle<CameraController> &cHandle) -> bool {
            CameraController *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const CameraController &c = *cPtr; return c.GetRotateStrength().usePerAxis; })
        .method("void SetFovLerpFactor(float)", SafeCall<&CameraController::SetFovLerpFactor>())
        .method("float GetFovLerpFactor() const", SafeCall<&CameraController::GetFovLerpFactor>());

    RegisterComponentType<CameraController2D>(engine, "CameraController2D")
        .method("bool IsControllable() const", SafeCall<&CameraController2D::IsControllable>())
        .method("void AddFollowTarget(Object@)", [](ScriptComponentHandle<CameraController2D> &cHandle, ScriptObjectHandle *obj) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr;
            EmptyObject *resolved = ResolveObjectArg(obj);
            if (resolved) c.AddFollowTarget(resolved->GetObjectID());
        })
        .method("void RemoveFollowTarget(uint)", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr; c.RemoveFollowTarget(index); })
        .method("uint GetFollowTargetCount() const", [](const ScriptComponentHandle<CameraController2D> &cHandle) -> uint32_t {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<uint32_t>(); }
            const CameraController2D &c = *cPtr;
            return static_cast<uint32_t>(c.GetFollowTargets().size());
        })
        .method("Object@ GetFollowTargetObject(uint) const", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index) -> ScriptObjectHandle * {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const CameraController2D &c = *cPtr;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size() || !ScriptExecutionScope::GetCurrentSceneContext()) return nullptr;
            return ScriptObjectHandle::Create(ScriptExecutionScope::GetCurrentSceneContext()->GetSceneObject(targets[index].objectID));
        })
        .method("void SetFollowPositionEnable(uint, bool, bool)", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index, bool x, bool y) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr;
            auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            targets[index].followPositionX = x;
            targets[index].followPositionY = y;
        })
        .method("void GetFollowPositionEnable(uint, bool &out, bool &out) const", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index, bool &x, bool &y) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            const CameraController2D &c = *cPtr;
            x = y = false;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            x = targets[index].followPositionX;
            y = targets[index].followPositionY;
        })
        .method("void SetFollowRotationEnable(uint, bool)", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index, bool z) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr;
            auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return;
            targets[index].followRotationZ = z;
        })
        .method("bool GetFollowRotationEnable(uint) const", [](ScriptComponentHandle<CameraController2D> &cHandle, uint32_t index) -> bool {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const CameraController2D &c = *cPtr;
            const auto &targets = c.GetFollowTargets();
            if (index >= targets.size()) return false;
            return targets[index].followRotationZ;
        })
        .method("void SetPositionOffset(const Vector2 &in)", SafeCall<&CameraController2D::SetPositionOffset>())
        .method("const Vector2 &GetPositionOffset() const", SafeCall<&CameraController2D::GetPositionOffset>())
        .method("void SetRotationOffset(float)", SafeCall<&CameraController2D::SetRotationOffset>())
        .method("float GetRotationOffset() const", SafeCall<&CameraController2D::GetRotationOffset>())
        .method("void SetTargetSize(const Vector2 &in)", SafeCall<&CameraController2D::SetTargetSize>())
        .method("const Vector2 &GetTargetSize() const", SafeCall<&CameraController2D::GetTargetSize>())
        .method("void SetMoveStrength(float)", [](ScriptComponentHandle<CameraController2D> &cHandle, float v) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr;
            c.GetMoveStrength().usePerAxis = false;
            c.GetMoveStrength().all = v;
        })
        .method("float GetMoveStrength() const", [](const ScriptComponentHandle<CameraController2D> &cHandle) -> float {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<float>(); }
            const CameraController2D &c = *cPtr; return c.GetMoveStrength().all; })
        .method("void SetMoveStrengthPerAxis(const Vector2 &in)", [](ScriptComponentHandle<CameraController2D> &cHandle, const Vector2 &v) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr;
            c.GetMoveStrength().usePerAxis = true;
            c.GetMoveStrength().perAxis = v;
        })
        .method("Vector2 GetMoveStrengthPerAxis() const", [](const ScriptComponentHandle<CameraController2D> &cHandle) -> Vector2 {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<Vector2>(); }
            const CameraController2D &c = *cPtr; return c.GetMoveStrength().perAxis; })
        .method("void SetMoveStrengthUsePerAxis(bool)", [](ScriptComponentHandle<CameraController2D> &cHandle, bool usePerAxis) {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            CameraController2D &c = *cPtr; c.GetMoveStrength().usePerAxis = usePerAxis; })
        .method("bool GetMoveStrengthUsePerAxis() const", [](const ScriptComponentHandle<CameraController2D> &cHandle) -> bool {
            CameraController2D *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<bool>(); }
            const CameraController2D &c = *cPtr; return c.GetMoveStrength().usePerAxis; })
        .method("void SetRotateLerpFactor(float)", SafeCall<&CameraController2D::SetRotateLerpFactor>())
        .method("float GetRotateLerpFactor() const", SafeCall<&CameraController2D::GetRotateLerpFactor>())
        .method("void SetSizeLerpFactor(float)", SafeCall<&CameraController2D::SetSizeLerpFactor>())
        .method("float GetSizeLerpFactor() const", SafeCall<&CameraController2D::GetSizeLerpFactor>());

    RegisterComponentType<Light>(engine, "Light")
        .method("void SetType(LightType)", SafeCall<&Light::SetType>())
        .method("LightType GetType() const", SafeCall<&Light::GetType>())
        .method("void SetColor(const Vector4 &in)", SafeCall<&Light::SetColor>())
        .method("const Vector4 &GetColor() const", SafeCall<&Light::GetColor>())
        .method("void SetIntensity(float)", SafeCall<&Light::SetIntensity>())
        .method("float GetIntensity() const", SafeCall<&Light::GetIntensity>())
        .method("void SetRadius(float)", SafeCall<&Light::SetRadius>())
        .method("float GetRadius() const", SafeCall<&Light::GetRadius>())
        .method("void SetDistance(float)", SafeCall<&Light::SetDistance>())
        .method("float GetDistance() const", SafeCall<&Light::GetDistance>())
        .method("void SetDecay(float)", SafeCall<&Light::SetDecay>())
        .method("float GetDecay() const", SafeCall<&Light::GetDecay>())
        .method("void SetInnerAngle(float)", SafeCall<&Light::SetInnerAngle>())
        .method("float GetInnerAngle() const", SafeCall<&Light::GetInnerAngle>())
        .method("void SetOuterAngle(float)", SafeCall<&Light::SetOuterAngle>())
        .method("float GetOuterAngle() const", SafeCall<&Light::GetOuterAngle>())
        .method("void SetSourceRadius(float)", SafeCall<&Light::SetSourceRadius>())
        .method("float GetSourceRadius() const", SafeCall<&Light::GetSourceRadius>())
        .method("void SetSourceWidth(float)", SafeCall<&Light::SetSourceWidth>())
        .method("float GetSourceWidth() const", SafeCall<&Light::GetSourceWidth>())
        .method("void SetSourceHeight(float)", SafeCall<&Light::SetSourceHeight>())
        .method("float GetSourceHeight() const", SafeCall<&Light::GetSourceHeight>())
        .method("void SetSourceLength(float)", SafeCall<&Light::SetSourceLength>())
        .method("float GetSourceLength() const", SafeCall<&Light::GetSourceLength>())
        .method("void SetSourceDepth(float)", SafeCall<&Light::SetSourceDepth>())
        .method("float GetSourceDepth() const", SafeCall<&Light::GetSourceDepth>())
        .method("void SetCastShadows(bool)", SafeCall<&Light::SetCastShadows>())
        .method("bool IsCastShadows() const", SafeCall<&Light::IsCastShadows>())
        .method("void SetShadowDistance(float)", SafeCall<&Light::SetShadowDistance>())
        .method("float GetShadowDistance() const", SafeCall<&Light::GetShadowDistance>())
        .method("void SetShadowMapResolution(uint)", SafeCall<&Light::SetShadowMapResolution>())
        .method("uint GetShadowMapResolution() const", SafeCall<&Light::GetShadowMapResolution>())
        .method("void SetShadowBias(float)", SafeCall<&Light::SetShadowBias>())
        .method("float GetShadowBias() const", SafeCall<&Light::GetShadowBias>())
        .method("void SetShadowSoftness(float)", SafeCall<&Light::SetShadowSoftness>())
        .method("float GetShadowSoftness() const", SafeCall<&Light::GetShadowSoftness>())
        .method("float GetEffectiveShadowSoftness() const", SafeCall<&Light::GetEffectiveShadowSoftness>());

    RegisterComponentType<LightRenderer>(engine, "LightRenderer")
        .method("bool SetPointInstances(const array<Vector3> &in, const array<float> &in)",
            [](ScriptComponentHandle<LightRenderer> &h,CScriptArray *positions,CScriptArray *intensities){
                auto *r=h.Resolve();if(!r){ThrowDestroyedObjectException();return false;}if(!positions||!intensities)return false;
                std::vector<Vector3> values;values.reserve(positions->GetSize());
                for(asUINT i=0;i<positions->GetSize();++i)values.push_back(*static_cast<const Vector3*>(positions->At(i)));
                return r->SetPointInstances(values,{static_cast<const float*>(intensities->GetBuffer()),intensities->GetSize()});
            })
        .method("uint GetPointInstanceCount() const",SafeCall<&LightRenderer::GetPointInstanceCount>())
        .method("Vector3 GetPointInstancePosition(uint) const",SafeCall<&LightRenderer::GetPointInstancePosition>())
        .method("float GetPointInstanceIntensity(uint) const",SafeCall<&LightRenderer::GetPointInstanceIntensity>())
        .method("void ClearPointInstances()",SafeCall<&LightRenderer::ClearPointInstances>())
        .method("void SetPipelineName(const string &in)", SafeCall<&LightRenderer::SetPipelineName>())
        .method("const string &GetPipelineName() const", SafeCall<&LightRenderer::GetPipelineName>())
        .method("void SetTargetObject(Object@)", [](ScriptComponentHandle<LightRenderer> &cHandle, ScriptObjectHandle *obj) {
            LightRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            LightRenderer &c = *cPtr; c.SetTargetObject(ResolveObjectArg(obj)); })
        .method("Object@ GetTargetObject() const", [](const ScriptComponentHandle<LightRenderer> &cHandle) -> ScriptObjectHandle * {
            LightRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const LightRenderer &c = *cPtr; return ScriptObjectHandle::Create(c.GetTargetObject()); })
        .method("string GetTargetObjectID() const", [](const ScriptComponentHandle<LightRenderer> &cHandle) -> std::string {
            LightRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const LightRenderer &c = *cPtr; return c.GetTargetObjectID().ToString(); })
        .method("Light@ GetLight() const", [](const ScriptComponentHandle<LightRenderer> &cHandle) -> ScriptComponentHandle<Light> * {
            LightRenderer *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<Light>::Create(cPtr->GetLight());
        })
        .method("LightType GetLightType() const", SafeCall<&LightRenderer::GetLightType>())
        .method("Vector3 GetWorldPosition() const", SafeCall<&LightRenderer::GetWorldPosition>())
        .method("Vector3 GetWorldDirection() const", SafeCall<&LightRenderer::GetWorldDirection>())
        .method("Vector3 GetWorldRight() const", SafeCall<&LightRenderer::GetWorldRight>())
        .method("Vector3 GetWorldUp() const", SafeCall<&LightRenderer::GetWorldUp>());

    RegisterComponentType<ShadowMapObject>(engine, "ShadowMapObject")
        .method("void SetName(const string &in)", SafeCall<&ShadowMapObject::SetName>())
        .method("const string &GetName() const", SafeCall<&ShadowMapObject::GetName>())
        .method("void SetSize(uint, uint)", SafeCall<&ShadowMapObject::SetSize>());
}

} // namespace KashipanEngine::ScriptBindingsInternal
