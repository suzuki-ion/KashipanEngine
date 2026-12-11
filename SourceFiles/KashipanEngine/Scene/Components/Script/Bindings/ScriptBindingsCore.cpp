#include "Scene/Components/Script/Bindings/ScriptBindingsInternal.h"

#include "Assets/AudioManager.h"
#include "Assets/ModelManager.h"
#include "Core/PlayerSettings.h"
#include "Core/ProjectPaths.h"
#include "Core/Window.h"
#include "Debug/Logger.h"
#include "Debug/ScriptDebugDraw.h"
#include "Input/Input.h"
#include "Input/InputCommand.h"
#include "Input/Mouse.h"
#include "Objects/Components/Transform.h"
#include "Objects/ObjectContext.h"
#include "Scene/Scene.h"
#include "Utilities/TimeUtils.h"
#include "Utilities/Translation.h"
#if defined(USE_IMGUI)
#include "Scene/Components/Script/EditorToolManager.h"
#endif

namespace KashipanEngine::ScriptBindingsInternal {

/// @brief スクリプトからのデバッグ描画関数をDebug名前空間へ登録する
/// @details 描画内容はScriptDebugDrawへ蓄積され、エディターのシーンビューにのみ表示される
///          （ゲーム画面には出ない）。SceneEditorView::UpdateEditorDebugDrawが毎フレーム取り出してクリアする
void RegisterDebugDrawBindings(asIScriptEngine *engine) {
    asbind20::namespace_ debugNamespace(engine, "Debug");
    asbind20::global(engine)
        .function("void DrawLine(const Vector3 &in start, const Vector3 &in end, const Vector4 &in color)", &ScriptDebugDraw::AddLine);
}

/// @brief Tag型を値型として登録する
/// @details 文字列からハッシュ値を計算して保持する軽量な比較用タグ。
///          オブジェクト/コンポーネントのGetTag()との比較や、スクリプト内での分類判定に使う
void RegisterTagType(asIScriptEngine *engine) {
    asbind20::value_class<Tag>(engine, "Tag", asOBJ_APP_CLASS_ALLINTS | asOBJ_APP_CLASS_MORE_CONSTRUCTORS)
        .behaviours_by_traits()
        .constructor<const std::string &>("const string &in name")
        .opEquals()
        .method("uint64 GetHash() const", &Tag::GetHash)
        .method("bool IsEmpty() const", &Tag::IsEmpty);
}

void RegisterGlobalFunctions(asIScriptEngine *engine) {
    asbind20::global(engine)
        .function("array<CollisionHit@>@ QueryCollision2D(const CollisionShape2D &in shape, bool includeTriggers = true, Object@ ignoreObject = null)", &QueryCollision2D)
        .function("array<CollisionHit@>@ QueryCollision3D(const CollisionShape3D &in shape, bool includeTriggers = true, Object@ ignoreObject = null)", &QueryCollision3D)
        .function("array<CollisionHit@>@ QueryCollider(Collider@ collider, bool includeTriggers = true, Object@ ignoreObject = null)", &QueryCollider);
    engine->RegisterEnum("InputDeviceType");
    engine->RegisterEnumValue("InputDeviceType", "KeyboardMouse", static_cast<int>(InputDeviceType::KeyboardMouse));
    engine->RegisterEnumValue("InputDeviceType", "Controller", static_cast<int>(InputDeviceType::Controller));

    asbind20::global(engine)
        // ログ
        .function("void Log(const string &in)", [](const std::string &text) { Log(text, LogSeverity::Info); })
        .function("void LogWarning(const string &in)", [](const std::string &text) { Log(text, LogSeverity::Warning); })
        .function("void LogError(const string &in)", [](const std::string &text) { Log(text, LogSeverity::Error); })
        // 時間
        .function("float GetDeltaTime()", &GetDeltaTime)
        .function("double GetMonotonicSeconds()", &GetMonotonicSeconds)
        .function("float GetGameSpeed()", &GetGameSpeed)
        .function("void SetGameSpeed(float)", &SetGameSpeed)
        // ローカライズ（Locales/ および Assets/Locales/ に置かれた翻訳データを参照する）。
        // アプリケーション側の表示言語（GetCurrentApplicationLanguage）を参照する。
        // エディター自身の表示言語（EditorPreferencesのコンボ）とは独立しているため、
        // スクリプトから切り替えてもエディターUI自体の言語には影響しない
        .function("const string &Translation(const string &in)", &ApplicationTranslation)
        .function("const string &GetCurrentLanguage()", &GetCurrentApplicationLanguage)
        // 呼んだ言語をPlayerSettingsへ保存する（配布したゲームでの言語選択を再起動後も復元するため）。
        // Translation.h側のSetCurrentApplicationLanguage自体は永続化の副作用を持たないため、
        // ここでラップする
        .function("void SetCurrentLanguage(const string &in)", [](const std::string &lang) {
            SetCurrentApplicationLanguage(lang);
            PlayerSettings::SetString(PlayerSettings::kLanguageKey, lang);
        })
        .function("array<string>@ GetLoadedLanguages()", []() -> CScriptArray * {
            return MakeStringArray(GetLoadedLanguages());
        })
        .function("const string &GetLanguageDisplayName(const string &in)", &GetLanguageDisplayName)
        // ゲーム設定(音量等、プレイヤー環境ごとの設定パラメータ)の永続化用API。
        // グローバルシーン変数(セーブデータ用)とは完全に独立しており、「はじめから」での
        // ClearGlobalVariables()の対象にも、エディターのPlay/Stopスナップショットの対象にもならない。
        // 値の設定時に即座にPlayerSettings.json(プロジェクトルート直下)へ保存される
        .function("bool GetSettingBool(const string &in key, bool defaultValue = false)", &PlayerSettings::GetBool)
        .function("void SetSettingBool(const string &in key, bool value)", &PlayerSettings::SetBool)
        .function("int GetSettingInt(const string &in key, int defaultValue = 0)", &PlayerSettings::GetInt)
        .function("void SetSettingInt(const string &in key, int value)", &PlayerSettings::SetInt)
        .function("float GetSettingFloat(const string &in key, float defaultValue = 0)", &PlayerSettings::GetFloat)
        .function("void SetSettingFloat(const string &in key, float value)", &PlayerSettings::SetFloat)
        .function("string GetSettingString(const string &in key, const string &in defaultValue = \"\")", &PlayerSettings::GetString)
        .function("void SetSettingString(const string &in key, const string &in value)", &PlayerSettings::SetString)
        .function("Vector2 GetSettingVector2(const string &in key, const Vector2 &in defaultValue = Vector2())", &PlayerSettings::GetVector2)
        .function("void SetSettingVector2(const string &in key, const Vector2 &in value)", &PlayerSettings::SetVector2)
        .function("Vector3 GetSettingVector3(const string &in key, const Vector3 &in defaultValue = Vector3())", &PlayerSettings::GetVector3)
        .function("void SetSettingVector3(const string &in key, const Vector3 &in value)", &PlayerSettings::SetVector3)
        .function("Vector4 GetSettingVector4(const string &in key, const Vector4 &in defaultValue = Vector4())", &PlayerSettings::GetVector4)
        .function("void SetSettingVector4(const string &in key, const Vector4 &in value)", &PlayerSettings::SetVector4)
        .function("Quaternion GetSettingQuaternion(const string &in key, const Quaternion &in defaultValue = Quaternion())", &PlayerSettings::GetQuaternion)
        .function("void SetSettingQuaternion(const string &in key, const Quaternion &in value)", &PlayerSettings::SetQuaternion)
        // 上記の型で用意しきれていない任意の形状の値を保存したい場合のフォールバック。
        // キーが存在しない場合はnullを返す(実際の値がJSON上のnullの場合と区別しない)
        .function("Json@ GetSettingJson(const string &in key)", [](const std::string &key) -> ScriptJsonValue * {
            JSON value = PlayerSettings::GetJSON(key, JSON());
            if (value.is_null()) return nullptr;
            return new ScriptJsonValue(std::move(value));
        })
        .function("void SetSettingJson(const string &in key, const Json &in value)", [](const std::string &key, const ScriptJsonValue &value) {
            PlayerSettings::SetJSON(key, value.data);
        })
        // ゲームループの終了要求（エディター実行時は再生停止として扱われる）
        .function("void RequestExitGameLoop()", []() { Scene::RequestExitGameLoop(); })
        // エディター機能を含むビルドかどうか（Debug/Development=true、Release=false）。
        // Release相当のビルドではSceneContext::IsPlaying()が意味を持たない（Playボタン自体が
        // 存在せず、常にfalseのまま）ため、セーブ処理等の分岐は
        // 「IsPlaying() || !IsEditorBuild()」の形で組み合わせて使うことを想定している
        .function("bool IsEditorBuild()", []() -> bool {
#if defined(USE_IMGUI)
            return true;
#else
            return false;
#endif
        })
        // エディターツールのウィンドウ操作（[EditorWindow]で用意されたウィンドウが対象。
        // エディター無効ビルドでは何もしない）
        .function("string GetCurrentEditorWindowName()", []() -> std::string {
#if defined(USE_IMGUI)
            return EditorToolManager::GetInstance().GetCurrentWindowName();
#else
            return {};
#endif
        })
        .function("void OpenEditorWindow(const string &in)", [](const std::string &name) {
#if defined(USE_IMGUI)
            EditorToolManager::GetInstance().OpenWindow(name);
#else
            (void)name;
#endif
        })
        .function("void CloseEditorWindow(const string &in)", [](const std::string &name) {
#if defined(USE_IMGUI)
            EditorToolManager::GetInstance().CloseWindow(name);
#else
            (void)name;
#endif
        })
        .function("bool IsEditorWindowOpen(const string &in)", [](const std::string &name) -> bool {
#if defined(USE_IMGUI)
            return EditorToolManager::GetInstance().IsWindowOpen(name);
#else
            (void)name;
            return false;
#endif
        })
        // 入力コマンド
        .function("bool IsCommandTriggered(const string &in)", [](const std::string &action) -> bool {
            auto *command = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInputCommand() : nullptr;
            return command ? command->Evaluate(action).Triggered() : false;
        })
        .function("float GetCommandValue(const string &in)", [](const std::string &action) -> float {
            auto *command = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInputCommand() : nullptr;
            return command ? command->Evaluate(action).Value() : 0.0f;
        })
        // 入力デバイス判定（最後に入力があったデバイス）
        .function("InputDeviceType GetActiveInputDevice()", []() -> int {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return static_cast<int>(input ? input->GetActiveDevice() : InputDeviceType::KeyboardMouse);
        })
        .function("bool IsUsingKeyboardMouse()", []() -> bool {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->IsUsingKeyboardMouse() : true;
        })
        .function("bool IsUsingController()", []() -> bool {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->IsUsingController() : false;
        })
        .function("bool IsInputDeviceChanged()", []() -> bool {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->IsActiveDeviceChanged() : false;
        })
        .function("int GetActiveControllerIndex()", []() -> int {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->GetActiveControllerIndex() : -1;
        })
        // 入力デバイス判定のしきい値（変更はシーン切り替え・Play停止時にEngineSettings/シーン設定の値へ戻る）
        .function("void SetMouseMoveThreshold(float pixels)", [](float pixels) {
            if (Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr) input->SetMouseMoveThreshold(pixels);
        })
        .function("float GetMouseMoveThreshold()", []() -> float {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->GetMouseMoveThreshold() : 0.0f;
        })
        .function("void SetControllerStickThreshold(float threshold)", [](float threshold) {
            if (Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr) input->SetControllerStickThreshold(threshold);
        })
        .function("float GetControllerStickThreshold()", []() -> float {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->GetControllerStickThreshold() : 0.0f;
        })
        .function("void SetControllerTriggerThreshold(float threshold)", [](float threshold) {
            if (Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr) input->SetControllerTriggerThreshold(threshold);
        })
        .function("float GetControllerTriggerThreshold()", []() -> float {
            Input *input = ScriptExecutionScope::GetCurrentSceneContext() ? ScriptExecutionScope::GetCurrentSceneContext()->GetInput() : nullptr;
            return input ? input->GetControllerTriggerThreshold() : 0.0f;
        })
        // マウス（任意のウィンドウ視点でのマウス座標。自分のウィンドウならWindowObject側のメソッド版でも取得可）
        .function("Vector2 GetMousePosition(WindowObject@ window)", [](ScriptComponentHandle<IWindowObjectComponent> *window) -> Vector2 {
            IWindowObjectComponent *resolved = window ? window->Resolve() : nullptr;
            if (window && !resolved) { ThrowDestroyedObjectException(); return Vector2::Zero(); }
            return GetWindowMousePosition(resolved);
        })
        .function("bool IsMouseInsideWindow(WindowObject@ window)", [](ScriptComponentHandle<IWindowObjectComponent> *window) -> bool {
            IWindowObjectComponent *resolved = window ? window->Resolve() : nullptr;
            if (window && !resolved) { ThrowDestroyedObjectException(); return false; }
            return IsWindowMouseInside(resolved);
        })
        // 音声
        .function("uint PlayAudio(const string &in, float volume = 1.0f)", [](const std::string &path, float volume) -> uint32_t {
            auto sound = AudioManager::GetSoundHandleFromAssetPath(path);
            if (sound == AudioManager::kInvalidSoundHandle) {
                sound = AudioManager::GetSoundHandleFromFileName(path);
            }
            if (sound == AudioManager::kInvalidSoundHandle) return AudioManager::kInvalidPlayHandle;
            return AudioManager::Play(sound, volume);
        })
        .function("bool StopAudio(uint)", [](uint32_t play) -> bool { return AudioManager::Stop(play); })
        .function("bool IsAudioPlaying(uint)", [](uint32_t play) -> bool { return AudioManager::IsPlaying(play); })
        // 音量バス（マスター/カテゴリ。カテゴリ名は`AudioCategories.json`で定義したもの。設定画面から呼ぶ想定）
        .function("void SetMasterVolume(float)", &AudioManager::SetMasterVolume)
        .function("float GetMasterVolume()", &AudioManager::GetMasterVolume)
        .function("void SetCategoryVolume(const string &in, float)", &AudioManager::SetCategoryVolume)
        .function("float GetCategoryVolume(const string &in)", &AudioManager::GetCategoryVolume)
        // モデル
        .function("uint GetModelHandleFromAssetPath(const string &in)", &ModelManager::GetModelHandleFromAssetPath)
        // 実行コンテキスト
        .function("Object@ GetOwnerObject()", []() -> ScriptObjectHandle * {
            // ObjectContext::GetOwner はconstポインタを返すが、スクリプトからは自身のオブジェクトを操作できてよい
            return ScriptExecutionScope::GetCurrentObjectContext() ? ScriptObjectHandle::Create(const_cast<EmptyObject *>(ScriptExecutionScope::GetCurrentObjectContext()->GetOwner())) : nullptr;
        })
        .function("Transform@ GetTransform()", []() -> ScriptComponentHandle<Transform> * {
            return ScriptExecutionScope::GetCurrentObjectContext() ? ScriptComponentHandle<Transform>::Create(ScriptExecutionScope::GetCurrentObjectContext()->GetComponent<Transform>()) : nullptr;
        })
        .function("Scene@ GetScene()", []() -> ScriptSceneHandle * { return ScriptSceneHandle::Create(ScriptExecutionScope::GetCurrentSceneContext()); })
        .function("Object@ FindObject(const string &in)", [](const std::string &name) -> ScriptObjectHandle * {
            return ScriptExecutionScope::GetCurrentSceneContext() ? ScriptObjectHandle::Create(ScriptExecutionScope::GetCurrentSceneContext()->GetSceneObject(name)) : nullptr;
        })
        // objがまだシーン内に存在する有効なオブジェクトかどうかを判定する。
        // ObjectはUUID保持のScriptObjectHandle経由のため、ハンドル自体は常に有効（生存）だが、
        // 参照先のEmptyObjectが削除済みの場合はResolve()がnullptrを返す
        .function("bool IsValidObject(Object@)", [](ScriptObjectHandle *handle) -> bool {
            return handle && handle->Resolve() != nullptr;
        })
        // 自身のオブジェクトからのコンポーネント取得（obj.GetComponent(...)の省略形）
        .function("bool GetComponent(?&out)", [](void *ref, int typeId) -> bool {
            auto *owner = ScriptExecutionScope::GetCurrentObjectContext() ? const_cast<EmptyObject *>(ScriptExecutionScope::GetCurrentObjectContext()->GetOwner()) : nullptr;
            return owner ? GetComponentIntoHandle(*owner, ref, typeId) : false;
        })
        .function("bool GetComponents(?&out)", [](void *ref, int typeId) -> bool {
            auto *owner = ScriptExecutionScope::GetCurrentObjectContext() ? const_cast<EmptyObject *>(ScriptExecutionScope::GetCurrentObjectContext()->GetOwner()) : nullptr;
            return owner ? GetComponentsIntoArray(*owner, ref, typeId) : false;
        })
        .function("bool AddComponent(?&out)", [](void *ref, int typeId) -> bool {
            auto *owner = ScriptExecutionScope::GetCurrentObjectContext() ? const_cast<EmptyObject *>(ScriptExecutionScope::GetCurrentObjectContext()->GetOwner()) : nullptr;
            return owner ? AddComponentIntoHandle(*owner, ref, typeId) : false;
        })
        .function("bool RemoveComponent(?&in)", [](void *ref, int typeId) -> bool {
            auto *owner = ScriptExecutionScope::GetCurrentObjectContext() ? const_cast<EmptyObject *>(ScriptExecutionScope::GetCurrentObjectContext()->GetOwner()) : nullptr;
            return owner ? RemoveComponentFromHandle(*owner, ref, typeId) : false;
        });
}

} // namespace KashipanEngine::ScriptBindingsInternal
