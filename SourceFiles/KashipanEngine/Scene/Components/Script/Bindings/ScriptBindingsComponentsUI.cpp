#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Objects/Components/Collider/MeshButton.h"
#include "Objects/Components/Render/NormalWindowObject.h"
#include "Objects/Components/Render/OverlayWindowObject.h"
#include "Objects/Components/Render/ScreenAnchor.h"
#include "Objects/Components/Render/ScreenBufferObject.h"
#include "Objects/Components/Render/ScreenBufferViewport.h"
#include "Objects/Components/UI/UIButton.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief ウィンドウ・スクリーンバッファ・UIボタン系のコンポーネントを登録する
void RegisterUIComponentTypes(asIScriptEngine *engine) {
    RegisterComponentType<NormalWindowObject>(engine, "NormalWindowObject")
        .method("void SetTitle(const string &in)", SafeCall<static_cast<void (NormalWindowObject::*)(const std::string &)>(&NormalWindowObject::SetTitle)>())
        .method("const string &GetTitle() const", [](const ScriptComponentHandle<NormalWindowObject> &self) -> const std::string & {
            static const std::string kEmpty;
            NormalWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTitle();
        })
        .method("void SetIcon(const string &in)", SafeCall<static_cast<void (NormalWindowObject::*)(const std::string &)>(&NormalWindowObject::SetIcon)>())
        .method("const string &GetIcon() const", [](const ScriptComponentHandle<NormalWindowObject> &self) -> const std::string & {
            static const std::string kEmpty;
            NormalWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetIcon();
        })
        .method("void SetSize(uint, uint)", SafeCall<static_cast<void (NormalWindowObject::*)(std::uint32_t, std::uint32_t)>(&NormalWindowObject::SetSize)>())
        .method("void SetSyncWithTransform(bool)", SafeCall<static_cast<void (NormalWindowObject::*)(bool) noexcept>(&NormalWindowObject::SetSyncWithTransform)>())
        .method("bool IsSyncWithTransformEnabled() const", SafeCall<static_cast<bool (NormalWindowObject::*)() const noexcept>(&NormalWindowObject::IsSyncWithTransformEnabled)>())
        .method("bool SetMessageIntercepted(uint msg, bool enabled)", SafeCall<static_cast<bool (NormalWindowObject::*)(std::uint32_t, bool)>(&NormalWindowObject::SetMessageIntercepted)>())
        .method("bool IsMessageIntercepted(uint msg) const", SafeCall<static_cast<bool (NormalWindowObject::*)(std::uint32_t) const>(&NormalWindowObject::IsMessageIntercepted)>())
        .method("void CloseWindow()", SafeCall<static_cast<void (NormalWindowObject::*)()>(&NormalWindowObject::CloseWindow)>())
        // 基底のWindowObject型への暗黙変換（WindowMessageInfoのsourceComponentとの比較用）
        .method("WindowObject@ opImplCast()", [](ScriptComponentHandle<NormalWindowObject> &self) -> ScriptComponentHandle<IWindowObjectComponent> * {
            NormalWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<IWindowObjectComponent>::Create(static_cast<IWindowObjectComponent *>(obj));
        });
    engine->RegisterObjectMethod("WindowObject", "NormalWindowObject@ opCast()",
        asFUNCTION((WindowObjectDownCast<NormalWindowObject>)), asCALL_CDECL_OBJLAST);

    RegisterComponentType<OverlayWindowObject>(engine, "OverlayWindowObject")
        .method("void SetTitle(const string &in)", SafeCall<static_cast<void (OverlayWindowObject::*)(const std::string &)>(&OverlayWindowObject::SetTitle)>())
        .method("const string &GetTitle() const", [](const ScriptComponentHandle<OverlayWindowObject> &self) -> const std::string & {
            static const std::string kEmpty;
            OverlayWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTitle();
        })
        .method("void SetIcon(const string &in)", SafeCall<static_cast<void (OverlayWindowObject::*)(const std::string &)>(&OverlayWindowObject::SetIcon)>())
        .method("const string &GetIcon() const", [](const ScriptComponentHandle<OverlayWindowObject> &self) -> const std::string & {
            static const std::string kEmpty;
            OverlayWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetIcon();
        })
        .method("void SetSize(uint, uint)", SafeCall<static_cast<void (OverlayWindowObject::*)(std::uint32_t, std::uint32_t)>(&OverlayWindowObject::SetSize)>())
        .method("void SetSyncWithTransform(bool)", SafeCall<static_cast<void (OverlayWindowObject::*)(bool) noexcept>(&OverlayWindowObject::SetSyncWithTransform)>())
        .method("bool IsSyncWithTransformEnabled() const", SafeCall<static_cast<bool (OverlayWindowObject::*)() const noexcept>(&OverlayWindowObject::IsSyncWithTransformEnabled)>())
        .method("bool SetMessageIntercepted(uint msg, bool enabled)", SafeCall<static_cast<bool (OverlayWindowObject::*)(std::uint32_t, bool)>(&OverlayWindowObject::SetMessageIntercepted)>())
        .method("bool IsMessageIntercepted(uint msg) const", SafeCall<static_cast<bool (OverlayWindowObject::*)(std::uint32_t) const>(&OverlayWindowObject::IsMessageIntercepted)>())
        .method("void CloseWindow()", SafeCall<static_cast<void (OverlayWindowObject::*)()>(&OverlayWindowObject::CloseWindow)>())
        .method("WindowObject@ opImplCast()", [](ScriptComponentHandle<OverlayWindowObject> &self) -> ScriptComponentHandle<IWindowObjectComponent> * {
            OverlayWindowObject *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<IWindowObjectComponent>::Create(static_cast<IWindowObjectComponent *>(obj));
        });
    engine->RegisterObjectMethod("WindowObject", "OverlayWindowObject@ opCast()",
        asFUNCTION((WindowObjectDownCast<OverlayWindowObject>)), asCALL_CDECL_OBJLAST);

    RegisterComponentType<ScreenBufferObject>(engine, "ScreenBufferObject")
        .method("void SetName(const string &in)", SafeCall<&ScreenBufferObject::SetName>())
        .method("const string &GetName() const", SafeCall<&ScreenBufferObject::GetName>())
        .method("void SetSize(uint, uint)", SafeCall<&ScreenBufferObject::SetSize>())
        .method("void SetRenderOrderPriority(int)", SafeCall<&ScreenBufferObject::SetRenderOrderPriority>())
        .method("int GetRenderOrderPriority() const", SafeCall<&ScreenBufferObject::GetRenderOrderPriority>())
        .method("void SetClearColor(const Vector4 &in)", SafeCall<&ScreenBufferObject::SetClearColor>())
        .method("const Vector4 &GetClearColor() const", SafeCall<&ScreenBufferObject::GetClearColor>())
        .method("void SetSaveDirectory(const string &in)", SafeCall<&ScreenBufferObject::SetSaveDirectory>())
        .method("const string &GetSaveDirectory() const", SafeCall<&ScreenBufferObject::GetSaveDirectory>())
        .method("void SetSaveFileNamePrefix(const string &in)", SafeCall<&ScreenBufferObject::SetSaveFileNamePrefix>())
        .method("const string &GetSaveFileNamePrefix() const", SafeCall<&ScreenBufferObject::GetSaveFileNamePrefix>())
        .method("void SetSaveFormat(const string &in)", SafeCall<&ScreenBufferObject::SetSaveFormat>())
        .method("const string &GetSaveFormat() const", SafeCall<&ScreenBufferObject::GetSaveFormat>())
        .method("bool RequestSave(const string &in filePath = \"\")", SafeCall<&ScreenBufferObject::RequestSave>());

    RegisterComponentType<ScreenBufferViewport>(engine, "ScreenBufferViewport")
        .method("void SetSourceObject(Object@)", [](ScriptComponentHandle<ScreenBufferViewport> &cHandle, ScriptObjectHandle *obj) {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            ScreenBufferViewport &c = *cPtr; c.SetSourceObject(ResolveObjectArg(obj)); })
        .method("Object@ GetSourceObject() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> ScriptObjectHandle * {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ScreenBufferViewport &c = *cPtr; return ScriptObjectHandle::Create(c.GetSourceObject()); })
        .method("string GetSourceObjectID() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> std::string {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const ScreenBufferViewport &c = *cPtr; return c.GetSourceObjectID().ToString(); })
        .method("void SetDisplayCameraObject(Object@)", [](ScriptComponentHandle<ScreenBufferViewport> &cHandle, ScriptObjectHandle *obj) {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            ScreenBufferViewport &c = *cPtr; c.SetDisplayCameraObject(ResolveObjectArg(obj)); })
        .method("Object@ GetDisplayCameraObject() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> ScriptObjectHandle * {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ScreenBufferViewport &c = *cPtr; return ScriptObjectHandle::Create(c.GetDisplayCameraObject()); })
        .method("string GetDisplayCameraObjectID() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> std::string {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const ScreenBufferViewport &c = *cPtr; return c.GetDisplayCameraObjectID().ToString(); })
        .method("SpriteRenderer@ GetSpriteRenderer() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> ScriptComponentHandle<SpriteRenderer> * {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<SpriteRenderer>::Create(cPtr->GetSpriteRenderer());
        })
        .method("MeshFilter@ GetMeshFilter() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) -> ScriptComponentHandle<MeshFilter> * {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return nullptr; }
            return ScriptComponentHandle<MeshFilter>::Create(cPtr->GetMeshFilter());
        })
        // fitModeは 0=None, 1=Stretch, 2=Letterbox
        .method("void SetFitMode(int)", [](ScriptComponentHandle<ScreenBufferViewport> &cHandle, int mode) {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            ScreenBufferViewport &c = *cPtr;
            c.SetFitMode(static_cast<ScreenBufferViewport::FitMode>(mode));
        })
        .method("int GetFitMode() const", [](const ScriptComponentHandle<ScreenBufferViewport> &cHandle) {
            ScreenBufferViewport *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<int>(); }
            const ScreenBufferViewport &c = *cPtr;
            return static_cast<int>(c.GetFitMode());
        })
        .method("bool TryGetOffscreenMousePosition(Vector2 &out)", SafeCall<&ScreenBufferViewport::TryGetOffscreenMousePosition>())
        .method("bool IsMouseOverOffscreen() const", SafeCall<&ScreenBufferViewport::IsMouseOverOffscreen>());

    RegisterComponentType<ScreenAnchor>(engine, "ScreenAnchor")
        .method("void SetCameraObject(Object@)", [](ScriptComponentHandle<ScreenAnchor> &cHandle, ScriptObjectHandle *obj) {
            ScreenAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            ScreenAnchor &c = *cPtr; c.SetCameraObject(ResolveObjectArg(obj)); })
        .method("Object@ GetCameraObject() const", [](const ScriptComponentHandle<ScreenAnchor> &cHandle) -> ScriptObjectHandle * {
            ScreenAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const ScreenAnchor &c = *cPtr; return ScriptObjectHandle::Create(c.GetCameraObject()); })
        .method("string GetCameraObjectID() const", [](const ScriptComponentHandle<ScreenAnchor> &cHandle) -> std::string {
            ScreenAnchor *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const ScreenAnchor &c = *cPtr; return c.GetCameraObjectID().ToString(); })
        .method("void SetAnchorPoint(const Vector2 &in)", SafeCall<&ScreenAnchor::SetAnchorPoint>())
        .method("const Vector2 &GetAnchorPoint() const", SafeCall<&ScreenAnchor::GetAnchorPoint>())
        .method("void SetOffset(const Vector2 &in)", SafeCall<&ScreenAnchor::SetOffset>())
        .method("const Vector2 &GetOffset() const", SafeCall<&ScreenAnchor::GetOffset>());

    RegisterComponentType<UIButton>(engine, "UIButton")
        .method("void SetDisplayCameraObject(Object@)", [](ScriptComponentHandle<UIButton> &cHandle, ScriptObjectHandle *obj) {
            UIButton *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            UIButton &c = *cPtr; c.SetDisplayCameraObject(ResolveObjectArg(obj)); })
        .method("bool IsHovered() const", SafeCall<&UIButton::IsHovered>())
        .method("bool IsPressed() const", SafeCall<&UIButton::IsPressed>())
        .method("bool IsClicked() const", SafeCall<&UIButton::IsClicked>())
        .method("bool TryGetLocalHoverPosition(Vector2 &out)", SafeCall<&UIButton::TryGetLocalHoverPosition>());

    RegisterComponentType<MeshButton>(engine, "MeshButton")
        .method("void SetDisplayCameraObject(Object@)", [](ScriptComponentHandle<MeshButton> &cHandle, ScriptObjectHandle *obj) {
            MeshButton *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return; }
            MeshButton &c = *cPtr; c.SetDisplayCameraObject(ResolveObjectArg(obj)); })
        .method("Object@ GetDisplayCameraObject() const", [](const ScriptComponentHandle<MeshButton> &cHandle) -> ScriptObjectHandle * {
            MeshButton *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<ScriptObjectHandle *>(); }
            const MeshButton &c = *cPtr; return ScriptObjectHandle::Create(c.GetDisplayCameraObject()); })
        .method("string GetDisplayCameraObjectID() const", [](const ScriptComponentHandle<MeshButton> &cHandle) -> std::string {
            MeshButton *cPtr = cHandle.Resolve();
            if (!cPtr) { ThrowDestroyedObjectException(); return SafeCallDefault<std::string>(); }
            const MeshButton &c = *cPtr; return c.GetDisplayCameraObjectID().ToString(); })
        .method("void SetPreciseMeshTest(bool)", SafeCall<&MeshButton::SetPreciseMeshTest>())
        .method("bool GetPreciseMeshTest() const", SafeCall<&MeshButton::GetPreciseMeshTest>())
        .method("bool IsHovered() const", SafeCall<&MeshButton::IsHovered>())
        .method("bool IsPressed() const", SafeCall<&MeshButton::IsPressed>())
        .method("bool IsClicked() const", SafeCall<&MeshButton::IsClicked>())
        .method("void SetDragAxis(const Vector3 &in)", SafeCall<&MeshButton::SetDragAxis>())
        .method("const Vector3 &GetDragAxis() const", SafeCall<&MeshButton::GetDragAxis>())
        .method("bool TryGetAxisDragOffset(float &out)", SafeCall<&MeshButton::TryGetAxisDragOffset>());
}

} // namespace KashipanEngine::ScriptBindingsInternal
