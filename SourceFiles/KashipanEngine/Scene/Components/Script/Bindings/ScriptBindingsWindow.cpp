#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Core/Window.h"
#include "Input/Input.h"
#include "Input/Mouse.h"

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief 指定ウィンドウコンポーネントのクライアント座標系でのマウス座標を取得する（未生成/取得不可時は{0,0}）
/// @details WindowObjectメソッド版とグローバル関数版の両方から共有される実装本体
Vector2 GetWindowMousePosition(const IWindowObjectComponent *component) {
    if (!component) return Vector2::Zero();
    Window *window = component->GetWindow();
    if (!window || !Window::IsExist(window)) return Vector2::Zero();
    Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
    if (!input) return Vector2::Zero();
    const POINT p = input->GetMouse().GetPos(window);
    return Vector2(static_cast<float>(p.x), static_cast<float>(p.y));
}

/// @brief マウスカーソルが指定ウィンドウコンポーネントのクライアント領域内にあるかどうかを取得する
bool IsWindowMouseInside(const IWindowObjectComponent *component) {
    if (!component) return false;
    Window *window = component->GetWindow();
    if (!window || !Window::IsExist(window)) return false;
    const Vector2 pos = GetWindowMousePosition(component);
    return pos.x >= 0.0f && pos.y >= 0.0f &&
        pos.x < static_cast<float>(window->GetClientWidth()) &&
        pos.y < static_cast<float>(window->GetClientHeight());
}

/// @brief WindowObject（IWindowObjectComponent基底）型を参照型として登録する
/// @details WindowMessageInfoのsourceComponentで「どのウィンドウコンポーネントからの通知か」を
///          受け渡すための共通型。NormalWindowObject/OverlayWindowObjectはopImplCastでこの型へ
///          暗黙変換でき、cast<NormalWindowObject>(info.sourceComponent) のように具体型へダウンキャストもできる。
///          他のコンポーネントと同様、生ポインタではなくScriptComponentHandle<IWindowObjectComponent>
///          （UUID+追加順ID保持の参照カウント式ハンドル）として公開する
void RegisterWindowObjectBaseType(asIScriptEngine *engine) {
    asbind20::ref_class<ScriptComponentHandle<IWindowObjectComponent>>(engine, "WindowObject")
        .addref(&ScriptComponentHandle<IWindowObjectComponent>::AddRef)
        .release(&ScriptComponentHandle<IWindowObjectComponent>::Release)
        .method("bool IsActive() const", SafeCall<static_cast<bool (IWindowObjectComponent::*)() const>(&IWindowObjectComponent::IsActive)>())
        .method("void SetActive(bool)", SafeCall<static_cast<void (IWindowObjectComponent::*)(bool)>(&IWindowObjectComponent::SetActive)>())
        .method("const string &GetComponentType() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> const std::string & {
            static const std::string kEmpty;
            IWindowObjectComponent *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetComponentType();
        })
        .method("void SetTag(const string &in)", SafeCall<static_cast<void (IWindowObjectComponent::*)(const std::string &)>(&IWindowObjectComponent::SetTag)>())
        .method("Tag GetTag() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> Tag {
            IWindowObjectComponent *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return Tag(); }
            return obj->GetTag();
        })
        .method("const string &GetTagName() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> const std::string & {
            static const std::string kEmpty;
            IWindowObjectComponent *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTagName();
        })
        .method("void SetTitle(const string &in)", SafeCall<&IWindowObjectComponent::SetTitle>())
        .method("const string &GetTitle() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> const std::string & {
            static const std::string kEmpty;
            IWindowObjectComponent *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetTitle();
        })
        .method("void SetIcon(const string &in)", SafeCall<&IWindowObjectComponent::SetIcon>())
        .method("const string &GetIcon() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> const std::string & {
            static const std::string kEmpty;
            IWindowObjectComponent *obj = self.Resolve();
            if (!obj) { ThrowDestroyedObjectException(); return kEmpty; }
            return obj->GetIcon();
        })
        .method("void SetSize(uint, uint)", SafeCall<&IWindowObjectComponent::SetSize>())
        .method("void SetSyncWithTransform(bool)", SafeCall<&IWindowObjectComponent::SetSyncWithTransform>())
        .method("bool IsSyncWithTransformEnabled() const", SafeCall<&IWindowObjectComponent::IsSyncWithTransformEnabled>())
        .method("bool SetMessageIntercepted(uint msg, bool enabled)", SafeCall<&IWindowObjectComponent::SetMessageIntercepted>())
        .method("bool IsMessageIntercepted(uint msg) const", SafeCall<&IWindowObjectComponent::IsMessageIntercepted>())
        .method("void CloseWindow()", SafeCall<&IWindowObjectComponent::CloseWindow>())
        .method("int GetClientWidth() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> int {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return 0; }
            Window *window = component->GetWindow();
            return (window && Window::IsExist(window)) ? window->GetClientWidth() : 0;
        })
        .method("int GetClientHeight() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> int {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return 0; }
            Window *window = component->GetWindow();
            return (window && Window::IsExist(window)) ? window->GetClientHeight() : 0;
        })
        .method("bool IsWindowFocused() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> bool {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return false; }
            Window *window = component->GetWindow();
            return (window && Window::IsExist(window)) ? window->IsFocused() : false;
        })
        .method("bool IsWindowMinimized() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> bool {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return false; }
            Window *window = component->GetWindow();
            return (window && Window::IsExist(window)) ? window->IsMinimized() : false;
        })
        .method("void SetFullscreen(bool)", SafeCall<&IWindowObjectComponent::SetFullscreen>())
        .method("bool IsFullscreen() const", SafeCall<&IWindowObjectComponent::IsFullscreen>())
        .method("void SetWindowResolution(int, int)", [](const ScriptComponentHandle<IWindowObjectComponent> &self, int width, int height) {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return; }
            if (width <= 0 || height <= 0) return;
            component->SetSize(static_cast<std::uint32_t>(width), static_cast<std::uint32_t>(height));
        })
        .method("Vector2 GetMousePosition() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> Vector2 {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return Vector2::Zero(); }
            return GetWindowMousePosition(component);
        })
        .method("bool IsMouseInside() const", [](const ScriptComponentHandle<IWindowObjectComponent> &self) -> bool {
            IWindowObjectComponent *component = self.Resolve();
            if (!component) { ThrowDestroyedObjectException(); return false; }
            return IsWindowMouseInside(component);
        });
}

/// @brief よく使うウィンドウメッセージ定数（WM_*）をスクリプトへ登録する
void RegisterWindowMessageConstants(asIScriptEngine *engine) {
    static const std::pair<const char *, asUINT> kConstants[] = {
        { "WM_ACTIVATE", WM_ACTIVATE },
        { "WM_CLOSE", WM_CLOSE },
        { "WM_DESTROY", WM_DESTROY },
        { "WM_MOVE", WM_MOVE },
        { "WM_SIZE", WM_SIZE },
        { "WM_SIZING", WM_SIZING },
        { "WM_ENTERSIZEMOVE", WM_ENTERSIZEMOVE },
        { "WM_EXITSIZEMOVE", WM_EXITSIZEMOVE },
        { "WM_SETFOCUS", WM_SETFOCUS },
        { "WM_KILLFOCUS", WM_KILLFOCUS },
        { "WM_KEYDOWN", WM_KEYDOWN },
        { "WM_KEYUP", WM_KEYUP },
        { "WM_SYSKEYDOWN", WM_SYSKEYDOWN },
        { "WM_SYSKEYUP", WM_SYSKEYUP },
        { "WM_CHAR", WM_CHAR },
        { "WM_MOUSEMOVE", WM_MOUSEMOVE },
        { "WM_LBUTTONDOWN", WM_LBUTTONDOWN },
        { "WM_LBUTTONUP", WM_LBUTTONUP },
        { "WM_LBUTTONDBLCLK", WM_LBUTTONDBLCLK },
        { "WM_RBUTTONDOWN", WM_RBUTTONDOWN },
        { "WM_RBUTTONUP", WM_RBUTTONUP },
        { "WM_RBUTTONDBLCLK", WM_RBUTTONDBLCLK },
        { "WM_MBUTTONDOWN", WM_MBUTTONDOWN },
        { "WM_MBUTTONUP", WM_MBUTTONUP },
        { "WM_MOUSEWHEEL", WM_MOUSEWHEEL },
        { "WM_MOUSEHWHEEL", WM_MOUSEHWHEEL },
        { "WM_DROPFILES", WM_DROPFILES },
        { "WM_PAINT", WM_PAINT },
    };
    // RegisterGlobalPropertyへは値のアドレスを渡すため、静的領域に値を保持する
    static asUINT sValues[std::size(kConstants)];
    for (size_t i = 0; i < std::size(kConstants); ++i) {
        sValues[i] = kConstants[i].second;
        const std::string decl = std::string("const uint ") + kConstants[i].first;
        engine->RegisterGlobalProperty(decl.c_str(), &sValues[i]);
    }
}

} // namespace KashipanEngine::ScriptBindingsInternal
